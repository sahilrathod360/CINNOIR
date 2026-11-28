import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { UserLibraryItem } from "@/services/centralTasteEngine";
import { MediaDataService } from "@/services/tmdb";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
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

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status") || "all";
    const search = searchParams.get("search")?.toLowerCase().trim() || "";
    const genre = searchParams.get("genre")?.trim() || "";
    const minRating = searchParams.get("minRating") ? parseFloat(searchParams.get("minRating")!) : undefined;
    const sortBy = searchParams.get("sortBy") || "watched_date";
    const sortOrder = searchParams.get("sortOrder") === "asc" ? "asc" : "desc";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const pageSize = Math.min(1000, Math.max(1, parseInt(searchParams.get("pageSize") || "30", 10)));

    // Ensure profile row exists for authenticated user to guarantee valid relationships
    await ensureUserProfile(supabase, user);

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

    if (minRating) {
      libraryQuery = libraryQuery.gte("rating", minRating);
    }

    if (search) {
      libraryQuery = libraryQuery.ilike("title", `%${search}%`);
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

    const fromIndex = (page - 1) * pageSize;
    const toIndex = fromIndex + pageSize - 1;
    libraryQuery = libraryQuery.range(fromIndex, toIndex);

    const { data: dbItems, error: dbError, count: dbCount } = await libraryQuery;

    if (!dbError && dbItems) {
      const items: UserLibraryItem[] = (dbItems as LibraryDbRow[]).map((row) => ({
        id: row.id,
        userId: row.user_id,
        mediaId: row.media_id,
        tmdbId: row.tmdb_id ?? undefined,
        mediaType: row.media_type,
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
      }));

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

                // Persist enrichment permanently in user_library_items
                await supabase
                  .from("user_library_items")
                  .update({
                    poster_path: item.posterPath,
                    backdrop_path: item.backdropPath,
                    tmdb_id: item.tmdbId,
                    genres: item.genres,
                    overview: item.overview,
                    updated_at: new Date().toISOString(),
                  })
                  .eq("id", item.id);
              }
            } catch {
              // Gracefully continue
            }
          })
        );
      }

      // Compute summary metrics for the header
      const { data: allUserItems } = await supabase
        .from("user_library_items")
        .select("media_type, is_watched, in_watchlist, is_favorite, is_liked, rating, review_text")
        .eq("user_id", user.id);

      const aggregateItems = (allUserItems || []) as LibraryAggregateRow[];
      const validRatedItems = aggregateItems.filter((item) => {
        const rating = Number(item.rating);
        return Number.isFinite(rating) && rating >= 0.5 && rating <= 5;
      });
      const stats = {
        totalItems: aggregateItems.length,
        totalWatched: aggregateItems.filter((i) => i.is_watched && i.media_type === "movie").length,
        totalWatchedTV: aggregateItems.filter((i) => i.is_watched && i.media_type === "tv").length,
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
        totalCount: dbCount || items.length,
        totalPages: Math.ceil((dbCount || items.length) / pageSize),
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
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
        tmdbId ? parseInt(String(tmdbId), 10) : null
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
        tmdbId ? parseInt(String(tmdbId), 10) : null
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
          tmdbId ? parseInt(String(tmdbId), 10) : null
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
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const mediaId = searchParams.get("mediaId");

    if (!mediaId) {
      return NextResponse.json({ error: "mediaId is required" }, { status: 400 });
    }

    const { error } = await supabase
      .from("user_library_items")
      .delete()
      .eq("user_id", user.id)
      .eq("media_id", mediaId);

    if (error) {
      console.warn("user_library_items delete notice:", error.message);
    }

    // Also clean up from legacy tables
    await Promise.all([
      supabase.from("user_ratings").delete().eq("user_id", user.id).eq("media_id", mediaId),
      supabase.from("watchlist_items").delete().eq("user_id", user.id).eq("media_id", mediaId),
      supabase.from("reviews").delete().eq("user_id", user.id).eq("media_id", mediaId),
      supabase.from("tracked_movies").delete().eq("user_id", user.id).eq("media_id", mediaId),
    ]);

    return NextResponse.json({ success: true, removedMediaId: mediaId });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
