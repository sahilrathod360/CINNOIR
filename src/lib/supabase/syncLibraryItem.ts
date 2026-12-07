import { SupabaseClient } from "@supabase/supabase-js";
import { MediaDataService } from "@/services/tmdb";
import { resolveCanonicalMediaIdentity } from "@/lib/mediaIdentity";

export interface SyncLibraryItemOptions {
  userId: string;
  mediaId: string;
  tmdbId?: number | null;
  mediaType?: "movie" | "tv";
  title?: string;
  releaseYear?: number | null;
  posterPath?: string | null;
  backdropPath?: string | null;
  genres?: string[];
  overview?: string;
  isWatched?: boolean;
  inWatchlist?: boolean;
  rating?: number | null;
  reviewText?: string | null;
  isFavorite?: boolean;
  isLiked?: boolean;
  watchedDate?: string | null;
}

/**
 * Synchronizes library changes to the central `user_library_items` table
 * using strict canonical media identity (`provider + mediaType + tmdbId`).
 * Never defaults a `tmdb-tv-*` item to `"movie"`.
 */
export async function syncLibraryItem(
  supabase: SupabaseClient,
  options: SyncLibraryItemOptions
): Promise<void> {
  const {
    userId,
    mediaId,
    isWatched,
    inWatchlist,
    rating,
    reviewText,
    isFavorite,
    isLiked,
    watchedDate,
  } = options;

  const identity = resolveCanonicalMediaIdentity(mediaId, options.mediaType, options.tmdbId);
  const mediaType = identity.mediaType;
  let tmdbId = identity.tmdbId;

  let title = options.title;
  let releaseYear = options.releaseYear;
  let posterPath = options.posterPath;
  let backdropPath = options.backdropPath;
  let genres = options.genres;
  let overview = options.overview;

  // 1. Look up existing row by exact media_id (or canonical key), then by (tmdb_id, media_type)
  const { data: byMediaId, error: lookupError } = await supabase
    .from("user_library_items")
    .select("*")
    .eq("user_id", userId)
    .eq("media_id", mediaId)
    .limit(1);
  if (lookupError) throw new Error(`Library lookup failed: ${lookupError.message}`);
  let existing = byMediaId?.[0];

  if (!existing && identity.canonicalKey !== mediaId) {
    const { data: byCanonical, error: canonErr } = await supabase
      .from("user_library_items")
      .select("*")
      .eq("user_id", userId)
      .eq("media_id", identity.canonicalKey)
      .limit(1);
    if (canonErr) throw new Error(`Library canonical lookup failed: ${canonErr.message}`);
    existing = byCanonical?.[0];
  }

  if (!existing && tmdbId) {
    const { data: byTmdbId, error: tmdbLookupError } = await supabase
      .from("user_library_items")
      .select("*")
      .eq("user_id", userId)
      .eq("tmdb_id", tmdbId)
      .eq("media_type", mediaType)
      .limit(1);
    if (tmdbLookupError) throw new Error(`Library TMDB lookup failed: ${tmdbLookupError.message}`);
    existing = byTmdbId?.[0];
  }

  // Detect corrupted historical type mismatch (e.g. `tmdb-tv-*` previously saved as `media_type = 'movie'`)
  const hasTypeMismatch = Boolean(existing && existing.media_type !== mediaType);

  if ((!existing || hasTypeMismatch) && (!title || !posterPath || hasTypeMismatch)) {
    if (tmdbId) {
      const tmdbRes =
        mediaType === "tv"
          ? await MediaDataService.getTVDetails(String(tmdbId))
          : await MediaDataService.getMovieDetails(String(tmdbId));
      if (tmdbRes) {
        const m = "movie" in tmdbRes ? tmdbRes.movie : tmdbRes.show;
        title = title || m?.title;
        releaseYear = releaseYear || m?.releaseYear;
        posterPath = posterPath || m?.posterUrl;
        backdropPath = backdropPath || m?.backdropUrl;
        genres = genres || m?.genres;
        overview = overview || m?.synopsis;
      }
    } else if (title && !existing) {
      const resolved = await MediaDataService.resolveMediaByTitleAndYear(
        title,
        releaseYear || undefined,
        mediaType
      );
      if (resolved) {
        tmdbId = resolved.tmdbId;
        title = resolved.title;
        releaseYear = resolved.releaseYear;
        posterPath = resolved.posterPath;
        backdropPath = resolved.backdropPath;
        genres = resolved.genres;
        overview = resolved.overview;
      }
    }
  }

  const updatePayload: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (isWatched !== undefined) {
    updatePayload.is_watched = isWatched;
    if (isWatched && watchedDate === undefined && !existing?.watched_date) {
      updatePayload.watched_date = new Date().toISOString().split("T")[0];
    }
  }
  if (inWatchlist !== undefined) updatePayload.in_watchlist = inWatchlist;
  if (rating !== undefined) updatePayload.rating = rating;
  if (reviewText !== undefined) updatePayload.review_text = reviewText;
  if (isFavorite !== undefined) updatePayload.is_favorite = isFavorite;
  if (isLiked !== undefined) updatePayload.is_liked = isLiked;
  if (watchedDate !== undefined) updatePayload.watched_date = watchedDate;
  if (tmdbId && !existing?.tmdb_id) updatePayload.tmdb_id = tmdbId;

  // Repair corrupted metadata if the stored row had the wrong media_type
  if (hasTypeMismatch) {
    updatePayload.media_type = mediaType;
    if (title) updatePayload.title = title;
    if (releaseYear) updatePayload.release_year = releaseYear;
    if (posterPath) updatePayload.poster_path = posterPath;
    if (backdropPath) updatePayload.backdrop_path = backdropPath;
    if (genres && genres.length > 0) updatePayload.genres = genres;
    if (overview) updatePayload.overview = overview;
  } else {
    if (title && !existing?.title) updatePayload.title = title;
    if (releaseYear && !existing?.release_year) updatePayload.release_year = releaseYear;
    if (posterPath && !existing?.poster_path) updatePayload.poster_path = posterPath;
    if (backdropPath && !existing?.backdrop_path) updatePayload.backdrop_path = backdropPath;
    if (genres && genres.length > 0 && (!existing?.genres || existing.genres.length === 0)) {
      updatePayload.genres = genres;
    }
    if (overview && !existing?.overview) updatePayload.overview = overview;
  }

  if (existing) {
    const { error } = await supabase.from("user_library_items").update(updatePayload).eq("id", existing.id);
    if (error) throw new Error(`Library update failed: ${error.message}`);
    return;
  }

  const { error } = await supabase.from("user_library_items").upsert(
    {
      user_id: userId,
      media_id: identity.canonicalKey,
      tmdb_id: tmdbId || null,
      media_type: mediaType,
      title: title || identity.canonicalKey,
      release_year: releaseYear || null,
      poster_path: posterPath || null,
      backdrop_path: backdropPath || null,
      genres: genres || [],
      overview: overview || null,
      is_watched: isWatched ?? false,
      in_watchlist: inWatchlist ?? false,
      rating: rating ?? null,
      review_text: reviewText ?? null,
      is_favorite: isFavorite ?? false,
      is_liked: isLiked ?? false,
      watched_date: watchedDate || (isWatched ? new Date().toISOString().split("T")[0] : null),
      import_source: "manual",
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,media_id" }
  );
  if (error) throw new Error(`Library insert failed: ${error.message}`);
}
