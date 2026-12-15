import { NextRequest, NextResponse } from "next/server";
import { MOVIE_GENRES, TV_GENRES } from "@/services/mediaFilters";

import type { TMDBMovieDTO, TMDBTVShowDTO } from "@/services/tmdb";

export const dynamic = "force-dynamic";

export type CalendarEventKind =
  | "theatrical"
  | "digital"
  | "ott"
  | "physical"
  | "festival"
  | "season_premiere"
  | "episode"
  | "season_finale"
  | "streaming_series"
  | "broadcast";

export interface CalendarEventItem {
  id: string;
  mediaId: string;
  tmdbId: number;
  mediaType: "movie" | "tv";
  title: string;
  slug: string;
  date: string; // YYYY-MM-DD
  kind: CalendarEventKind;
  kindLabel: string;
  region: string;
  language: string;
  genres: string[];
  platforms: string[];
  networkOrDistributor: string;
  posterUrl: string;
  ottStatus: "confirmed" | "not_announced";
  confirmationStatus: "Confirmed" | "Scheduled";
  source: "TMDB";
}

const REGION_MONTH_CACHE = new Map<
  string,
  { events: CalendarEventItem[]; fetchedAt: number }
>();
const CACHE_TTL = 15 * 60 * 1000;

const MOVIE_GENRE_MAP = new Map(MOVIE_GENRES.map((g) => [g.id, g.name]));
const TV_GENRE_MAP = new Map(TV_GENRES.map((g) => [g.id, g.name]));

function createSlug(title: string, id: number): string {
  const clean = (title || "title")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return `${clean || "title"}-${id}`;
}

