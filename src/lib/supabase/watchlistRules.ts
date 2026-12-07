import { SupabaseClient } from "@supabase/supabase-js";
import { parseIdFromSlug } from "@/services/tmdb";

export interface WatchedIdentitySets {
  watchedMediaIds: Set<string>;
  watchedTmdbIds: Set<number>;
  reasons: Map<string, string>;
}

export function parseTmdbNumericId(mediaId: string): number | null {
  if (!mediaId) return null;
  if (/^\d+$/.test(mediaId)) {
    const n = Number(mediaId);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  const stripped = mediaId
    .replace(/^tmdb-(movie|tv)-/, "")
    .replace(/^[mtv]-/, "");
  if (/^\d+$/.test(stripped)) {
    const n = Number(stripped);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return parseIdFromSlug(mediaId);
}

/**
 * Collects all demonstrably watched media identifiers for a single authenticated user
 * across library items, ratings (which establish watched), cinema journal entries,
 * watched movies in tracker, and completed TV shows in tracker.
 *
 * Reviews and active ("watching") tracker entries do NOT mark a title as watched.
 */
export async function getWatchedIdentitySets(
  supabase: SupabaseClient,
  userId: string
): Promise<WatchedIdentitySets> {
  const watchedMediaIds = new Set<string>();
  const watchedTmdbIds = new Set<number>();
  const reasons = new Map<string, string>();

  const markWatched = (mediaId: string | null | undefined, tmdbId: number | null | undefined, reason: string) => {
    if (mediaId) {
      watchedMediaIds.add(mediaId);
      if (!reasons.has(mediaId)) reasons.set(mediaId, reason);
      const parsed = parseTmdbNumericId(mediaId);
      if (parsed) {
        watchedTmdbIds.add(parsed);
        if (!reasons.has(`tmdb:${parsed}`)) reasons.set(`tmdb:${parsed}`, reason);
      }
    }
    if (tmdbId && Number.isFinite(tmdbId) && tmdbId > 0) {
      watchedTmdbIds.add(tmdbId);
      if (!reasons.has(`tmdb:${tmdbId}`)) reasons.set(`tmdb:${tmdbId}`, reason);
    }
  };

  const [libraryRes, ratingsRes, journalRes, trackedMoviesRes, trackedShowsRes] =
    await Promise.all([
      supabase
        .from("user_library_items")
        .select("media_id, tmdb_id, is_watched, rating, watched_date")
        .eq("user_id", userId),
      supabase
        .from("user_ratings")
        .select("media_id, rating")
        .eq("user_id", userId),
      supabase
        .from("cinema_journal_entries")
        .select("media_id")
        .eq("user_id", userId),
      supabase
        .from("tracked_movies")
        .select("media_id, is_watched")
        .eq("user_id", userId)
        .eq("is_watched", true),
      supabase
        .from("tracked_shows")
        .select("media_id, status")
        .eq("user_id", userId)
        .eq("status", "completed"),
    ]);

  if (Array.isArray(libraryRes.data)) {
    for (const row of libraryRes.data) {
      const hasRating = typeof row.rating === "number" && row.rating > 0;
      const hasWatchedDate = Boolean(row.watched_date);
      if (row.is_watched || hasRating || hasWatchedDate) {
        const reason = row.is_watched
          ? "Already in your watched history."
          : hasRating
          ? "Already rated as watched."
          : "Already logged with a watch date.";
        markWatched(row.media_id, row.tmdb_id, reason);
      }
    }
  }

  if (Array.isArray(ratingsRes.data)) {
    for (const row of ratingsRes.data) {
      if (typeof row.rating === "number" && row.rating > 0) {
        markWatched(row.media_id, null, "Already rated as watched.");
      }
    }
  }

  if (Array.isArray(journalRes.data)) {
    for (const row of journalRes.data) {
      markWatched(row.media_id, null, "Already logged in your cinema journal.");
    }
  }

  if (Array.isArray(trackedMoviesRes.data)) {
    for (const row of trackedMoviesRes.data) {
      if (row.is_watched) {
        markWatched(row.media_id, null, "Already marked as watched in your tracker.");
      }
    }
  }

  if (Array.isArray(trackedShowsRes.data)) {
    for (const row of trackedShowsRes.data) {
      if (row.status === "completed") {
        markWatched(row.media_id, null, "Already completed in your TV tracker.");
      }
    }
  }

  return { watchedMediaIds, watchedTmdbIds, reasons };
}

export function checkWatchedInSets(
  sets: WatchedIdentitySets,
  mediaId: string,
  tmdbId?: number | null
): { isWatched: boolean; reason?: string } {
  if (sets.watchedMediaIds.has(mediaId)) {
    return { isWatched: true, reason: sets.reasons.get(mediaId) || "Already watched." };
  }
  const resolvedTmdb = tmdbId ?? parseTmdbNumericId(mediaId);
  if (resolvedTmdb && sets.watchedTmdbIds.has(resolvedTmdb)) {
    return {
      isWatched: true,
      reason: sets.reasons.get(`tmdb:${resolvedTmdb}`) || "Already watched.",
    };
  }
  return { isWatched: false };
}

export async function isMediaWatchedForUser(
  supabase: SupabaseClient,
  userId: string,
  mediaId: string,
  tmdbId?: number | null
): Promise<{ isWatched: boolean; reason?: string }> {
  const sets = await getWatchedIdentitySets(supabase, userId);
  return checkWatchedInSets(sets, mediaId, tmdbId);
}

/**
 * Removes a title from the user's Watchlist only, preserving all watched history,
 * ratings, reviews, journal entries, and catalogue records.
 */
export async function removeMediaFromWatchlist(
  supabase: SupabaseClient,
  userId: string,
  mediaId: string,
  tmdbId?: number | null
): Promise<void> {
  const candidateIds = new Set<string>([mediaId]);
  const resolvedTmdb = tmdbId ?? parseTmdbNumericId(mediaId);
  const isTv = /^tmdb-tv-|^tv-/i.test(mediaId);
  const isMovie = /^tmdb-movie-|^movie-|^m-/i.test(mediaId);
  if (resolvedTmdb) {
    if (isTv) {
      candidateIds.add(`tmdb-tv-${resolvedTmdb}`);
      candidateIds.add(`tv-${resolvedTmdb}`);
    } else if (isMovie) {
      candidateIds.add(`tmdb-movie-${resolvedTmdb}`);
      candidateIds.add(`m-${resolvedTmdb}`);
    } else {
      candidateIds.add(String(resolvedTmdb));
    }
  }

  const ids = Array.from(candidateIds);
  await Promise.all([
    supabase
      .from("watchlist_items")
      .delete()
      .eq("user_id", userId)
      .in("media_id", ids),
    supabase
      .from("user_library_items")
      .update({ in_watchlist: false, updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .in("media_id", ids),
  ]);
}

export interface RawWatchlistRow {
  id?: string;
  user_id?: string;
  media_id: string;
  status: string;
  priority?: number;
  note?: string | null;
  category?: string | null;
  mood?: string | null;
  added_at: string;
  updated_at?: string;
}

/**
 * Inspects watchlist_items for a user, removes ONLY rows that are demonstrably watched
 * (or legacy status='watched'/'completed' rows), preserves valid future-watch entries,
 * and returns the clean future-watch rows.
 */
export async function cleanAndFilterWatchlistRows<T extends RawWatchlistRow>(
  supabase: SupabaseClient,
  userId: string,
  rows: T[]
): Promise<T[]> {
  if (!rows || rows.length === 0) return [];

  const sets = await getWatchedIdentitySets(supabase, userId);
  const invalidWatchedMediaIds: string[] = [];
  const validRows: T[] = [];

  for (const row of rows) {
    const isLegacyWatchedStatus =
      row.status === "watched" || row.status === "completed";
    const { isWatched } = checkWatchedInSets(sets, row.media_id);

    if (isLegacyWatchedStatus || isWatched) {
      invalidWatchedMediaIds.push(row.media_id);
    } else if (row.status === "want_to_watch" || row.status === "plan_to_watch") {
      validRows.push(row);
    }
    // Non-watched legacy statuses ('watching', 'dropped', 'on_hold') are excluded from
    // the future Watchlist view without deleting them.
  }

  if (invalidWatchedMediaIds.length > 0) {
    await Promise.all([
      supabase
        .from("watchlist_items")
        .delete()
        .eq("user_id", userId)
        .in("media_id", invalidWatchedMediaIds),
      supabase
        .from("user_library_items")
        .update({ in_watchlist: false, updated_at: new Date().toISOString() })
        .eq("user_id", userId)
        .in("media_id", invalidWatchedMediaIds),
    ]);
  }

  return validRows;
}
