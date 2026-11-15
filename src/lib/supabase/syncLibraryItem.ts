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
  let genres = options.genres || [];
  let overview = options.overview || "";

  try {
    // 1. Check if user already has this item in user_library_items
    let query = supabase
      .from("user_library_items")
      .select("id, media_id, tmdb_id, title, poster_path, backdrop_path, release_year, media_type, is_watched, in_watchlist, rating, review_text, watched_date")
      .eq("user_id", userId);

    if (tmdbId) {
      query = query.or(`media_id.eq.${mediaId},tmdb_id.eq.${tmdbId}`);
    } else {
      query = query.eq("media_id", mediaId);
    }

    const { data: existingRows } = await query.limit(1);
    const existing = existingRows?.[0];

    if (existing) {
      // 2. Update existing library record
      const updatePayload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };

      if (isWatched !== undefined) updatePayload.is_watched = isWatched;
      if (inWatchlist !== undefined) updatePayload.in_watchlist = inWatchlist;
      if (rating !== undefined) updatePayload.rating = rating;
      if (reviewText !== undefined) updatePayload.review_text = reviewText;
      if (isFavorite !== undefined) updatePayload.is_favorite = isFavorite;
      if (isLiked !== undefined) updatePayload.is_liked = isLiked;
      if (watchedDate !== undefined) {
        updatePayload.watched_date = watchedDate;
      } else if (isWatched && !existing.watched_date) {
        updatePayload.watched_date = new Date().toISOString().split("T")[0];
      }
      if (tmdbId && !existing.tmdb_id) updatePayload.tmdb_id = tmdbId;
      if (posterPath && !existing.poster_path) updatePayload.poster_path = posterPath;
      if (backdropPath && !existing.backdrop_path) updatePayload.backdrop_path = backdropPath;

      await supabase
        .from("user_library_items")
        .update(updatePayload)
        .eq("id", existing.id);
    } else {
      // 3. Insert new library record — resolve TMDB metadata if missing
      if (!title || !posterPath) {
        try {
          if (tmdbId) {
            const tmdbRes =
              mediaType === "tv"
                ? await MediaDataService.getTVDetails(String(tmdbId))
                : await MediaDataService.getMovieDetails(String(tmdbId));
            if (tmdbRes) {
              const m = (tmdbRes as any).movie || (tmdbRes as any).show;
              title = title || m?.title || m?.name;
              releaseYear = releaseYear || m?.releaseYear;
              posterPath = posterPath || m?.posterUrl;
              backdropPath = backdropPath || m?.backdropUrl;
              genres = genres.length > 0 ? genres : m?.genres || [];
              overview = overview || m?.synopsis || "";
            }
          } else {
            const resolved = await MediaDataService.resolveMediaByTitleAndYear(
              title || mediaId.replace(/-/g, " "),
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
        } catch {
          // Gracefully continue with available data
        }
      }

      await supabase.from("user_library_items").upsert(
        {
          user_id: userId,
          media_id: mediaId,
          tmdb_id: tmdbId || null,
          media_type: mediaType,
          title: title || mediaId,
          release_year: releaseYear || null,
          poster_path: posterPath || null,
          backdrop_path: backdropPath || null,
          genres,
          overview,
          is_watched: isWatched ?? false,
          in_watchlist: inWatchlist ?? false,
          rating: rating ?? null,
          review_text: reviewText ?? null,
          is_favorite: isFavorite ?? false,
          is_liked: isLiked ?? false,
          watched_date:
            watchedDate || (isWatched ? new Date().toISOString().split("T")[0] : null),
          import_source: "manual",
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,media_id" }
      );
    }
  } catch (err) {
    console.error("Failed to sync library item:", err);
  }
}
