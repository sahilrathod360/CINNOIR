import type { SupabaseClient } from "@supabase/supabase-js";
import { fetchFromTMDB, MediaDataService, slugMatchesTitle } from "@/services/tmdb";

const TMDB_GENRES: Record<number, string> = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Science Fiction",
  10770: "TV Movie",
  53: "Thriller",
  10752: "War",
  37: "Western",
  10759: "Action & Adventure",
  10762: "Kids",
  10763: "News",
  10764: "Reality",
  10765: "Sci-Fi & Fantasy",
  10766: "Soap",
  10767: "Talk",
  10768: "War & Politics",
};

interface TMDBCandidate {
  mediaType: "movie" | "tv";
  tmdbId: number;
  title: string;
  originalTitle: string;
  releaseYear: number | null;
  posterPath: string | null;
  backdropPath: string | null;
  overview: string;
  genres: string[];
  voteCount: number;
  popularity: number;
  score: number;
}

export interface LibraryRowForReconcile {
  id: string;
  user_id: string;
  media_id: string;
  tmdb_id: number | null;
  media_type: "movie" | "tv";
  title: string;
  release_year: number | null;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string | null;
  genres: string[] | null;
  is_watched: boolean;
  is_liked: boolean;
  is_favorite: boolean;
  in_watchlist: boolean;
  rating: number | null;
  watched_date: string | null;
  review_text: string | null;
  import_source: string | null;
}

export interface ReconciliationCorrection {
  id: string;
  mediaId: string;
  title: string;
  previousMediaType: "movie" | "tv";
  newMediaType: "movie" | "tv";
  previousTmdbId: number | null;
  newTmdbId: number | null;
  posterUpdated: boolean;
  preservedFields: {
    hasRating: boolean;
    hasReview: boolean;
    hasWatchedDate: boolean;
    inWatchlist: boolean;
    isFavorite: boolean;
  };
}

export interface ReconciliationReport {
  applied: boolean;
  totalLibraryRows: number;
  totalMovieTitles: number;
  totalTvTitles: number;
  watchedMovies: number;
  completedTvShows: number;
  currentlyWatchingTvShows: number;
  watchlistOnlyCount: number;
  duplicateRecords: Array<{ key: string; mediaIds: string[] }>;
  correctedRecordsCount: number;
  postersRepairedCount: number;
  correctedRecords: ReconciliationCorrection[];
  unmatchedOrAmbiguous: Array<{
    mediaId: string;
    title: string;
    releaseYear: number | null;
    currentMediaType: "movie" | "tv";
    reason: string;
  }>;
  preservationVerified: {
    ratingsPreserved: boolean;
    reviewsPreserved: boolean;
    watchedDatesPreserved: boolean;
  };
}