async function tmdbGet<T>(
  path: string,
  params: Record<string, string | number> = {}
): Promise<T | null> {
  const key = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;
  if (!key) return null;
  const qs = new URLSearchParams({ api_key: key });
  for (const [k, v] of Object.entries(params)) {
    qs.set(k, String(v));
  }
  try {
    const res = await fetch(`https://api.themoviedb.org/3${path}?${qs.toString()}`, {
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function getMonthBounds(monthParam?: string | null): {
  monthKey: string;
  monthStart: string;
  monthEnd: string;
} {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth() + 1;

  if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
    const [y, m] = monthParam.split("-").map(Number);
    if (y >= 1990 && y <= 2035 && m >= 1 && m <= 12) {
      year = y;
      month = m;
    }
  }

  const mm = String(month).padStart(2, "0");
  const lastDay = new Date(year, month, 0).getDate();
  return {
    monthKey: `${year}-${mm}`,
    monthStart: `${year}-${mm}-01`,
    monthEnd: `${year}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const region = (searchParams.get("region") || "IN").toUpperCase().slice(0, 2);
    const { monthKey, monthStart, monthEnd } = getMonthBounds(searchParams.get("month"));

    const cacheKey = `${region}:${monthKey}`;
    const cached = REGION_MONTH_CACHE.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL) {
      return NextResponse.json(
        {
          region,
          month: monthKey,
          cached: true,
          events: cached.events,
        },
        {
          headers: {
            "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
          },
        }
      );
    }

    // Fetch monthly Theatrical releases, monthly OTT/Digital movie releases, and TV streaming/airing releases in parallel
    const [theatricalRes, ottMoviesRes, tvAirRes] = await Promise.all([
      tmdbGet<{ results?: TMDBMovieDTO[] }>("/discover/movie", {
        region,
        with_release_type: 3,
        "release_date.gte": monthStart,
        "release_date.lte": monthEnd,
        sort_by: "popularity.desc",
        page: 1,
      }),
      tmdbGet<{ results?: TMDBMovieDTO[] }>("/discover/movie", {
        watch_region: region,
        with_watch_monetization_types: "flatrate|free|ads",
        with_release_type: 4,
        "release_date.gte": monthStart,
        "release_date.lte": monthEnd,
        sort_by: "popularity.desc",
        page: 1,
      }),
      tmdbGet<{ results?: TMDBTVShowDTO[] }>("/discover/tv", {
        watch_region: region,
        with_watch_monetization_types: "flatrate|free|ads",
        "air_date.gte": monthStart,
        "air_date.lte": monthEnd,
        sort_by: "popularity.desc",
        page: 1,
      }),
    ]);

    const events: CalendarEventItem[] = [];
    const seenIds = new Set<string>();

    // Run all 3 enrichment phases concurrently (single waterfall instead of 3 sequential batches)
    const theatricalMovies = (theatricalRes?.results || [])
      .filter((m) => m?.id && m?.poster_path)
      .slice(0, 16);
    const ottMovies = (ottMoviesRes?.results || [])
      .filter((m) => m?.id && m?.poster_path)
      .slice(0, 12);
    const tvShows = (tvAirRes?.results || [])
      .filter((t) => t?.id && t?.poster_path)
      .slice(0, 10);

    await Promise.all([
      ...theatricalMovies.map(async (m) => {
        const rdRes = await tmdbGet<{
          results?: {
            iso_3166_1: string;
            release_dates: { type: number; release_date: string }[];
          }[];
        }>(`/movie/${m.id}/release_dates`);

        const regionBlock =
          rdRes?.results?.find((r) => r.iso_3166_1 === region) ||
          rdRes?.results?.find((r) => r.iso_3166_1 === "US");
        const theatricalEntry = regionBlock?.release_dates?.find(
          (d) => d.type === 3 && d.release_date
        );
        const dateStr =
          theatricalEntry?.release_date?.split("T")[0] || m.release_date || monthStart;
        if (!dateStr || dateStr < monthStart || dateStr > monthEnd) return;

        const id = `theatrical-movie-${m.id}-${dateStr}`;
        if (seenIds.has(id)) return;
        seenIds.add(id);

        events.push({
          id,
          mediaId: `tmdb-movie-${m.id}`,
          tmdbId: m.id,
          mediaType: "movie",
          title: m.title,
          slug: createSlug(m.title, m.id),
          date: dateStr,
          kind: "theatrical",
          kindLabel: "Theatrical Release",
          region: regionBlock?.iso_3166_1 || region,
          language: m.original_language || "en",
          genres: (m.genre_ids || [])
            .map((gid: number) => MOVIE_GENRE_MAP.get(gid))
            .filter(Boolean) as string[],
          platforms: [],
          networkOrDistributor: "Theaters",
          posterUrl: `https://image.tmdb.org/t/p/w500${m.poster_path}`,
          ottStatus: "not_announced",
          confirmationStatus: "Confirmed",
          source: "TMDB",
        });
      }),
      ...ottMovies.map(async (m) => {
        const detailRes = await tmdbGet<{
          release_dates?: {
            results?: {
              iso_3166_1: string;
              release_dates: { type: number; release_date: string }[];
            }[];
          };
          "watch/providers"?: {
            results?: Record<string, { flatrate?: { provider_name: string }[] }>;
          };
        }>(`/movie/${m.id}`, { append_to_response: "release_dates,watch/providers" });

        const providers = (detailRes?.["watch/providers"]?.results?.[region]?.flatrate || []).map(
          (p) => p.provider_name
        );
        const rdResults = detailRes?.release_dates?.results;
        const regionBlock =
          rdResults?.find((r) => r.iso_3166_1 === region) ||
          rdResults?.find((r) => r.iso_3166_1 === "US");
        const digitalEntry = regionBlock?.release_dates?.find(
          (d) => d.type === 4 && d.release_date
        );
        const dateStr =
          digitalEntry?.release_date?.split("T")[0] || m.release_date || monthStart;
        if (!dateStr || dateStr < monthStart || dateStr > monthEnd) return;

        const id = `ott-movie-${m.id}-${dateStr}`;
        if (seenIds.has(id)) return;
        seenIds.add(id);

        events.push({
          id,
          mediaId: `tmdb-movie-${m.id}`,
          tmdbId: m.id,
          mediaType: "movie",
          title: m.title,
          slug: createSlug(m.title, m.id),
          date: dateStr,
          kind: "ott",
          kindLabel: "OTT Release",
          region,
          language: m.original_language || "en",
          genres: (m.genre_ids || [])
            .map((gid: number) => MOVIE_GENRE_MAP.get(gid))
            .filter(Boolean) as string[],
          platforms: providers,
          networkOrDistributor: providers.join(", ") || "Streaming",
          posterUrl: `https://image.tmdb.org/t/p/w500${m.poster_path}`,
          ottStatus: providers.length > 0 ? "confirmed" : "not_announced",
          confirmationStatus: "Confirmed",
          source: "TMDB",
        });
      }),
      ...tvShows.map(async (t) => {
        const wpRes = await tmdbGet<{
          results?: Record<string, { flatrate?: { provider_name: string }[] }>;
        }>(`/tv/${t.id}/watch/providers`);
        const providers = (wpRes?.results?.[region]?.flatrate || []).map(
          (p) => p.provider_name
        );
        const dateStr = t.first_air_date || monthStart;
        const clampedDate =
          dateStr >= monthStart && dateStr <= monthEnd ? dateStr : monthStart;

        const id = `ott-tv-${t.id}-${clampedDate}`;
        if (seenIds.has(id)) return;
        seenIds.add(id);

        events.push({
          id,
          mediaId: `tmdb-tv-${t.id}`,
          tmdbId: t.id,
          mediaType: "tv",
          title: t.name,
          slug: createSlug(t.name, t.id),
          date: clampedDate,
          kind: "ott",
          kindLabel: "OTT Series",
          region,
          language: t.original_language || "en",
          genres: (t.genre_ids || [])
            .map((gid: number) => TV_GENRE_MAP.get(gid))
            .filter(Boolean) as string[],
          platforms: providers,
          networkOrDistributor: providers.join(", ") || "Streaming",
          posterUrl: `https://image.tmdb.org/t/p/w500${t.poster_path}`,
          ottStatus: providers.length > 0 ? "confirmed" : "not_announced",
          confirmationStatus: "Scheduled",
          source: "TMDB",
        });
      }),
    ]);

    events.sort((a, b) => a.date.localeCompare(b.date));
    REGION_MONTH_CACHE.set(cacheKey, { events, fetchedAt: Date.now() });

    return NextResponse.json(
      {
        region,
        month: monthKey,
        cached: false,
        events,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
        },
      }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load calendar";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
