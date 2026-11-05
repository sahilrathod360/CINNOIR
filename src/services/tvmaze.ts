import { TVmazeEpisode, TVmazeShowInfo, TVmazeSchedule } from "@/types";

interface TVmazeRawShow {
  id: number;
  url: string;
  name: string;
  type: string;
  language: string;
  status: string;
  runtime?: number;
  averageRuntime?: number;
  premiered?: string;
  ended?: string;
  officialSite?: string;
  schedule?: {
    time: string;
    days: string[];
  };
  rating?: {
    average?: number;
  };
  network?: {
    id: number;
    name: string;
    country?: {
      name: string;
      code: string;
      timezone: string;
    };
  };
  webChannel?: {
    id: number;
    name: string;
    country?: {
      name: string;
      code: string;
      timezone: string;
    };
  };
  externals?: {
    tvrage?: number | null;
    thetvdb?: number | null;
    imdb?: string | null;
  };
  image?: {
    medium?: string;
    original?: string;
  };
  summary?: string;
  _embedded?: {
    episodes?: TVmazeRawEpisode[];
    seasons?: TVmazeRawSeason[];
  };
}

interface TVmazeRawEpisode {
  id: number;
  url: string;
  name: string;
  season: number;
  number: number;
  type?: string;
  airdate?: string;
  airtime?: string;
  airstamp?: string;
  runtime?: number;
  rating?: {
    average?: number;
  };
  image?: {
    medium?: string;
    original?: string;
  };
  summary?: string;
}

interface TVmazeRawSeason {
  id: number;
  url: string;
  number: number;
  name?: string;
  episodeOrder?: number;
  premiereDate?: string;
  endDate?: string;
  network?: { name: string };
  webChannel?: { name: string };
  image?: { medium?: string; original?: string };
  summary?: string;
}

// In-memory cache for TVmaze responses
const showCache = new Map<string, { timestamp: number; data: TVmazeShowInfo | null }>();
const episodesCache = new Map<number, { timestamp: number; data: TVmazeEpisode[] }>();

const TVMAZE_CACHE_TTL = 1000 * 60 * 60 * 3; // 3 hours

