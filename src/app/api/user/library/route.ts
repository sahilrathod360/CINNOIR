import { mediaMatchKey } from "@/lib/mediaIdentity";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/api-headers";
import { UserLibraryItem } from "@/services/centralTasteEngine";
import { MediaDataService } from "@/services/tmdb";
import { resolveBestMediaMatch } from "@/lib/supabase/libraryReconciler";
import { isMediaWatchedForUser, removeMediaFromWatchlist } from "@/lib/supabase/watchlistRules";

type LibraryAggregateRow = {
  media_type: "movie" | "tv";
  is_watched: boolean;
  in_watchlist: boolean;
  is_favorite: boolean;
  is_liked: boolean;
  rating: number | string | null;
  review_text: string | null;
};

type LibraryDbRow = LibraryAggregateRow & {
  id: string;
  user_id: string;
  media_id: string;
  tmdb_id: number | null;
  title: string;
  release_year: number | null;
  poster_path: string | null;
  backdrop_path: string | null;
  genres: string[] | null;
  overview: string | null;
  is_liked: boolean;
  is_favorite: boolean;
  in_watchlist: boolean;
  watched_date: string | null;
  rewatch: boolean;
  letterboxd_uri: string | null;
  import_source: "letterboxd" | "manual" | "tmdb";
  created_at: string;
  updated_at: string;
};

type CachedItemMeta = {
  timestamp: number;
  originalTitle?: string;
  country?: string;
  language?: string;
  directors?: string[];
  actors?: string[];
};

const LIBRARY_META_CACHE = new Map<string, CachedItemMeta>();
const LIBRARY_META_TTL_MS = 24 * 60 * 60 * 1000;

function applyCachedMeta(item: UserLibraryItem): void {
  if (!item.tmdbId) return;
  const cached = LIBRARY_META_CACHE.get(`${item.mediaType}:${item.tmdbId}`);
  if (!cached || Date.now() - cached.timestamp > LIBRARY_META_TTL_MS) return;
  if (!item.originalTitle && cached.originalTitle) item.originalTitle = cached.originalTitle;
  if (!item.country && cached.country) item.country = cached.country;
  if (!item.language && cached.language) item.language = cached.language;
  if ((!item.directors || item.directors.length === 0) && cached.directors) item.directors = cached.directors;
  if ((!item.actors || item.actors.length === 0) && cached.actors) item.actors = cached.actors;
}

async function enrichItemsMetadata(items: UserLibraryItem[], maxToFetch = 45): Promise<number> {
  items.forEach(applyCachedMeta);
  const allMissing = items.filter(
    (it) => !it.tmdbId || !it.posterPath || !it.country || !it.language
  );
  const needsMeta = allMissing.slice(0, maxToFetch);

  if (needsMeta.length === 0) return 0;

  await Promise.allSettled(
    needsMeta.map(async (item) => {
      // Never overwrite an existing tmdbId via title search; only resolve by title if tmdbId is missing
      if (!item.tmdbId) {
        const match = await resolveBestMediaMatch(item.title, item.releaseYear);
        if (match.status === "matched" && match.best) {
          item.tmdbId = match.best.tmdbId;
          item.mediaType = match.best.mediaType;
          if (!item.posterPath && match.best.posterPath) item.posterPath = match.best.posterPath;
          if (!item.backdropPath && match.best.backdropPath) item.backdropPath = match.best.backdropPath;
        }
      }
      if (!item.tmdbId) return;
      if (item.mediaType === "tv") {
        const det = await MediaDataService.getTVDetails(String(item.tmdbId));
        if (det?.show) {
          if (item.title === item.mediaId && det.show.title) item.title = det.show.title;
          if (!item.releaseYear && det.show.releaseYear) item.releaseYear = det.show.releaseYear;
          if (!item.posterPath && det.show.posterUrl) item.posterPath = det.show.posterUrl;
          const meta: CachedItemMeta = {
            timestamp: Date.now(),
            originalTitle: det.show.originalTitle,
            country: det.show.country,
            language: det.show.language,
            directors: det.show.director ? [det.show.director] : [],
            actors: (det.show.cast || []).slice(0, 5).map((c) => c.name),
          };
          LIBRARY_META_CACHE.set(`tv:${item.tmdbId}`, meta);
          applyCachedMeta(item);
        }
      } else {
        const det = await MediaDataService.getMovieDetails(String(item.tmdbId));
        if (det?.movie) {
          const meta: CachedItemMeta = {
            timestamp: Date.now(),
            originalTitle: det.movie.originalTitle,
            country: det.movie.country,
            language: det.movie.language,
            directors: det.movie.director ? [det.movie.director] : [],
            actors: (det.movie.cast || []).slice(0, 5).map((c) => c.name),
          };
          LIBRARY_META_CACHE.set(`movie:${item.tmdbId}`, meta);
          applyCachedMeta(item);
        }
      }
    })
  );

  return Math.max(0, allMissing.length - needsMeta.length);
}

