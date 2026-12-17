import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/api-headers";
import { MediaDataService } from "@/services/tmdb";
import { parseTmdbNumericId } from "@/lib/supabase/watchlistRules";

export const dynamic = "force-dynamic";

const RUNTIME_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const movieRuntimeCache = new Map<number, { timestamp: number; runtime: number | null }>();
const tvSeasonEpisodeRuntimeCache = new Map<
  string,
  { timestamp: number; episodes: Map<number, number | null>; fallbackRuntime: number | null }
>();

async function getMovieRuntimeMinutes(tmdbId: number): Promise<number | null> {
  const cached = movieRuntimeCache.get(tmdbId);
  if (cached && Date.now() - cached.timestamp < RUNTIME_CACHE_TTL_MS) {
    return cached.runtime;
  }
  try {
    const det = await MediaDataService.getMovieDetails(String(tmdbId));
    const rt =
      det?.movie?.runtime && Number.isFinite(det.movie.runtime) && det.movie.runtime > 0
        ? det.movie.runtime
        : null;
    movieRuntimeCache.set(tmdbId, { timestamp: Date.now(), runtime: rt });
    return rt;
  } catch {
    return null;
  }
}

async function getSeasonEpisodeRuntimes(
  tmdbId: number,
  seasonNumber: number
): Promise<{ episodes: Map<number, number | null>; fallbackRuntime: number | null }> {
  const key = `${tmdbId}:s${seasonNumber}`;
  const cached = tvSeasonEpisodeRuntimeCache.get(key);
  if (cached && Date.now() - cached.timestamp < RUNTIME_CACHE_TTL_MS) {
    return { episodes: cached.episodes, fallbackRuntime: cached.fallbackRuntime };
  }

  const epMap = new Map<number, number | null>();
  let fallbackRuntime: number | null = null;
  try {
    const [season, showDet] = await Promise.all([
      MediaDataService.getTVSeason(tmdbId, seasonNumber),
      MediaDataService.getTVDetails(String(tmdbId), false),
    ]);
    if (showDet?.show?.runtime && showDet.show.runtime > 0) {
      fallbackRuntime = showDet.show.runtime;
    }
    for (const ep of season?.episodes || []) {
      const epAny = ep as { runtimeMinutes?: number; runtime?: number };
      const rawRt = epAny.runtimeMinutes ?? epAny.runtime;
      const rt = rawRt && Number.isFinite(rawRt) && rawRt > 0 ? rawRt : fallbackRuntime;
      epMap.set(ep.episodeNumber, rt);
    }
    tvSeasonEpisodeRuntimeCache.set(key, {
      timestamp: Date.now(),
      episodes: epMap,
      fallbackRuntime,
    });
  } catch {
    // Graceful empty fallback
  }
  return { episodes: epMap, fallbackRuntime };
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += limit) {
    const chunk = items.slice(i, i + limit);
    const chunkRes = await Promise.all(chunk.map(fn));
    results.push(...chunkRes);
  }
  return results;
}

