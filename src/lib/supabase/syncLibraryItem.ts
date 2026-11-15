import { SupabaseClient } from "@supabase/supabase-js";
import { MediaDataService, parseIdFromSlug } from "@/services/tmdb";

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
 * Synchronizes library changes across legacy tables and the central `user_library_items` table.
 * Ensures single source of truth across Detail pages, Profile, Library, and NOIRTRACKER.
 */
export async function syncLibraryItem(
  supabase: SupabaseClient,
  options: SyncLibraryItemOptions
): Promise<void> {
  const {
    userId,
    mediaId,
    mediaType = "movie",
    isWatched,
    inWatchlist,
    rating,
    reviewText,
    isFavorite,
    isLiked,
    watchedDate,
  } = options;

  let tmdbId = options.tmdbId ?? parseIdFromSlug(mediaId);
  let title = options.title;
  let releaseYear = options.releaseYear;
  let posterPath = options.posterPath;
  let backdropPath = options.backdropPath;
  let genres = options.genres;
  let overview = options.overview;

  // 1. Check by the stable media id first, then by TMDB identity. Never use a
  // partial mutation payload as a replacement for the existing record.
  const query = supabase
      .from("user_library_items")
      .select("*")
      .eq("user_id", userId);

  const { data: byMediaId, error: lookupError } = await query.eq("media_id", mediaId).limit(1);
  if (lookupError) throw new Error(`Library lookup failed: ${lookupError.message}`);
  let existing = byMediaId?.[0];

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

  if (!existing && (!title || !posterPath)) {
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
    } else if (title) {
      const resolved = await MediaDataService.resolveMediaByTitleAndYear(title, releaseYear || undefined, mediaType);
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
  if (title && !existing?.title) updatePayload.title = title;
  if (releaseYear && !existing?.release_year) updatePayload.release_year = releaseYear;
  if (posterPath && !existing?.poster_path) updatePayload.poster_path = posterPath;
  if (backdropPath && !existing?.backdrop_path) updatePayload.backdrop_path = backdropPath;
  if (genres && genres.length > 0 && (!existing?.genres || existing.genres.length === 0)) updatePayload.genres = genres;
  if (overview && !existing?.overview) updatePayload.overview = overview;

  if (existing) {
    const { error } = await supabase.from("user_library_items").update(updatePayload).eq("id", existing.id);
    if (error) throw new Error(`Library update failed: ${error.message}`);
    return;
  }

  const { error } = await supabase.from("user_library_items").upsert(
    {
      user_id: userId,
      media_id: mediaId,
      tmdb_id: tmdbId || null,
      media_type: mediaType,
      title: title || mediaId,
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