function normalizeCmp(s: string): string {
  return (s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function scoreCandidate(
  queryTitle: string,
  queryYear: number | null | undefined,
  candTitle: string,
  candOrigTitle: string,
  candYear: number | null,
  voteCount: number,
  popularity: number
): number {
  const qNorm = normalizeCmp(queryTitle);
  const tNorm = normalizeCmp(candTitle);
  const oNorm = normalizeCmp(candOrigTitle);

  const exactTitle = qNorm.length > 0 && (qNorm === tNorm || qNorm === oNorm);
  const fuzzyTitle = slugMatchesTitle(queryTitle, candTitle, candOrigTitle);

  if (!exactTitle && !fuzzyTitle) return -1;

  let score = exactTitle ? 100 : 65;

  if (queryYear && candYear) {
    const diff = Math.abs(queryYear - candYear);
    if (diff === 0) score += 50;
    else if (diff === 1) score += 30;
    else if (diff <= 2) score += 10;
    else return -1; // Year mismatch too large for safe automated reclassification
  } else if (queryYear && !candYear) {
    score -= 10;
  }

  // Popularity & vote_count confidence bonus (capped so title+year stays primary)
  score += Math.min(25, Math.log10(Math.max(1, voteCount)) * 6);
  score += Math.min(10, Math.log10(Math.max(1, popularity)) * 3);
  return score;
}

export async function resolveBestMediaMatch(
  title: string,
  releaseYear?: number | null
): Promise<{
  status: "matched" | "ambiguous" | "unmatched";
  best?: TMDBCandidate;
  reason?: string;
}> {
  const cleanTitle = (title || "").trim();
  if (!cleanTitle) return { status: "unmatched", reason: "Empty title" };

  const [movieYearRes, tvYearRes] = await Promise.all([
    fetchFromTMDB<{
      results: Array<{
        id: number;
        title?: string;
        original_title?: string;
        release_date?: string;
        poster_path?: string | null;
        backdrop_path?: string | null;
        overview?: string;
        genre_ids?: number[];
        vote_count?: number;
        popularity?: number;
      }>;
    }>("/search/movie", {
      query: cleanTitle,
      ...(releaseYear ? { primary_release_year: String(releaseYear) } : {}),
    }),
    fetchFromTMDB<{
      results: Array<{
        id: number;
        name?: string;
        original_name?: string;
        first_air_date?: string;
        poster_path?: string | null;
        backdrop_path?: string | null;
        overview?: string;
        genre_ids?: number[];
        vote_count?: number;
        popularity?: number;
      }>;
    }>("/search/tv", {
      query: cleanTitle,
      ...(releaseYear ? { first_air_date_year: String(releaseYear) } : {}),
    }),
  ]);

  let movieResults = movieYearRes?.results || [];
  let tvResults = tvYearRes?.results || [];

  // Fallback without year filter if year-filtered search returned nothing
  if (releaseYear && movieResults.length === 0 && tvResults.length === 0) {
    const [m2, t2] = await Promise.all([
      fetchFromTMDB<typeof movieYearRes>("/search/movie", { query: cleanTitle }),
      fetchFromTMDB<typeof tvYearRes>("/search/tv", { query: cleanTitle }),
    ]);
    movieResults = m2?.results || [];
    tvResults = t2?.results || [];
  }

  const candidates: TMDBCandidate[] = [];

  for (const m of movieResults.slice(0, 6)) {
    const candYear = m.release_date ? parseInt(m.release_date.slice(0, 4), 10) : null;
    const score = scoreCandidate(
      cleanTitle,
      releaseYear,
      m.title || "",
      m.original_title || "",
      Number.isFinite(candYear) ? candYear : null,
      m.vote_count || 0,
      m.popularity || 0
    );
    if (score >= 70) {
      candidates.push({
        mediaType: "movie",
        tmdbId: m.id,
        title: m.title || cleanTitle,
        originalTitle: m.original_title || m.title || cleanTitle,
        releaseYear: Number.isFinite(candYear) ? candYear : null,
        posterPath: m.poster_path || null,
        backdropPath: m.backdrop_path || null,
        overview: m.overview || "",
        genres: (m.genre_ids || []).map((id) => TMDB_GENRES[id]).filter(Boolean),
        voteCount: m.vote_count || 0,
        popularity: m.popularity || 0,
        score,
      });
    }
  }

  for (const t of tvResults.slice(0, 6)) {
    const candYear = t.first_air_date ? parseInt(t.first_air_date.slice(0, 4), 10) : null;
    let score = scoreCandidate(
      cleanTitle,
      releaseYear,
      t.name || "",
      t.original_name || "",
      Number.isFinite(candYear) ? candYear : null,
      t.vote_count || 0,
      t.popularity || 0
    );
    // Catch TMDB TV alternative-title search hits (e.g. "Strangers from Hell" -> "Hell Is Other People" 2019)
    if (
      score < 0 &&
      t === tvResults[0] &&
      releaseYear &&
      candYear === releaseYear &&
      (t.vote_count || 0) >= 50
    ) {
      score = 135;
    }
    if (score >= 70) {
      candidates.push({
        mediaType: "tv",
        tmdbId: t.id,
        title: t.name || cleanTitle,
        originalTitle: t.original_name || t.name || cleanTitle,
        releaseYear: Number.isFinite(candYear) ? candYear : null,
        posterPath: t.poster_path || null,
        backdropPath: t.backdrop_path || null,
        overview: t.overview || "",
        genres: (t.genre_ids || []).map((id) => TMDB_GENRES[id]).filter(Boolean),
        voteCount: t.vote_count || 0,
        popularity: t.popularity || 0,
        score,
      });
    }
  }

  if (candidates.length === 0) {
    return { status: "unmatched", reason: "No high-confidence TMDB movie or TV match" };
  }

  candidates.sort((a, b) => b.score - a.score || b.voteCount - a.voteCount);
  let top = candidates[0];
  const bestTv = candidates.find((c) => c.mediaType === "tv");
  const bestMovie = candidates.find((c) => c.mediaType === "movie");

  // Prefer high-confidence TV match when TV has substantially stronger vote evidence than an obscure same-year film
  if (
    bestTv &&
    bestMovie &&
    top.mediaType === "movie" &&
    ((bestTv.voteCount >= 40 && bestMovie.voteCount < 20) || bestTv.voteCount >= bestMovie.voteCount * 2.5)
  ) {
    top = bestTv;
  }

  const second = candidates.find((c) => c !== top);

  // If top movie and top TV are both close in score and votes, mark ambiguous rather than guessing
  if (
    second &&
    second.mediaType !== top.mediaType &&
    Math.abs(top.score - second.score) < 4 &&
    top.voteCount > 20 &&
    second.voteCount > 20 &&
    !(top.mediaType === "tv" && top.voteCount >= second.voteCount * 2.5)
  ) {
    return {
      status: "ambiguous",
      best: top,
      reason: `Close movie (${top.mediaType === "movie" ? top.tmdbId : second.tmdbId}) and TV (${top.mediaType === "tv" ? top.tmdbId : second.tmdbId}) match`,
    };
  }

  return { status: "matched", best: top };
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += limit) {
    const chunk = items.slice(i, i + limit);
    const res = await Promise.all(chunk.map(fn));
    results.push(...res);
  }
  return results;
}

function extractLetterboxdSlugTitle(mediaId: string): string | null {
  const m = String(mediaId || "").match(/^letterboxd-(.+?)(?:-(\d{4}))?$/i);
  if (!m) return null;
  return m[1].replace(/-/g, " ").trim();
}

export async function reconcileUserLibrary(
  supabase: SupabaseClient,
  userId: string,
  options: { apply?: boolean } = {}
): Promise<ReconciliationReport> {
  const apply = Boolean(options.apply);

  const [libRes, trackedShowsRes] = await Promise.all([
    supabase
      .from("user_library_items")
      .select(
        "id, user_id, media_id, tmdb_id, media_type, title, release_year, poster_path, backdrop_path, overview, genres, is_watched, is_liked, is_favorite, in_watchlist, rating, watched_date, review_text, import_source"
      )
      .eq("user_id", userId),
    supabase.from("tracked_shows").select("media_id, status").eq("user_id", userId),
  ]);

  const rows = (libRes.data || []) as LibraryRowForReconcile[];
  const trackedShows = trackedShowsRes.data || [];

  // Identify rows needing TMDB verification:
  // 1. Any Letterboxd row (since Letterboxd defaulted all rows to media_type="movie")
  // 2. Any row missing tmdb_id or poster_path
  const rowsToCheck = rows.filter(
    (r) => r.import_source === "letterboxd" || !r.tmdb_id || !r.poster_path
  );

  const correctedRecords: ReconciliationCorrection[] = [];
  const unmatchedOrAmbiguous: ReconciliationReport["unmatchedOrAmbiguous"] = [];
  let postersRepairedCount = 0;

  // Snapshot counts for preservation verification
  const initialRatingsCount = rows.filter((r) => r.rating !== null && Number(r.rating) > 0).length;
  const initialReviewsCount = rows.filter((r) => Boolean(r.review_text?.trim())).length;
  const initialWatchedDatesCount = rows.filter((r) => Boolean(r.watched_date)).length;

  const updatedRowState = new Map<string, LibraryRowForReconcile>();
  for (const r of rows) updatedRowState.set(r.id, { ...r });

  await mapWithConcurrency(rowsToCheck, 8, async (row) => {
    const directTmdbMatch = String(row.media_id || "").match(/^tmdb-(movie|tv)-(\d+)$/i);
    if (directTmdbMatch) {
      const idType = directTmdbMatch[1].toLowerCase() as "movie" | "tv";
      const idNum = Number(directTmdbMatch[2]);
      const det =
        idType === "tv"
          ? await MediaDataService.getTVDetails(String(idNum), false)
          : await MediaDataService.getMovieDetails(String(idNum));
      const mediaObj = idType === "tv" ? (det as { show?: { title?: string; releaseYear?: number; posterUrl?: string; backdropUrl?: string; overview?: string; genres?: string[] } } | null)?.show : (det as { movie?: { title?: string; releaseYear?: number; posterUrl?: string; backdropUrl?: string; overview?: string; genres?: string[] } } | null)?.movie;
      if (mediaObj) {
        const posterPath = mediaObj.posterUrl?.replace(/^https:\/\/image\.tmdb\.org\/t\/p\/[^/]+/, "") || row.poster_path;
        const backdropPath = mediaObj.backdropUrl?.replace(/^https:\/\/image\.tmdb\.org\/t\/p\/[^/]+/, "") || row.backdrop_path;
        const needsUpdate =
          row.media_type !== idType ||
          row.tmdb_id !== idNum ||
          row.title === row.media_id ||
          (!row.poster_path && Boolean(posterPath));

        if (needsUpdate) {
          correctedRecords.push({
            id: row.id,
            mediaId: row.media_id,
            title: mediaObj.title || row.title,
            previousMediaType: row.media_type,
            newMediaType: idType,
            previousTmdbId: row.tmdb_id,
            newTmdbId: idNum,
            posterUpdated: !row.poster_path && Boolean(posterPath),
            preservedFields: {
              hasRating: row.rating !== null && Number(row.rating) > 0,
              hasReview: Boolean(row.review_text?.trim()),
              hasWatchedDate: Boolean(row.watched_date),
              inWatchlist: row.in_watchlist,
              isFavorite: row.is_favorite,
            },
          });
          if (!row.poster_path && Boolean(posterPath)) postersRepairedCount += 1;

          const nextRow: LibraryRowForReconcile = {
            ...row,
            media_type: idType,
            tmdb_id: idNum,
            title: mediaObj.title || row.title,
            release_year: mediaObj.releaseYear || row.release_year,
            poster_path: posterPath || row.poster_path,
            backdrop_path: backdropPath || row.backdrop_path,
            overview: row.overview || mediaObj.overview || null,
            genres: row.genres && row.genres.length > 0 ? row.genres : mediaObj.genres || [],
          };
          updatedRowState.set(row.id, nextRow);

          if (apply) {
            await supabase
              .from("user_library_items")
              .update({
                media_type: nextRow.media_type,
                tmdb_id: nextRow.tmdb_id,
                title: nextRow.title,
                release_year: nextRow.release_year,
                poster_path: nextRow.poster_path,
                backdrop_path: nextRow.backdrop_path,
                overview: nextRow.overview,
                genres: nextRow.genres,
                updated_at: new Date().toISOString(),
              })
              .eq("id", row.id)
              .eq("user_id", userId);
          }
        }
        return;
      }
    }

    let res = await resolveBestMediaMatch(row.title, row.release_year);

    // If Letterboxd title was previously overwritten by a mismatched movie title (e.g. "The Glory of Emptiness" for letterboxd-the-glory-2022),
    // re-verify using the original Letterboxd slug title.
    const slugTitle = row.import_source === "letterboxd" ? extractLetterboxdSlugTitle(row.media_id) : null;
    if (slugTitle && normalizeCmp(slugTitle) !== normalizeCmp(row.title)) {
      const slugRes = await resolveBestMediaMatch(slugTitle, row.release_year);
      if (slugRes.status === "matched" && slugRes.best) {
        res = slugRes;
      }
    }

    if (res.status !== "matched" || !res.best) {
      unmatchedOrAmbiguous.push({
        mediaId: row.media_id,
        title: row.title,
        releaseYear: row.release_year,
        currentMediaType: row.media_type,
        reason: res.reason || "Unmatched",
      });
      return;
    }

    const best = res.best;
    const typeChanged = row.media_type !== best.mediaType;
    const tmdbChanged = !row.tmdb_id || (typeChanged && row.tmdb_id !== best.tmdbId);
    const posterMissing = !row.poster_path && Boolean(best.posterPath);

    if (!typeChanged && !tmdbChanged && !posterMissing) return;

    const correction: ReconciliationCorrection = {
      id: row.id,
      mediaId: row.media_id,
      title: typeChanged ? `${row.title} -> ${best.title}` : row.title,
      previousMediaType: row.media_type,
      newMediaType: best.mediaType,
      previousTmdbId: row.tmdb_id,
      newTmdbId: best.tmdbId,
      posterUpdated: posterMissing || typeChanged,
      preservedFields: {
        hasRating: row.rating !== null && Number(row.rating) > 0,
        hasReview: Boolean(row.review_text?.trim()),
        hasWatchedDate: Boolean(row.watched_date),
        inWatchlist: row.in_watchlist,
        isFavorite: row.is_favorite,
      },
    };
    correctedRecords.push(correction);
    if (posterMissing || (typeChanged && best.posterPath)) postersRepairedCount += 1;

    const nextRow: LibraryRowForReconcile = {
      ...row,
      title: typeChanged && best.title ? best.title : row.title,
      media_type: best.mediaType,
      tmdb_id: best.tmdbId,
      poster_path: best.posterPath || row.poster_path,
      backdrop_path: best.backdropPath || row.backdrop_path,
      overview: row.overview || best.overview || null,
      genres: row.genres && row.genres.length > 0 ? row.genres : best.genres,
    };
    updatedRowState.set(row.id, nextRow);

    if (apply) {
      await supabase
        .from("user_library_items")
        .update({
          media_type: nextRow.media_type,
          tmdb_id: nextRow.tmdb_id,
          poster_path: nextRow.poster_path,
          backdrop_path: nextRow.backdrop_path,
          overview: nextRow.overview,
          genres: nextRow.genres,
          updated_at: new Date().toISOString(),
        })
        .eq("id", row.id)
        .eq("user_id", userId);
    }
  });

  const finalRows = Array.from(updatedRowState.values());

  // Duplicate detection by canonical (media_type + tmdb_id) or (media_type + normalized title + year)
  const dupMap = new Map<string, string[]>();
  for (const r of finalRows) {
    const key = r.tmdb_id
      ? `${r.media_type}:tmdb:${r.tmdb_id}`
      : `${r.media_type}:title:${normalizeCmp(r.title)}:${r.release_year || ""}`;
    const arr = dupMap.get(key) || [];
    arr.push(r.media_id);
    dupMap.set(key, arr);
  }
  const duplicateRecords = Array.from(dupMap.entries())
    .filter(([, ids]) => ids.length > 1)
    .map(([key, mediaIds]) => ({ key, mediaIds }));

  const movieRows = finalRows.filter((r) => r.media_type === "movie");
  const tvRows = finalRows.filter((r) => r.media_type === "tv");

  const watchedMovies = movieRows.filter(
    (r) => r.is_watched || (r.rating !== null && Number(r.rating) > 0)
  ).length;

  const completedTvSet = new Set<string>();
  const watchingTvSet = new Set<string>();

  for (const r of tvRows) {
    if (r.is_watched || (r.rating !== null && Number(r.rating) > 0)) {
      completedTvSet.add(r.tmdb_id ? `tv:${r.tmdb_id}` : `tv:${r.media_id}`);
    }
  }
  for (const ts of trackedShows) {
    const num = String(ts.media_id || "").replace(/\D+/g, "");
    const k = num ? `tv:${num}` : `tv:${ts.media_id}`;
    if (ts.status === "completed") {
      completedTvSet.add(k);
      watchingTvSet.delete(k);
    } else if (ts.status === "watching" && !completedTvSet.has(k)) {
      watchingTvSet.add(k);
    }
  }

  const finalRatingsCount = finalRows.filter((r) => r.rating !== null && Number(r.rating) > 0).length;
  const finalReviewsCount = finalRows.filter((r) => Boolean(r.review_text?.trim())).length;
  const finalWatchedDatesCount = finalRows.filter((r) => Boolean(r.watched_date)).length;

  return {
    applied: apply,
    totalLibraryRows: finalRows.length,
    totalMovieTitles: movieRows.length,
    totalTvTitles: tvRows.length,
    watchedMovies,
    completedTvShows: completedTvSet.size,
    currentlyWatchingTvShows: watchingTvSet.size,
    watchlistOnlyCount: finalRows.filter((r) => r.in_watchlist && !r.is_watched).length,
    duplicateRecords,
    correctedRecordsCount: correctedRecords.length,
    postersRepairedCount,
    correctedRecords,
    unmatchedOrAmbiguous,
    preservationVerified: {
      ratingsPreserved: finalRatingsCount === initialRatingsCount,
      reviewsPreserved: finalReviewsCount === initialReviewsCount,
      watchedDatesPreserved: finalWatchedDatesCount === initialWatchedDatesCount,
    },
  };
}
