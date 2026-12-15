import { SupabaseClient } from "@supabase/supabase-js";
import { createHistoryReader } from "./historyReader";
import {
  CentralTasteEngine,
  EnrichedTasteLibraryItem,
  PairwiseChoice,
  TasteDNA2Output,
} from "@/services/centralTasteEngine";
import { WatchedExclusionEngine } from "@/services/watchedExclusion";
import { MediaDataService } from "@/services/tmdb";
import { parseTmdbNumericId } from "./watchlistRules";
import { inferMediaTypeFromId, mediaMatchKey } from "@/lib/mediaIdentity";

export interface UserTasteContext {
  userId: string;
  libraryItems: EnrichedTasteLibraryItem[];
  pairwiseChoices: PairwiseChoice[];
  tasteDna: TasteDNA2Output;
  exclusionEngine: WatchedExclusionEngine;
  preferences: {
    preferredCountry: string;
    preferredLanguage: string;
    pacingPreference?: string;
  };
}

const tasteContextCache = new Map<
  string,
  { timestamp: number; ctx: UserTasteContext }
>();
const TASTE_CONTEXT_TTL_MS = 60_000;

function normalizePosterUrl(path?: string | null): string | undefined {
  if (!path || typeof path !== "string") return undefined;
  const trimmed = path.trim();
  if (!trimmed || trimmed.includes("undefined") || trimmed.includes("null")) return undefined;
  if (trimmed.startsWith("/")) return `https://image.tmdb.org/t/p/w500${trimmed}`;
  return trimmed;
}

/**
 * Loads the authenticated user's real viewing history, ratings, reviews,
 * cinema journal, tracked movies/shows, This-or-That choices, and preferences,
 * then builds Taste DNA 2.0 + strict WatchedExclusionEngine.
 */