export async function GET() {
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

    const [
      libraryRes,
      ratingsRes,
      reviewsRes,
      journalRes,
      trackedMoviesRes,
      trackedShowsRes,
      trackedEpisodesRes,
    ] = await Promise.all([
      supabase
        .from("user_library_items")
        .select("media_id, tmdb_id, media_type, is_watched, in_watchlist, rating, watched_date, review_text")
        .eq("user_id", user.id),
      supabase.from("user_ratings").select("media_id, rating").eq("user_id", user.id),
      supabase.from("reviews").select("id, media_id").eq("user_id", user.id),
      supabase.from("cinema_journal_entries").select("media_id").eq("user_id", user.id),
      supabase.from("tracked_movies").select("media_id, is_watched").eq("user_id", user.id),
      supabase.from("tracked_shows").select("media_id, status").eq("user_id", user.id),
      supabase
        .from("tracked_episodes")
        .select("media_id, season_number, episode_number")
        .eq("user_id", user.id),
    ]);

function extractSafeTmdbId(mediaId: string): number | null {
  const s = String(mediaId || "").trim();
  const tmdbMatch = s.match(/^(?:tmdb-(?:movie|tv)-)?(\d+)$/i);
  if (tmdbMatch) {
    const n = Number(tmdbMatch[1]);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

    // 1. Deduplicated Movies Watched & TV Shows Watched
    const watchedMovieKeys = new Set<string>();
    const watchedMovieTmdbIds = new Set<number>();
    const completedTvKeys = new Set<string>();
    const completedTvTmdbIds = new Set<number>();
    const inProgressTvKeys = new Set<string>();
    const ratedKeys = new Set<string>();
    const reviewKeys = new Set<string>();
    const mediaIdToCanonical = new Map<string, string>();

    const canonicalize = (
      isTv: boolean,
      mediaId: string,
      tmdbId?: number | null
    ): { key: string; num: number | null } => {
      const mapped = mediaIdToCanonical.get(mediaId);
      if (mapped) {
        const mNum = mapped.startsWith("movie:") || mapped.startsWith("tv:")
          ? Number(mapped.split(":")[1])
          : null;
        return { key: mapped, num: mNum && Number.isFinite(mNum) ? mNum : null };
      }
      const num = tmdbId || extractSafeTmdbId(mediaId);
      const prefix = isTv ? "tv" : "movie";
      const key = num ? `${prefix}:${num}` : `${prefix}:raw:${mediaId.toLowerCase()}`;
      mediaIdToCanonical.set(mediaId, key);
      return { key, num };
    };

    const addWatchedMovie = (mediaId: string, tmdbId?: number | null) => {
      const { key, num } = canonicalize(false, mediaId, tmdbId);
      watchedMovieKeys.add(key);
      if (num) watchedMovieTmdbIds.add(num);
    };

    const addCompletedTv = (mediaId: string, tmdbId?: number | null) => {
      const { key, num } = canonicalize(true, mediaId, tmdbId);
      completedTvKeys.add(key);
      if (num) completedTvTmdbIds.add(num);
    };

    for (const row of libraryRes.data || []) {
      const isTv = row.media_type === "tv" || String(row.media_id).includes("tv");
      const { key } = canonicalize(isTv, row.media_id, row.tmdb_id);
      const hasRating = typeof row.rating === "number" && row.rating > 0;
      const hasWatched = Boolean(row.is_watched || hasRating || row.watched_date);

      if (hasRating) ratedKeys.add(key);
      if (row.review_text && String(row.review_text).trim().length > 0) {
        reviewKeys.add(key);
      }
      if (hasWatched) {
        if (isTv) addCompletedTv(row.media_id, row.tmdb_id);
        else addWatchedMovie(row.media_id, row.tmdb_id);
      }
    }

    for (const r of ratingsRes.data || []) {
      const isTv = String(r.media_id).includes("tv");
      const { key, num } = canonicalize(isTv, r.media_id);
      ratedKeys.add(key);
      if (isTv) addCompletedTv(r.media_id, num);
      else addWatchedMovie(r.media_id, num);
    }

    for (const rev of reviewsRes.data || []) {
      const isTv = String(rev.media_id).includes("tv");
      const { key } = canonicalize(isTv, rev.media_id);
      reviewKeys.add(key);
    }

    for (const j of journalRes.data || []) {
      const isTv = String(j.media_id).includes("tv");
      const { num } = canonicalize(isTv, j.media_id);
      if (isTv) addCompletedTv(j.media_id, num);
      else addWatchedMovie(j.media_id, num);
    }

    for (const tm of trackedMoviesRes.data || []) {
      if (tm.is_watched) {
        addWatchedMovie(tm.media_id, parseTmdbNumericId(tm.media_id));
      }
    }

    // Tracked TV episodes (unique per show + season + episode)
    const watchedEpisodesByShow = new Map<
      number,
      Array<{ seasonNumber: number; episodeNumber: number }>
    >();
    const uniqueEpisodeKeys = new Set<string>();

    for (const ep of trackedEpisodesRes.data || []) {
      const num = parseTmdbNumericId(ep.media_id);
      const showKey = num ? `tv:${num}` : `tv:${ep.media_id}`;
      const epKey = `${showKey}:s${ep.season_number}e${ep.episode_number}`;
      if (uniqueEpisodeKeys.has(epKey)) continue;
      uniqueEpisodeKeys.add(epKey);

      if (num) {
        const arr = watchedEpisodesByShow.get(num) || [];
        arr.push({
          seasonNumber: Number(ep.season_number),
          episodeNumber: Number(ep.episode_number),
        });
        watchedEpisodesByShow.set(num, arr);
      }
      if (!completedTvKeys.has(showKey)) {
        inProgressTvKeys.add(showKey);
      }
    }

    for (const ts of trackedShowsRes.data || []) {
      const num = parseTmdbNumericId(ts.media_id);
      const showKey = num ? `tv:${num}` : `tv:${ts.media_id}`;
      if (ts.status === "completed") {
        addCompletedTv(ts.media_id, num);
        inProgressTvKeys.delete(showKey);
      } else if (ts.status === "watching" && !completedTvKeys.has(showKey)) {
        inProgressTvKeys.add(showKey);
      }
    }

    // 2. Total Time Watched (Real TMDB movie + episode runtimes)
    const movieIdsToFetch = Array.from(watchedMovieTmdbIds);
    const movieRuntimes = await mapWithConcurrency(movieIdsToFetch, 20, getMovieRuntimeMinutes);

    let movieMinutes = 0;
    let missingMovieRuntimeCount = 0;
    for (const rt of movieRuntimes) {
      if (rt && rt > 0) movieMinutes += rt;
      else missingMovieRuntimeCount += 1;
    }

    // Group watched episodes by (tmdbId, seasonNumber)
    const seasonKeysNeeded = new Set<string>();
    for (const [tvId, eps] of watchedEpisodesByShow.entries()) {
      for (const ep of eps) {
        seasonKeysNeeded.add(`${tvId}:${ep.seasonNumber}`);
      }
    }

    const seasonRuntimeLookup = new Map<
      string,
      { episodes: Map<number, number | null>; fallbackRuntime: number | null }
    >();
    await mapWithConcurrency(Array.from(seasonKeysNeeded), 10, async (pair) => {
      const [tvStr, sStr] = pair.split(":");
      const res = await getSeasonEpisodeRuntimes(Number(tvStr), Number(sStr));
      seasonRuntimeLookup.set(pair, res);
    });

    let tvMinutes = 0;
    let missingEpisodeRuntimeCount = 0;
    for (const [tvId, eps] of watchedEpisodesByShow.entries()) {
      for (const ep of eps) {
        const sData = seasonRuntimeLookup.get(`${tvId}:${ep.seasonNumber}`);
        const rt = sData?.episodes.get(ep.episodeNumber) ?? sData?.fallbackRuntime ?? null;
        if (rt && rt > 0) tvMinutes += rt;
        else missingEpisodeRuntimeCount += 1;
      }
    }

    // Include completed TV shows that have no per-episode rows in tracked_episodes,
    // using verified TMDB episode count * episode runtime (never fabricating missing runtimes).
    let estimatedCompletedEpisodes = 0;
    const completedTvWithoutEpLogs = Array.from(completedTvTmdbIds).filter(
      (tvId) => !watchedEpisodesByShow.has(tvId)
    );
    if (completedTvWithoutEpLogs.length > 0) {
      await mapWithConcurrency(completedTvWithoutEpLogs, 10, async (tvId) => {
        try {
          const det = await MediaDataService.getTVDetails(String(tvId), false);
          const show = det?.show;
          const epCount =
            show?.seasons?.reduce((sum, s) => sum + (s.seasonNumber > 0 ? s.episodes?.length || 0 : 0), 0) ||
            0;
          const avgRt = show?.runtime && show.runtime > 0 ? show.runtime : null;
          if (epCount > 0 && avgRt) {
            tvMinutes += epCount * avgRt;
            estimatedCompletedEpisodes += epCount;
          } else {
            missingEpisodeRuntimeCount += Math.max(1, epCount);
          }
        } catch {
          missingEpisodeRuntimeCount += 1;
        }
      });
    }

    const totalMinutes = movieMinutes + tvMinutes;

    return NextResponse.json(
      {
        success: true,
        counts: {
          moviesWatched: watchedMovieKeys.size,
          tvShowsCompleted: completedTvKeys.size,
          tvShowsInProgress: inProgressTvKeys.size,
          totalTitlesWatched: watchedMovieKeys.size + completedTvKeys.size,
          episodesWatched: uniqueEpisodeKeys.size + estimatedCompletedEpisodes,
          ratingsCount: ratedKeys.size,
          reviewsCount: reviewKeys.size,
        },
        watchTime: {
          totalMinutes,
          movieMinutes,
          tvMinutes,
          totalHours: Math.round(totalMinutes / 60),
          totalDays: Number((totalMinutes / (60 * 24)).toFixed(1)),
          missingMovieRuntimeCount,
          missingEpisodeRuntimeCount,
          isIncomplete: missingMovieRuntimeCount > 0 || missingEpisodeRuntimeCount > 0,
        },
      },
      { headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to compute profile stats";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