export const TVmazeService = {
  /**
   * Strips HTML tags from TVmaze summaries.
   */
  cleanSummary(html?: string): string {
    if (!html) return "";
    return html.replace(/<[^>]+>/g, "").trim();
  },

  /**
   * Resolves a TV show from TVmaze using reliable external IDs first (IMDb ID, TheTVDB ID),
   * falling back to title search.
   */
  async findShow(params: {
    imdbId?: string;
    tvdbId?: number;
    title?: string;
    year?: number;
  }): Promise<TVmazeShowInfo | null> {
    const cacheKey = params.imdbId || (params.tvdbId ? `tvdb-${params.tvdbId}` : `title-${params.title}-${params.year}`);
    const cached = showCache.get(cacheKey);
    const now = Date.now();
    if (cached && now - cached.timestamp < TVMAZE_CACHE_TTL) {
      return cached.data;
    }

    let rawShow: TVmazeRawShow | null = null;

    try {
      // 1. Try IMDb lookup first (most accurate)
      if (params.imdbId) {
        const imdbUrl = `https://api.tvmaze.com/lookup/shows?imdb=${encodeURIComponent(params.imdbId)}`;
        const res = await fetch(imdbUrl, { signal: AbortSignal.timeout(3500) });
        if (res.ok) {
          rawShow = await res.json();
        }
      }

      // 2. Try TheTVDB lookup if IMDb wasn't found
      if (!rawShow && params.tvdbId) {
        const tvdbUrl = `https://api.tvmaze.com/lookup/shows?thetvdb=${params.tvdbId}`;
        const res = await fetch(tvdbUrl, { signal: AbortSignal.timeout(3500) });
        if (res.ok) {
          rawShow = await res.json();
        }
      }

      // 3. Fallback: Search by title if external IDs failed or were absent
      if (!rawShow && params.title) {
        const searchUrl = `https://api.tvmaze.com/singlesearch/shows?q=${encodeURIComponent(params.title)}`;
        const res = await fetch(searchUrl, { signal: AbortSignal.timeout(3500) });
        if (res.ok) {
          const candidate: TVmazeRawShow = await res.json();
          // Verify title or year match if candidate returned
          if (candidate?.premiered && params.year) {
            const candidateYear = parseInt(candidate.premiered.substring(0, 4), 10);
            if (Math.abs(candidateYear - params.year) <= 1) {
              rawShow = candidate;
            }
          } else {
            rawShow = candidate;
          }
        }
      }
    } catch (e) {
      console.warn("[TVmazeService] Error looking up show:", e);
    }

    if (!rawShow) {
      showCache.set(cacheKey, { timestamp: now, data: null });
      return null;
    }

    const schedule: TVmazeSchedule = {
      time: rawShow.schedule?.time || "",
      days: rawShow.schedule?.days || [],
    };

    const info: TVmazeShowInfo = {
      id: rawShow.id,
      name: rawShow.name,
      status: rawShow.status || "Unknown",
      schedule,
      network: rawShow.network?.name,
      webChannel: rawShow.webChannel?.name,
      officialSite: rawShow.officialSite,
      summary: this.cleanSummary(rawShow.summary),
      externals: {
        tvrage: rawShow.externals?.tvrage || null,
        thetvdb: rawShow.externals?.thetvdb || null,
        imdb: rawShow.externals?.imdb || null,
      },
    };

    showCache.set(cacheKey, { timestamp: now, data: info });
    return info;
  },

  /**
   * Retrieves all episodes for a TVmaze show ID, normalized and cached.
   */
  async getShowEpisodes(tvmazeId: number): Promise<TVmazeEpisode[]> {
    const cached = episodesCache.get(tvmazeId);
    const now = Date.now();
    if (cached && now - cached.timestamp < TVMAZE_CACHE_TTL) {
      return cached.data;
    }

    try {
      const url = `https://api.tvmaze.com/shows/${tvmazeId}/episodes`;
      const res = await fetch(url, { signal: AbortSignal.timeout(3500) });
      if (!res.ok) {
        return [];
      }

      const list: TVmazeRawEpisode[] = await res.json();
      if (!Array.isArray(list)) {
        return [];
      }

      const episodes: TVmazeEpisode[] = list.map((ep) => ({
        id: ep.id,
        season: ep.season,
        number: ep.number,
        name: ep.name || `Episode ${ep.number}`,
        airdate: ep.airdate || "",
        airtime: ep.airtime || "",
        airstamp: ep.airstamp,
        runtime: ep.runtime,
        rating: ep.rating?.average || null,
        image: ep.image ? { medium: ep.image.medium, original: ep.image.original } : null,
        summary: this.cleanSummary(ep.summary),
      }));

      episodesCache.set(tvmazeId, { timestamp: now, data: episodes });
      return episodes;
    } catch (e) {
      console.warn(`[TVmazeService] Error fetching episodes for show ${tvmazeId}:`, e);
      return [];
    }
  },

  /**
   * Supplementary season episodes lookup by show external ID and season number.
   */
  async getSeasonEpisodes(params: {
    imdbId?: string;
    tvdbId?: number;
    title?: string;
    seasonNumber: number;
  }): Promise<TVmazeEpisode[]> {
    const show = await this.findShow({
      imdbId: params.imdbId,
      tvdbId: params.tvdbId,
      title: params.title,
    });

    if (!show) return [];

    const allEpisodes = await this.getShowEpisodes(show.id);
    return allEpisodes.filter((ep) => ep.season === params.seasonNumber);
  },

  /**
   * Search shows on TVmaze by name
   */
  async searchShows(query: string): Promise<TVmazeShowInfo[]> {
    if (!query.trim()) return [];
    try {
      const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query.trim())}`, {
        signal: AbortSignal.timeout(3500),
      });
      if (!res.ok) return [];
      const list: Array<{ show: TVmazeRawShow }> = await res.json();
      return (list || []).map((item) => ({
        id: item.show.id,
        name: item.show.name,
        status: item.show.status || "Unknown",
        schedule: {
          time: item.show.schedule?.time || "",
          days: item.show.schedule?.days || [],
        },
        network: item.show.network?.name,
        webChannel: item.show.webChannel?.name,
        officialSite: item.show.officialSite,
        summary: this.cleanSummary(item.show.summary),
        externals: {
          tvrage: item.show.externals?.tvrage || null,
          thetvdb: item.show.externals?.thetvdb || null,
          imdb: item.show.externals?.imdb || null,
        },
      }));
    } catch {
      return [];
    }
  },
};
