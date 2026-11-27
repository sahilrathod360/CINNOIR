import { NextRequest, NextResponse } from "next/server";
import { MOVIE_GENRES, TV_GENRES } from "@/services/mediaFilters";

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
  seasonNumber?: number;
  episodeNumber?: number;
  episodeTitle?: string;
  posterUrl: string;
  ottStatus: "confirmed" | "not_announced";
  confirmationStatus: "Confirmed" | "Scheduled";
  source: "TMDB";
}

const REGION_CACHE = new Map<string, { events: CalendarEventItem[]; fetchedAt: number }>();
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

async function tmdbGet<T>(path: string, params: Record<string, string | number> = {}): Promise<T | null> {
  const key = process.env.TMDB_API_KEY || process.env.NEXT_PUBLIC_TMDB_API_KEY;
  if (!key) return null;
  const qs = new URLSearchParams({ api_key: key });
  for (const [k, v] of Object.entries(params)) {
    qs.set(k, String(v));
  }
  try {
    const res = await fetch(`https://api.themoviedb.org/3${path}?${qs.toString()}`, {
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function isoOffset(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  return d.toISOString().split("T")[0];
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const region = (searchParams.get("region") || "IN").toUpperCase().slice(0, 2);

    const cached = REGION_CACHE.get(region);
    if (cached && Date.now() - cached.fetchedAt < CACHE_TTL) {
      return NextResponse.json({
        region,
        cached: true,
        events: cached.events,
      });
    }

    const past21 = isoOffset(-21);
    const future75 = isoOffset(75);

    const [upcomingMovies, discoverMovies, onTheAirTV, airingTodayTV] = await Promise.all([
      tmdbGet<{ results?: any[] }>("/movie/upcoming", { region, page: 1 }),
      tmdbGet<{ results?: any[] }>("/discover/movie", {
        region,
        "primary_release_date.gte": past21,
        "primary_release_date.lte": future75,
        sort_by: "popularity.desc",
        page: 1,
      }),
      tmdbGet<{ results?: any[] }>("/tv/on_the_air", { page: 1 }),
      tmdbGet<{ results?: any[] }>("/tv/airing_today", { page: 1 }),
    ]);

    const movieMap = new Map<number, any>();
    for (const m of [...(upcomingMovies?.results || []), ...(discoverMovies?.results || [])]) {
      if (m?.id && m?.poster_path && !movieMap.has(m.id)) {
        movieMap.set(m.id, m);
      }
    }

    const tvMap = new Map<number, any>();
    for (const t of [...(airingTodayTV?.results || []), ...(onTheAirTV?.results || [])]) {
      if (t?.id && t?.poster_path && !tvMap.has(t.id)) {
        tvMap.set(t.id, t);
      }
    }

    const topMovies = Array.from(movieMap.values()).slice(0, 18);
    const topTV = Array.from(tvMap.values()).slice(0, 18);

    const events: CalendarEventItem[] = [];

    // Fetch real movie release_dates + watch/providers
    await Promise.all(
      topMovies.map(async (m) => {
        const [rdRes, wpRes] = await Promise.all([
          tmdbGet<{ results?: { iso_3166_1: string; release_dates: { type: number; release_date: string }[] }[] }>(
            `/movie/${m.id}/release_dates`
          ),
          tmdbGet<{ results?: Record<string, { flatrate?: { provider_name: string }[] }> }>(
            `/movie/${m.id}/watch/providers`
          ),
        ]);

        const regionalProviders = (wpRes?.results?.[region]?.flatrate || []).map((p) => p.provider_name);
        const regionBlock =
          rdRes?.results?.find((r) => r.iso_3166_1 === region) ||
          rdRes?.results?.find((r) => r.iso_3166_1 === "US");

        const genres = (m.genre_ids || [])
          .map((gid: number) => MOVIE_GENRE_MAP.get(gid))
          .filter(Boolean) as string[];

        const addedKinds = new Set<string>();
        const hasDigital = Boolean(regionBlock?.release_dates?.some((d) => d.type === 4));

        if (regionBlock?.release_dates?.length) {
          for (const entry of regionBlock.release_dates) {
            const dateStr = entry.release_date?.split("T")[0];
            if (!dateStr) continue;

            let kind: CalendarEventKind = "theatrical";
            let kindLabel = "Theatrical Release";
            if (entry.type === 4) {
              kind = regionalProviders.length > 0 ? "ott" : "digital";
              kindLabel = regionalProviders.length > 0 ? "OTT / Streaming Release" : "Digital / PVOD Release";
            } else if (entry.type === 5) {
              kind = "physical";
              kindLabel = "Physical Media Release";
            } else if (entry.type === 1 || entry.type === 2) {
              kind = "festival";
              kindLabel = "Festival / Premiere";
            } else if (entry.type !== 3) {
              continue;
            }

            if (addedKinds.has(`${kind}-${dateStr}`)) continue;
            addedKinds.add(`${kind}-${dateStr}`);

            events.push({
              id: `cal-movie-${m.id}-${kind}-${dateStr}`,
              mediaId: `tmdb-movie-${m.id}`,
              tmdbId: m.id,
              mediaType: "movie",
              title: m.title,
              slug: createSlug(m.title, m.id),
              date: dateStr,
              kind,
              kindLabel,
              region: regionBlock.iso_3166_1,
              language: m.original_language || "en",
              genres,
              platforms: kind === "ott" || kind === "digital" ? regionalProviders : [],
              networkOrDistributor:
                kind === "ott" && regionalProviders.length > 0
                  ? regionalProviders[0]
                  : kind === "theatrical"
                  ? "Theatrical"
                  : kindLabel,
              posterUrl: `https://image.tmdb.org/t/p/w300${m.poster_path}`,
              ottStatus: hasDigital || regionalProviders.length > 0 ? "confirmed" : "not_announced",
              confirmationStatus: "Confirmed",
              source: "TMDB",
            });
          }
        } else if (m.release_date) {
          events.push({
            id: `cal-movie-${m.id}-theatrical-${m.release_date}`,
            mediaId: `tmdb-movie-${m.id}`,
            tmdbId: m.id,
            mediaType: "movie",
            title: m.title,
            slug: createSlug(m.title, m.id),
            date: m.release_date.split("T")[0],
            kind: "theatrical",
            kindLabel: "Theatrical Release",
            region,
            language: m.original_language || "en",
            genres,
            platforms: regionalProviders,
            networkOrDistributor: "Theatrical",
            posterUrl: `https://image.tmdb.org/t/p/w300${m.poster_path}`,
            ottStatus: regionalProviders.length > 0 ? "confirmed" : "not_announced",
            confirmationStatus: "Confirmed",
            source: "TMDB",
          });
        }
      })
    );

    // Fetch real TV episode air dates + networks + watch/providers
    await Promise.all(
      topTV.map(async (t) => {
        const [tvDet, wpRes] = await Promise.all([
          tmdbGet<any>(`/tv/${t.id}`),
          tmdbGet<{ results?: Record<string, { flatrate?: { provider_name: string }[] }> }>(
            `/tv/${t.id}/watch/providers`
          ),
        ]);
        if (!tvDet) return;

        const networks: string[] = (tvDet.networks || []).map((n: { name: string }) => n.name);
        const regionalProviders = (wpRes?.results?.[region]?.flatrate || []).map((p) => p.provider_name);
        const platforms = Array.from(new Set([...regionalProviders, ...networks]));
        const genres = (tvDet.genres || []).map((g: { id: number; name: string }) => TV_GENRE_MAP.get(g.id) || g.name);

        const epList = [tvDet.next_episode_to_air, tvDet.last_episode_to_air].filter(Boolean);
        const seenDates = new Set<string>();

        for (const ep of epList) {
          const dateStr = ep.air_date?.split("T")[0];
          if (!dateStr || seenDates.has(dateStr)) continue;
          seenDates.add(dateStr);

          const isFinale = ep.episode_type === "finale";
          const isPremiere = ep.episode_number === 1;
          const isStreamingOnly = networks.some((n) =>
            /netflix|prime video|apple tv\+|disney\+|hotstar|jiohotstar|hulu|peacock|paramount\+|sonyliv|zee5/i.test(n)
          );

          const kind: CalendarEventKind = isFinale
            ? "season_finale"
            : isPremiere
            ? "season_premiere"
            : isStreamingOnly
            ? "streaming_series"
            : "episode";

          const kindLabel = isFinale
            ? "Season Finale"
            : isPremiere
            ? "Season Premiere"
            : isStreamingOnly
            ? "Streaming Episode"
            : "New Episode";

          events.push({
            id: `cal-tv-${t.id}-s${ep.season_number}e${ep.episode_number}`,
            mediaId: `tmdb-tv-${t.id}`,
            tmdbId: t.id,
            mediaType: "tv",
            title: tvDet.name || t.name,
            slug: createSlug(tvDet.name || t.name, t.id),
            date: dateStr,
            kind,
            kindLabel,
            region,
            language: tvDet.original_language || t.original_language || "en",
            genres,
            platforms,
            networkOrDistributor: platforms[0] || "Broadcast",
            seasonNumber: ep.season_number,
            episodeNumber: ep.episode_number,
            episodeTitle: ep.name,
            posterUrl: `https://image.tmdb.org/t/p/w300${t.poster_path}`,
            ottStatus: platforms.length > 0 ? "confirmed" : "not_announced",
            confirmationStatus: "Confirmed",
            source: "TMDB",
          });
        }
      })
    );

    events.sort((a, b) => a.date.localeCompare(b.date));
    REGION_CACHE.set(region, { events, fetchedAt: Date.now() });

    return NextResponse.json({
      region,
      cached: false,
      events,
    });
  } catch (err) {
    console.error("[API /calendar] Error:", err);
    return NextResponse.json({ error: "Unable to load calendar events.", events: [] }, { status: 500 });
  }
}