export async function loadUserTasteContext(
  supabase: SupabaseClient,
  userId: string,
  options?: { enrichMetadataLimit?: number; bypassCache?: boolean; requireViewingHistory?: boolean }
): Promise<UserTasteContext> {
  const cached = !options?.bypassCache && !options?.requireViewingHistory ? tasteContextCache.get(userId) : undefined;
  if (cached && Date.now() - cached.timestamp < TASTE_CONTEXT_TTL_MS) {
    return cached.ctx;
  }
  const history = createHistoryReader(supabase, userId, Boolean(options?.requireViewingHistory));
  const [
    libraryRes,
    ratingsRes,
    reviewsRes,
    journalRes,
    trackedMoviesRes,
    trackedShowsRes,
    trackedEpisodesRes,
    thisOrThatRes,
    settingsRes,
    tasteProfileRes,
    profileRes,
    seasonRatingsRes,
    watchlistRes,
  ] = await Promise.all([
    history("user_library_items", "*"),
    history("user_ratings", "media_id, rating, rated_at", ["media_id"]),
    history("reviews", "media_id, rating, review_text, created_at"),
    history("cinema_journal_entries", "media_id, rating, watched_on, logged_notes"),
    history("tracked_movies", "media_id, is_watched, tracked_at"),
    history("tracked_shows", "media_id, status, tracked_at"),
    history("tracked_episodes", "media_id"),
    supabase.from("this_or_that_choices").select("*").eq("user_id", userId).order("chosen_at", { ascending: false }).limit(200),
    supabase.from("user_settings").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("user_taste_profiles").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("profiles").select("favorite_movie_ids, favorite_tv_ids").eq("id", userId).maybeSingle(),
    history("user_season_ratings", "tv_tmdb_id, season_number, rating, watched_date, is_watched", ["tv_tmdb_id", "season_number"]),
    history("watchlist_items", "media_id, status"),
  ]);

  const historyReads = [libraryRes, ratingsRes, reviewsRes, journalRes, trackedMoviesRes, trackedShowsRes, trackedEpisodesRes, seasonRatingsRes, watchlistRes];
  if (options?.requireViewingHistory && historyReads.some(
    (result) => result.error || (result.count ?? 0) > (result.data?.length ?? 0)
  )) {
    throw new Error("Viewing history is temporarily unavailable");
  }

  const byKey = new Map<string, EnrichedTasteLibraryItem>();

  if (Array.isArray(libraryRes.data)) {
    for (const row of libraryRes.data) {
      const item: EnrichedTasteLibraryItem = {
        id: row.id,
        userId,
        mediaId: row.media_id,
        tmdbId: row.tmdb_id || parseTmdbNumericId(row.media_id) || undefined,
        mediaType: inferMediaTypeFromId(row.media_id, row.media_type) ?? "movie",
        title: row.title || row.media_id,
        releaseYear: row.release_year || undefined,
        posterPath: normalizePosterUrl(row.poster_path),
        backdropPath: normalizePosterUrl(row.backdrop_path),
        genres: Array.isArray(row.genres) ? row.genres : [],
        overview: row.overview || undefined,
        isWatched: Boolean(row.is_watched || (typeof row.rating === "number" && row.rating > 0) || row.watched_date),
        isLiked: Boolean(row.is_liked),
        isFavorite: Boolean(row.is_favorite),
        inWatchlist: Boolean(row.in_watchlist),
        rating: typeof row.rating === "number" ? row.rating : undefined,
        watchedDate: row.watched_date || undefined,
        rewatch: Boolean(row.rewatch),
        reviewText: row.review_text || undefined,
        letterboxdUri: row.letterboxd_uri || undefined,
        importSource: row.import_source || "manual",
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
      const key = mediaMatchKey(item.mediaId, item.mediaType, item.tmdbId);
      const previous = byKey.get(key);
      if (!previous) {
        byKey.set(key, item);
      } else {
        const [newest, older] = (item.updatedAt ?? "") >= (previous.updatedAt ?? "")
          ? [item, previous] : [previous, item];
        byKey.set(key, {
          ...newest,
          isWatched: newest.isWatched || older.isWatched,
          isFavorite: newest.isFavorite || older.isFavorite,
          isLiked: newest.isLiked || older.isLiked,
          rating: newest.rating ?? older.rating,
          watchedDate: newest.watchedDate ?? older.watchedDate,
        });
      }
    }
  }

  const ensureItem = (mediaId: string, mediaType: "movie" | "tv" = "movie"): EnrichedTasteLibraryItem => {
    const key = mediaMatchKey(mediaId, mediaType);
    const existing = byKey.get(key);
    if (existing) return existing;
    const tmdbId = parseTmdbNumericId(mediaId) || undefined;
    const created: EnrichedTasteLibraryItem = {
      id: mediaId,
      userId,
      mediaId,
      tmdbId,
      mediaType: inferMediaTypeFromId(mediaId, mediaType) ?? mediaType,
      title: mediaId,
      genres: [],
      isWatched: false,
      isLiked: false,
      isFavorite: false,
      inWatchlist: false,
      rewatch: false,
      importSource: "manual",
    };
    byKey.set(key, created);
    return created;
  };

  if (Array.isArray(ratingsRes.data)) {
    for (const r of ratingsRes.data) {
      const it = ensureItem(r.media_id);
      it.isWatched = true;
      if (!it.rating && typeof r.rating === "number") it.rating = r.rating;
      if (!it.watchedDate && r.rated_at) it.watchedDate = String(r.rated_at).split("T")[0];
    }
  }

  if (Array.isArray(reviewsRes.data)) {
    for (const rv of reviewsRes.data) {
      const it = ensureItem(rv.media_id);
      if (!it.reviewText && rv.review_text) it.reviewText = rv.review_text;
      if (!it.rating && typeof rv.rating === "number") it.rating = rv.rating;
    }
  }

  if (Array.isArray(journalRes.data)) {
    for (const j of journalRes.data) {
      const it = ensureItem(j.media_id);
      it.isWatched = true;
      if (!it.watchedDate && j.watched_on) it.watchedDate = j.watched_on;
      if (!it.rating && typeof j.rating === "number") it.rating = j.rating;
      if (!it.reviewText && j.logged_notes) it.reviewText = j.logged_notes;
    }
  }

  if (Array.isArray(trackedMoviesRes.data)) {
    for (const tm of trackedMoviesRes.data) {
      if (tm.is_watched) {
        const it = ensureItem(tm.media_id, "movie");
        it.isWatched = true;
      }
    }
  }

  if (Array.isArray(trackedShowsRes.data)) {
    for (const ts of trackedShowsRes.data) {
      if (ts.status === "completed" || ts.status === "watching") {
        const it = ensureItem(ts.media_id, "tv");
        it.isWatched = true;
      }
    }
  }

  if (Array.isArray(trackedEpisodesRes.data)) {
    for (const ep of trackedEpisodesRes.data) {
      if (ep.media_id) {
        const it = ensureItem(ep.media_id, "tv");
        it.isWatched = true;
      }
    }
  }

  // Season-specific ratings inform taste DNA without marking the series completed or watched
  if (!seasonRatingsRes.error && Array.isArray(seasonRatingsRes.data) && seasonRatingsRes.data.length > 0) {
    const byShow = new Map<number, number[]>();
    for (const sr of seasonRatingsRes.data) {
      if (typeof sr.tv_tmdb_id === "number" && typeof sr.rating === "number" && sr.rating > 0) {
        const list = byShow.get(sr.tv_tmdb_id) || [];
        list.push(sr.rating);
        byShow.set(sr.tv_tmdb_id, list);
      }
    }
    for (const [tvTmdbId, ratings] of byShow.entries()) {
      const avg = Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10;
      const existingByNumeric =
        Array.from(byKey.values()).find((item) => item.mediaType === "tv" && item.tmdbId === tvTmdbId) ||
        ensureItem(`tmdb-tv-${tvTmdbId}`, "tv");
      if (!existingByNumeric.rating) {
        existingByNumeric.rating = avg;
      }
    }
  }

  if (profileRes.data) {
    const favMovies = Array.isArray(profileRes.data.favorite_movie_ids)
      ? (profileRes.data.favorite_movie_ids as string[])
      : [];
    const favTvs = Array.isArray(profileRes.data.favorite_tv_ids)
      ? (profileRes.data.favorite_tv_ids as string[])
      : [];
    for (const mid of favMovies) {
      if (!mid) continue;
      const it = ensureItem(mid, "movie");
      it.isFavorite = true;
    }
    for (const tid of favTvs) {
      if (!tid) continue;
      const it = ensureItem(tid, "tv");
      it.isFavorite = true;
    }
  }

  const libraryItems = Array.from(byKey.values());

  // Bounded enrichment of top watched items so posters, countries, languages, directors, and actors are grounded in real TMDB data
  const enrichLimit = options?.enrichMetadataLimit ?? 16;
  const toEnrich = libraryItems
    .filter(
      (i) =>
        (i.isWatched || i.isFavorite) &&
        (!i.posterPath || !i.country || !i.directors?.length)
    )
    .sort((a, b) => (b.rating || 0) - (a.rating || 0))
    .slice(0, enrichLimit);

  if (toEnrich.length > 0) {
    await Promise.all(
      toEnrich.map(async (item) => {
        try {
          if (!item.tmdbId && item.title && item.title !== item.mediaId) {
            const resolved = await MediaDataService.resolveMediaByTitleAndYear(
              item.title,
              item.releaseYear,
              item.mediaType
            );
            if (resolved) {
              item.tmdbId = resolved.tmdbId;
              item.posterPath = item.posterPath || normalizePosterUrl(resolved.posterPath);
              item.genres = item.genres.length > 0 ? item.genres : resolved.genres || [];
            }
          }
          if (!item.tmdbId) return;
          if (item.mediaType === "tv") {
            const det = await MediaDataService.getTVDetails(String(item.tmdbId));
            if (det?.show) {
              item.title = item.title === item.mediaId ? det.show.title : item.title;
              item.releaseYear = item.releaseYear || det.show.releaseYear;
              item.posterPath = item.posterPath || det.show.posterUrl;
              item.overview = item.overview || det.show.synopsis;
              item.genres = item.genres.length > 0 ? item.genres : det.show.genres || [];
              item.country = det.show.country;
              item.language = det.show.language;
              item.directors = det.show.director ? [det.show.director] : [];
              item.actors = (det.show.cast || []).slice(0, 4).map((c) => c.name);
            }
          } else {
            const det = await MediaDataService.getMovieDetails(String(item.tmdbId));
            if (det?.movie) {
              item.title = item.title === item.mediaId ? det.movie.title : item.title;
              item.releaseYear = item.releaseYear || det.movie.releaseYear;
              item.posterPath = item.posterPath || det.movie.posterUrl;
              item.overview = item.overview || det.movie.synopsis;
              item.genres = item.genres.length > 0 ? item.genres : det.movie.genres || [];
              item.country = det.movie.country;
              item.language = det.movie.language;
              item.directors = det.movie.director ? [det.movie.director] : [];
              item.actors = (det.movie.cast || []).slice(0, 4).map((c) => c.name);
            }
          }
        } catch {
          // Graceful fallback if TMDB detail fetch fails
        }
      })
    );
  }

  const pairwiseChoices: PairwiseChoice[] = Array.isArray(thisOrThatRes.data)
    ? thisOrThatRes.data.map((c) => ({
        id: c.id,
        userId,
        itemAId: c.item_a_id,
        itemBId: c.item_b_id,
        chosenItemId: c.chosen_item_id,
        mediaType: c.media_type === "tv" ? "tv" : "movie",
        category: c.category || undefined,
        chosenAt: c.chosen_at,
      }))
    : [];

  const settingsRow = settingsRes.data;
  const tastePrefs = tasteProfileRes.data;
  const preferredCountry = settingsRow?.preferred_country || "IN";
  const preferredLanguage = settingsRow?.preferred_language || "en";
  const pacingPreference = tastePrefs?.pacing_preference || undefined;

  const tasteDna = CentralTasteEngine.computeTasteDNA2(libraryItems, pairwiseChoices, {
    preferredCountry,
    preferredLanguage,
    pacingPreference,
  });

  const watchedItems = libraryItems.filter((i) => i.isWatched);
  const exclusionEngine = new WatchedExclusionEngine({
    reviewedMediaIds: reviewsRes.data.map(row => row.media_id),
    watchlistWatchedIds: watchlistRes.data.filter(row => ["completed", "watched"].includes(row.status)).map(row => row.media_id),
    watchedMediaIds: watchedItems.map((i) => i.tmdbId ? `tmdb-${i.mediaType}-${i.tmdbId}` : i.mediaId),
    ratedMediaIds: libraryItems
      .filter((i) => typeof i.rating === "number" && i.rating > 0)
      .map((i) => i.tmdbId ? `tmdb-${i.mediaType}-${i.tmdbId}` : i.mediaId),
    trackedWatchedMovieIds: (trackedMoviesRes.data || [])
      .filter((m) => m.is_watched)
      .map((m) => m.media_id),
    trackedShowIds: [
      ...(trackedShowsRes.data || []).map((s) => s.media_id),
      ...seasonRatingsRes.data.filter(s => s.is_watched || s.watched_date)
        .map(s => `tmdb-tv-${s.tv_tmdb_id}`),
    ],
    letterboxdWatchedTitles: watchedItems
      .filter((i) => i.importSource === "letterboxd" || i.title !== i.mediaId)
      .map((i) => ({
        title: i.title,
        year: i.releaseYear,
        tmdbId: i.tmdbId,
        mediaType: i.mediaType,
      })),
  });

  const ctx: UserTasteContext = {
    userId,
    libraryItems,
    pairwiseChoices,
    tasteDna,
    exclusionEngine,
    preferences: {
      preferredCountry,
      preferredLanguage,
      pacingPreference,
    },
  };
  if (historyReads.every((result) => !result.error)) {
    const now = Date.now();
    for (const [id, entry] of tasteContextCache) {
      if (now - entry.timestamp >= TASTE_CONTEXT_TTL_MS) tasteContextCache.delete(id);
    }
    if (tasteContextCache.size >= 64) {
      const oldest = tasteContextCache.keys().next().value;
      if (oldest) tasteContextCache.delete(oldest);
    }
    tasteContextCache.set(userId, { timestamp: now, ctx });
  }
  return ctx;
}