function matchesLibraryFilters(
  item: UserLibraryItem,
  filters: {
    mediaType?: string;
    country?: string;
    language?: string;
    genre?: string;
    ratingBucket?: string;
    minRating?: number;
    yearFrom?: number;
    yearTo?: number;
    decade?: string;
    watchedYear?: number;
    search?: string;
  }
): boolean {
  if (filters.mediaType === "movie" && item.mediaType !== "movie") return false;
  if (filters.mediaType === "tv" && item.mediaType !== "tv") return false;

  if (filters.country && filters.country !== "all") {
    if (!item.country || item.country.toLowerCase() !== filters.country.toLowerCase()) {
      return false;
    }
  }

  if (filters.language && filters.language !== "all") {
    if (!item.language || item.language.toLowerCase() !== filters.language.toLowerCase()) {
      return false;
    }
  }

  if (filters.genre && filters.genre !== "all") {
    const gLower = filters.genre.toLowerCase();
    if (!item.genres.some((g) => g.toLowerCase() === gLower)) {
      return false;
    }
  }

  if (filters.ratingBucket && filters.ratingBucket !== "all") {
    const r = item.rating;
    if (filters.ratingBucket === "unrated") {
      if (typeof r === "number" && r > 0) return false;
    } else if (typeof r !== "number" || r <= 0) {
      return false;
    } else if (filters.ratingBucket === "0-1") {
      if (r < 0 || r > 1) return false;
    } else if (filters.ratingBucket === "1-2") {
      if (r <= 1 || r > 2) return false;
    } else if (filters.ratingBucket === "2-3") {
      if (r <= 2 || r > 3) return false;
    } else if (filters.ratingBucket === "3-4") {
      if (r <= 3 || r > 4) return false;
    } else if (filters.ratingBucket === "4-5") {
      if (r <= 4 || r > 5) return false;
    }
  }

  if (filters.minRating && (!item.rating || item.rating < filters.minRating)) {
    return false;
  }

  if (filters.yearFrom && (!item.releaseYear || item.releaseYear < filters.yearFrom)) {
    return false;
  }
  if (filters.yearTo && (!item.releaseYear || item.releaseYear > filters.yearTo)) {
    return false;
  }

  if (filters.decade && filters.decade !== "all") {
    if (!item.releaseYear) return false;
    if (filters.decade === "classic") {
      if (item.releaseYear >= 1980) return false;
    } else {
      const dec = parseInt(filters.decade, 10);
      if (Number.isFinite(dec) && (item.releaseYear < dec || item.releaseYear >= dec + 10)) {
        return false;
      }
    }
  }

  if (filters.watchedYear) {
    if (!item.watchedDate) return false;
    const wy = new Date(item.watchedDate).getFullYear();
    if (wy !== filters.watchedYear) return false;
  }

  if (filters.search) {
    const q = filters.search.toLowerCase();
    const inTitle = item.title?.toLowerCase().includes(q);
    const inOrig = item.originalTitle?.toLowerCase().includes(q);
    const inDirector = item.directors?.some((d) => d.toLowerCase().includes(q));
    const inActor = item.actors?.some((a) => a.toLowerCase().includes(q));
    if (!inTitle && !inOrig && !inDirector && !inActor) return false;
  }

  return true;
}

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "all";
    const mediaType = searchParams.get("mediaType") || "all";
    const country = searchParams.get("country")?.trim() || "";
    const language = searchParams.get("language")?.trim() || "";
    const search = searchParams.get("search")?.toLowerCase().trim() || "";
    const genre = searchParams.get("genre")?.trim() || "";
    const ratingBucket = searchParams.get("ratingBucket")?.trim() || "";
    const minRating = searchParams.get("minRating") ? parseFloat(searchParams.get("minRating")!) : undefined;
    const yearFrom = searchParams.get("yearFrom") ? parseInt(searchParams.get("yearFrom")!, 10) : undefined;
    const yearTo = searchParams.get("yearTo") ? parseInt(searchParams.get("yearTo")!, 10) : undefined;
    const decade = searchParams.get("decade")?.trim() || "";
    const watchedYear = searchParams.get("watchedYear") ? parseInt(searchParams.get("watchedYear")!, 10) : undefined;
    const enrichMeta = searchParams.get("enrichMeta") === "true";
    const sortBy = searchParams.get("sortBy") || "watched_date";
    const sortOrder = searchParams.get("sortOrder") === "asc" ? "asc" : "desc";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const pageSize = Math.min(1000, Math.max(1, parseInt(searchParams.get("pageSize") || "30", 10)));

    // 1. Attempt query on public.user_library_items
    let libraryQuery = supabase
      .from("user_library_items")
      .select("*", { count: "exact" })
      .eq("user_id", user.id);

    if (status === "watched") libraryQuery = libraryQuery.eq("is_watched", true);
    else if (status === "watchlist") libraryQuery = libraryQuery.eq("in_watchlist", true);
    else if (status === "favorites") libraryQuery = libraryQuery.eq("is_favorite", true);
    else if (status === "liked") libraryQuery = libraryQuery.eq("is_liked", true);
    else if (status === "reviews") libraryQuery = libraryQuery.not("review_text", "is", null);

    if (mediaType === "movie" || mediaType === "tv") {
      libraryQuery = libraryQuery.eq("media_type", mediaType);
    }

    if (minRating) {
      libraryQuery = libraryQuery.gte("rating", minRating);
    }

    if (genre) {
      libraryQuery = libraryQuery.contains("genres", [genre]);
    }

    // Sort order mapping
    const sortColumn =
      sortBy === "rating"
        ? "rating"
        : sortBy === "release_year"
        ? "release_year"
        : sortBy === "title"
        ? "title"
        : "watched_date";

    libraryQuery = libraryQuery.order(sortColumn, { ascending: sortOrder === "asc", nullsFirst: false });

    const hasInMemoryFilters = Boolean(
      country ||
        language ||
        ratingBucket ||
        yearFrom ||
        yearTo ||
        decade ||
        watchedYear ||
        search
    );

    const fromIndex = (page - 1) * pageSize;
    const toIndex = fromIndex + pageSize - 1;
    if (!hasInMemoryFilters) {
      libraryQuery = libraryQuery.range(fromIndex, toIndex);
    } else {
      libraryQuery = libraryQuery.range(0, 999);
    }

    const { data: dbItems, error: dbError, count: dbCount } = await libraryQuery;

    if (!dbError && dbItems) {
      const corruptedTvIds = new Set<string>();
      let items: UserLibraryItem[] = (dbItems as LibraryDbRow[]).map((row) => {
        const tvIdMatch = String(row.media_id || "").match(/^tmdb-tv-(\d+)$/i);
        const movieIdMatch = String(row.media_id || "").match(/^tmdb-movie-(\d+)$/i);
        const effectiveType: "movie" | "tv" = tvIdMatch
          ? "tv"
          : movieIdMatch
          ? "movie"
          : row.media_type === "tv"
          ? "tv"
          : "movie";
        const effectiveTmdbId =
          row.tmdb_id ??
          (tvIdMatch ? Number(tvIdMatch[1]) : movieIdMatch ? Number(movieIdMatch[1]) : undefined);
        if (tvIdMatch && row.media_type !== "tv") {
          corruptedTvIds.add(row.media_id);
        }
        return {
        id: row.id,
        userId: row.user_id,
        mediaId: row.media_id,
        tmdbId: effectiveTmdbId,
        mediaType: effectiveType,
        title: row.title,
        releaseYear: row.release_year ?? undefined,
        posterPath: row.poster_path ?? undefined,
        backdropPath: row.backdrop_path ?? undefined,
        genres: row.genres || [],
        overview: row.overview ?? undefined,
        isWatched: row.is_watched,
        isLiked: row.is_liked,
        isFavorite: row.is_favorite,
        inWatchlist: row.in_watchlist,
        rating: row.rating !== null ? parseFloat(String(row.rating)) : undefined,
        watchedDate: row.watched_date ?? undefined,
        rewatch: row.rewatch,
        reviewText: row.review_text ?? undefined,
        letterboxdUri: row.letterboxd_uri ?? undefined,
        importSource: row.import_source,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
      });

      // Self-heal any response items where `tmdb-tv-*` had corrupted `media_type = 'movie'` in DB
      if (corruptedTvIds.size > 0) {
        await Promise.allSettled(
          items
            .filter((it) => corruptedTvIds.has(it.mediaId) && it.tmdbId)
            .map(async (item) => {
              const det = await MediaDataService.getTVDetails(String(item.tmdbId));
              if (det?.show) {
                item.title = det.show.title;
                item.releaseYear = det.show.releaseYear || item.releaseYear;
                item.posterPath = det.show.posterUrl || item.posterPath;
                item.backdropPath = det.show.backdropUrl || item.backdropPath;
                item.genres = det.show.genres?.length ? det.show.genres : item.genres;
              }
            })
        );
      }

      // Attach cached country/language/originalTitle/directors/actors; optionally enrich up to 45 uncached items per pass
      const unenrichedRemaining = await enrichItemsMetadata(items, enrichMeta ? 45 : 0);

      let filteredTotal = dbCount || items.length;
      if (hasInMemoryFilters) {
        items = items.filter((item) =>
          matchesLibraryFilters(item, {
            mediaType,
            country,
            language,
            genre,
            ratingBucket,
            minRating,
            yearFrom,
            yearTo,
            decade,
            watchedYear,
            search,
          })
        );
        filteredTotal = items.length;
        items = items.slice(fromIndex, toIndex + 1);
      }

      // On-the-fly TMDB enrichment for items missing posterPath or tmdbId
      const unenriched = items.filter((it) => !it.posterPath || !it.tmdbId);
      if (unenriched.length > 0) {
        await Promise.all(
          unenriched.map(async (item) => {
            try {
              const resolved = await MediaDataService.resolveMediaByTitleAndYear(
                item.title,
                item.releaseYear,
                item.mediaType
              );
              if (resolved) {
                if (!item.posterPath && resolved.posterPath) item.posterPath = resolved.posterPath;
                if (!item.backdropPath && resolved.backdropPath) item.backdropPath = resolved.backdropPath;
                if (!item.tmdbId && resolved.tmdbId) item.tmdbId = resolved.tmdbId;
                if ((!item.genres || item.genres.length === 0) && resolved.genres.length > 0) item.genres = resolved.genres;
                if (!item.overview && resolved.overview) item.overview = resolved.overview;

              }
            } catch {
              // Gracefully continue
            }
          })
        );
      }

      // Compute summary metrics for the header (merging tracked_shows completed TV shows)
      const [{ data: allUserItems }, { data: trackedTvRows }] = await Promise.all([
        supabase
          .from("user_library_items")
          .select("media_id, tmdb_id, media_type, is_watched, in_watchlist, is_favorite, is_liked, rating, review_text")
          .eq("user_id", user.id),
        supabase
          .from("tracked_shows")
          .select("media_id, status")
          .eq("user_id", user.id)
          .eq("status", "completed"),
      ]);

      const isTvAggregateRow = (i: LibraryAggregateRow & { media_id?: string }) =>
        i.media_type === "tv" || /^tmdb-tv-/i.test(String(i.media_id || ""));

      const completedTvIds = new Set<string>();
      for (const i of (allUserItems || []) as Array<LibraryAggregateRow & { media_id?: string; tmdb_id?: number | null }>) {
        if (i.is_watched && isTvAggregateRow(i)) {
          completedTvIds.add(mediaMatchKey(i.media_id || "", "tv", i.tmdb_id));
        }
      }
      for (const ts of trackedTvRows || []) {
        completedTvIds.add(mediaMatchKey(ts.media_id, "tv"));
      }

      const aggregateItems = (allUserItems || []) as Array<
        LibraryAggregateRow & { media_id?: string; tmdb_id?: number | null }
      >;
      const validRatedItems = aggregateItems.filter((item) => {
        const rating = Number(item.rating);
        return Number.isFinite(rating) && rating >= 0.5 && rating <= 5;
      });
      const totalWatchedMovies = aggregateItems.filter(
        (i) => i.is_watched && !isTvAggregateRow(i)
      ).length;
      const totalWatchedTV = completedTvIds.size;
      const totalWatchedRows = aggregateItems.filter((i) => i.is_watched).length;
      const stats = {
        totalItems: aggregateItems.length,
        totalWatchedMovies,
        totalWatched: totalWatchedRows,
        totalWatchedTV,
        totalWatchlist: aggregateItems.filter((i) => i.in_watchlist).length,
        totalFavorites: aggregateItems.filter((i) => i.is_favorite).length,
        totalLiked: aggregateItems.filter((i) => i.is_liked).length,
        totalReviews: aggregateItems.filter((i) => i.review_text && i.review_text.trim().length > 0).length,
        totalRatings: validRatedItems.length,
        averageRating: 0,
      };

      if (validRatedItems.length > 0) {
        const sum = validRatedItems.reduce((acc, curr) => acc + Number(curr.rating), 0);
        stats.averageRating = Number((sum / validRatedItems.length).toFixed(2));
      }

      return NextResponse.json({
        success: true,
        items,
        page,
        pageSize,
        totalCount: filteredTotal,
        totalPages: Math.max(1, Math.ceil(filteredTotal / pageSize)),
        unenrichedRemaining,
        stats,
      });
    }

    // 2. Resilient Fallback to existing Supabase tables (user_ratings, reviews, watchlist_items, tracked_movies, profiles)
    const [ratingsRes, reviewsRes, watchlistRes, trackedRes, profileRes] = await Promise.all([
      supabase.from("user_ratings").select("*").eq("user_id", user.id),
      supabase.from("reviews").select("*").eq("user_id", user.id),
      supabase.from("watchlist_items").select("*").eq("user_id", user.id),
      supabase.from("tracked_movies").select("*").eq("user_id", user.id),
      supabase.from("profiles").select("favorite_movie_ids, favorite_tv_ids").eq("id", user.id).maybeSingle(),
    ]);

    const favoriteIds = new Set<string>([
      ...(profileRes.data?.favorite_movie_ids || []),
      ...(profileRes.data?.favorite_tv_ids || []),
    ]);

    const fallbackMap = new Map<string, Partial<UserLibraryItem>>();

    for (const r of ratingsRes.data || []) {
      fallbackMap.set(r.media_id, {
        mediaId: r.media_id,
        rating: r.rating,
        isWatched: true,
        watchedDate: r.rated_at,
      });
    }

    for (const rev of reviewsRes.data || []) {
      const existing: Partial<UserLibraryItem> = fallbackMap.get(rev.media_id) || { mediaId: rev.media_id };
      existing.reviewText = rev.review_text;
      if (rev.rating) existing.rating = rev.rating;
      existing.isWatched = true;
      fallbackMap.set(rev.media_id, existing);
    }

    for (const w of watchlistRes.data || []) {
      const existing: Partial<UserLibraryItem> = fallbackMap.get(w.media_id) || { mediaId: w.media_id };
      if (w.status === "watched" || w.status === "completed") {
        existing.isWatched = true;
      } else if (w.status === "want_to_watch" || w.status === "plan_to_watch") {
        existing.inWatchlist = true;
      }
      fallbackMap.set(w.media_id, existing);
    }

    for (const t of trackedRes.data || []) {
      const existing: Partial<UserLibraryItem> = fallbackMap.get(t.media_id) || { mediaId: t.media_id };
      if (t.is_watched) existing.isWatched = true;
      fallbackMap.set(t.media_id, existing);
    }

    // Mark favorites from profile
    for (const [id, item] of fallbackMap.entries()) {
      if (favoriteIds.has(id)) {
        item.isFavorite = true;
      }
    }

    let fallbackItems: UserLibraryItem[] = Array.from(fallbackMap.values()).map((item, idx) => {
      const isTv = item.mediaId?.includes("tv");
      return {
        id: `fallback-${idx}`,
        userId: user.id,
        mediaId: item.mediaId || `item-${idx}`,
        mediaType: isTv ? "tv" : "movie",
        title: item.title || item.mediaId?.replace("tmdb-movie-", "Movie #").replace("tmdb-tv-", "Series #") || "Unknown Title",
        genres: [],
        isWatched: item.isWatched ?? false,
        isLiked: item.isLiked ?? false,
        isFavorite: item.isFavorite ?? false,
        inWatchlist: item.inWatchlist ?? false,
        rating: item.rating,
        watchedDate: item.watchedDate,
        rewatch: false,
        reviewText: item.reviewText,
        importSource: item.mediaId?.startsWith("letterboxd") ? "letterboxd" : "tmdb",
      };
    });

    if (status === "watched") fallbackItems = fallbackItems.filter((i) => i.isWatched);
    else if (status === "watchlist") fallbackItems = fallbackItems.filter((i) => i.inWatchlist);
    else if (status === "favorites") fallbackItems = fallbackItems.filter((i) => i.isFavorite);
    else if (status === "liked") fallbackItems = fallbackItems.filter((i) => i.isLiked);
    else if (status === "reviews") fallbackItems = fallbackItems.filter((i) => Boolean(i.reviewText));

    if (minRating) {
      fallbackItems = fallbackItems.filter((i) => i.rating && i.rating >= minRating);
    }

    if (search) {
      fallbackItems = fallbackItems.filter((i) => i.title.toLowerCase().includes(search));
    }

    // Compute genuine metrics
    const allFallback = Array.from(fallbackMap.values());
    const ratedFallback = allFallback.filter((i) => typeof i.rating === "number" && i.rating > 0);
    const avgRating =
      ratedFallback.length > 0
        ? Number((ratedFallback.reduce((acc, curr) => acc + (curr.rating || 0), 0) / ratedFallback.length).toFixed(2))
        : 0;

    const stats = {
      totalItems: allFallback.length,
      totalWatched: allFallback.filter((i) => i.isWatched).length,
      totalWatchlist: allFallback.filter((i) => i.inWatchlist).length,
      totalFavorites: allFallback.filter((i) => i.isFavorite).length,
      totalLiked: allFallback.filter((i) => i.isLiked).length,
      totalReviews: allFallback.filter((i) => Boolean(i.reviewText)).length,
      totalRatings: ratedFallback.length,
      averageRating: avgRating,
    };

    const pagedSlice = fallbackItems.slice(fromIndex, toIndex);

    // Enrich page slice with TMDB metadata for display
    await Promise.all(
      pagedSlice.map(async (item) => {
        try {
          const match = item.mediaId.match(/tmdb-(movie|tv)-(\d+)/);
          if (match) {
            const rawType = match[1];
            const rawId = match[2];
            if (rawType === "movie") {
              const details = await MediaDataService.getMovieDetails(rawId);
              if (details?.movie) {
                item.title = details.movie.title;
                item.posterPath = details.movie.posterUrl;
                item.releaseYear = details.movie.releaseYear;
                item.genres = details.movie.genres;
                item.overview = details.movie.synopsis;
              }
            } else if (rawType === "tv") {
              const details = await MediaDataService.getTVDetails(rawId);
              if (details?.show) {
                item.title = details.show.title;
                item.posterPath = details.show.posterUrl;
                item.releaseYear = details.show.releaseYear;
                item.genres = details.show.genres;
                item.overview = details.show.synopsis;
              }
            }
          }
        } catch {
          // Gracefully keep fallback title
        }
      })
    );

    return NextResponse.json({
      success: true,
      items: pagedSlice,
      page,
      pageSize,
      totalCount: fallbackItems.length,
      totalPages: Math.max(1, Math.ceil(fallbackItems.length / pageSize)),
      stats,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("GET /api/user/library Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const body = await req.json();
    const {
      mediaId,
      tmdbId,
      mediaType = "movie",
      title,
      releaseYear,
      posterPath,
      genres = [],
      isWatched = true,
      isLiked = false,
      isFavorite = false,
      inWatchlist = false,
      rating,
      watchedDate,
      rewatch = false,
      reviewText,
      letterboxdUri,
      importSource = "manual",
    } = body;

    if (!mediaId || !title) {
      return NextResponse.json({ error: "mediaId and title are required" }, { status: 400 });
    }

    const numericRating = rating ? parseFloat(String(rating)) : null;
    const effectiveIsWatched =
      Boolean(isWatched) ||
      (numericRating !== null && numericRating > 0) ||
      Boolean(watchedDate);
    let effectiveInWatchlist = effectiveIsWatched ? false : Boolean(inWatchlist);

    if (effectiveInWatchlist) {
      const watchedCheck = await isMediaWatchedForUser(
        supabase,
        user.id,
        mediaId,
        tmdbId ? parseInt(String(tmdbId), 10) : null, mediaType
      );
      if (watchedCheck.isWatched) {
        effectiveInWatchlist = false;
      }
    }

    if (effectiveIsWatched) {
      await removeMediaFromWatchlist(
        supabase,
        user.id,
        mediaId,
        tmdbId ? parseInt(String(tmdbId), 10) : null, mediaType
      );
    }

    const row = {
      user_id: user.id,
      media_id: mediaId,
      tmdb_id: tmdbId ? parseInt(String(tmdbId), 10) : null,
      media_type: mediaType,
      title,
      release_year: releaseYear ? parseInt(String(releaseYear), 10) : null,
      poster_path: posterPath || null,
      genres,
      is_watched: effectiveIsWatched,
      is_liked: Boolean(isLiked),
      is_favorite: Boolean(isFavorite),
      in_watchlist: effectiveInWatchlist,
      rating: numericRating,
      watched_date: watchedDate || null,
      rewatch: Boolean(rewatch),
      review_text: reviewText || null,
      letterboxd_uri: letterboxdUri || null,
      import_source: importSource,
      updated_at: new Date().toISOString(),
    };

    // Upsert into user_library_items
    const { data, error } = await supabase
      .from("user_library_items")
      .upsert(row, { onConflict: "user_id,media_id" })
      .select()
      .maybeSingle();

    if (error) {
      console.warn("user_library_items upsert notice:", error.message);
      // Fallback: sync to user_ratings or watchlist_items
      if (rating) {
        await supabase.from("user_ratings").upsert(
          {
            user_id: user.id,
            media_id: mediaId,
            rating: Math.min(5, Math.max(1, Math.round(rating))),
          },
          { onConflict: "user_id,media_id" }
        );
      }
      if (reviewText) {
        await supabase.from("reviews").upsert(
          {
            user_id: user.id,
            media_id: mediaId,
            rating: rating ? Math.min(5, Math.max(1, Math.round(rating))) : 5,
            review_text: reviewText,
          },
          { onConflict: "user_id,media_id" }
        );
      }
      if (effectiveIsWatched) {
        await removeMediaFromWatchlist(
          supabase,
          user.id,
          mediaId,
          tmdbId ? parseInt(String(tmdbId), 10) : null, mediaType
        );
      } else if (effectiveInWatchlist) {
        await supabase.from("watchlist_items").upsert(
          {
            user_id: user.id,
            media_id: mediaId,
            status: "want_to_watch",
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,media_id" }
        );
      }
      if (isFavorite) {
        const { data: prof } = await supabase.from("profiles").select("favorite_movie_ids").eq("id", user.id).maybeSingle();
        const favs = Array.from(new Set([...(prof?.favorite_movie_ids || []), mediaId])).slice(0, 5);
        await supabase.from("profiles").update({ favorite_movie_ids: favs }).eq("id", user.id);
      }
    }

    return NextResponse.json({ success: true, item: data || row });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("POST /api/user/library Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const { searchParams } = new URL(req.url);
    const mediaId = searchParams.get("mediaId");
    const mode = searchParams.get("mode") || "remove_all";

    if (!mediaId) {
      return NextResponse.json({ error: "mediaId is required" }, { status: 400 });
    }

    if (mode === "unwatch") {
      await Promise.all([
        supabase
          .from("user_library_items")
          .update({ is_watched: false, watched_date: null, rewatch: false, updated_at: new Date().toISOString() })
          .eq("user_id", user.id)
          .eq("media_id", mediaId),
        supabase
          .from("tracked_movies")
          .update({ is_watched: false })
          .eq("user_id", user.id)
          .eq("media_id", mediaId),
        supabase.from("cinema_journal_entries").delete().eq("user_id", user.id).eq("media_id", mediaId),
      ]);
      return NextResponse.json({ success: true, mode, removedMediaId: mediaId }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    if (mode === "delete_rating") {
      await Promise.all([
        supabase
          .from("user_library_items")
          .update({ rating: null, updated_at: new Date().toISOString() })
          .eq("user_id", user.id)
          .eq("media_id", mediaId),
        supabase.from("user_ratings").delete().eq("user_id", user.id).eq("media_id", mediaId),
      ]);
      return NextResponse.json({ success: true, mode, removedMediaId: mediaId }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    if (mode === "delete_review") {
      await Promise.all([
        supabase
          .from("user_library_items")
          .update({ review_text: null, updated_at: new Date().toISOString() })
          .eq("user_id", user.id)
          .eq("media_id", mediaId),
        supabase.from("reviews").delete().eq("user_id", user.id).eq("media_id", mediaId),
      ]);
      return NextResponse.json({ success: true, mode, removedMediaId: mediaId }, { headers: PRIVATE_NO_STORE_HEADERS });
    }

    const { error } = await supabase
      .from("user_library_items")
      .delete()
      .eq("user_id", user.id)
      .eq("media_id", mediaId);

    if (error) {
      console.warn("user_library_items delete notice:", error.message);
    }

    await Promise.all([
      supabase.from("user_ratings").delete().eq("user_id", user.id).eq("media_id", mediaId),
      supabase.from("watchlist_items").delete().eq("user_id", user.id).eq("media_id", mediaId),
      supabase.from("reviews").delete().eq("user_id", user.id).eq("media_id", mediaId),
      supabase.from("cinema_journal_entries").delete().eq("user_id", user.id).eq("media_id", mediaId),
      supabase.from("tracked_movies").delete().eq("user_id", user.id).eq("media_id", mediaId),
      supabase.from("tracked_shows").delete().eq("user_id", user.id).eq("media_id", mediaId),
      supabase.from("tracked_episodes").delete().eq("user_id", user.id).eq("media_id", mediaId),
    ]);

    return NextResponse.json({ success: true, mode: "remove_all", removedMediaId: mediaId }, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
