export interface OmdbNormalizedRatings {
  available: boolean;
  source: "OMDb";
  imdbId: string | null;
  imdbRating: number | null;
  imdbVotes: string | null;
  rottenTomatoes: string | null;
  metacritic: number | null;
  rated: string | null;
  awardsSummary: string | null;
  boxOffice: string | null;
}

interface OmdbRawResponse {
  Response?: "True" | "False";
  Error?: string;
  Title?: string;
  Year?: string;
  Rated?: string;
  imdbID?: string;
  imdbRating?: string;
  imdbVotes?: string;
  Metascore?: string;
  Awards?: string;
  BoxOffice?: string;
  Ratings?: Array<{ Source?: string; Value?: string }>;
}

const OMDB_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const OMDB_DAILY_SOFT_LIMIT = 900; // Free plan allows 1,000/day; leave safety buffer

const omdbCache = new Map<string, { timestamp: number; data: OmdbNormalizedRatings }>();
const omdbInFlight = new Map<string, Promise<OmdbNormalizedRatings>>();

let dailyCounter = {
  dateUtc: new Date().toISOString().slice(0, 10),
  count: 0,
};

function canMakeOmdbRequest(): boolean {
  const today = new Date().toISOString().slice(0, 10);
  if (dailyCounter.dateUtc !== today) {
    dailyCounter = { dateUtc: today, count: 0 };
  }
  return dailyCounter.count < OMDB_DAILY_SOFT_LIMIT;
}

function recordOmdbRequest(): void {
  const today = new Date().toISOString().slice(0, 10);
  if (dailyCounter.dateUtc !== today) {
    dailyCounter = { dateUtc: today, count: 0 };
  }
  dailyCounter.count += 1;
}

function cleanNa(val?: string | null): string | null {
  if (!val || typeof val !== "string") return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.toUpperCase() === "N/A") return null;
  return trimmed;
}

function emptyOmdbResult(imdbId: string | null = null): OmdbNormalizedRatings {
  return {
    available: false,
    source: "OMDb",
    imdbId,
    imdbRating: null,
    imdbVotes: null,
    rottenTomatoes: null,
    metacritic: null,
    rated: null,
    awardsSummary: null,
    boxOffice: null,
  };
}

function normalizeOmdbResponse(raw: OmdbRawResponse): OmdbNormalizedRatings {
  if (raw.Response !== "True") {
    return emptyOmdbResult(cleanNa(raw.imdbID));
  }

  const rawImdb = cleanNa(raw.imdbRating);
  const parsedImdb = rawImdb ? parseFloat(rawImdb) : NaN;
  const imdbRating = Number.isFinite(parsedImdb) ? parsedImdb : null;

  const rtEntry = Array.isArray(raw.Ratings)
    ? raw.Ratings.find((r) => r.Source === "Rotten Tomatoes")
    : undefined;
  const rottenTomatoes = cleanNa(rtEntry?.Value);

  const rawMeta = cleanNa(raw.Metascore);
  let metacritic: number | null = null;
  if (rawMeta) {
    const m = parseInt(rawMeta, 10);
    if (Number.isFinite(m)) metacritic = m;
  } else if (Array.isArray(raw.Ratings)) {
    const mcEntry = raw.Ratings.find((r) => r.Source === "Metacritic");
    const mcVal = cleanNa(mcEntry?.Value);
    if (mcVal) {
      const m = parseInt(mcVal.split("/")[0], 10);
      if (Number.isFinite(m)) metacritic = m;
    }
  }

  const imdbId = cleanNa(raw.imdbID);
  const imdbVotes = cleanNa(raw.imdbVotes);
  const rated = cleanNa(raw.Rated);
  const awardsSummary = cleanNa(raw.Awards);
  const boxOffice = cleanNa(raw.BoxOffice);

  const available = Boolean(
    imdbId || imdbRating !== null || rottenTomatoes || metacritic !== null
  );

  return {
    available,
    source: "OMDb",
    imdbId,
    imdbRating,
    imdbVotes,
    rottenTomatoes,
    metacritic,
    rated,
    awardsSummary,
    boxOffice,
  };
}

export const OmdbService = {
  /**
   * Fetches external ratings from OMDb using IMDb ID (preferred) or title+year fallback.
   * Never exposes OMDB_API_KEY in errors or logs, and respects the free-plan daily quota.
   */
  async getRatings(params: {
    imdbId?: string | null;
    title?: string | null;
    year?: number | null;
    type?: "movie" | "tv";
  }): Promise<OmdbNormalizedRatings> {
    const apiKey = process.env.OMDB_API_KEY?.trim();
    if (!apiKey) {
      return emptyOmdbResult(cleanNa(params.imdbId));
    }

    const imdbId = cleanNa(params.imdbId);
    const title = cleanNa(params.title);
    const year = params.year && Number.isFinite(params.year) ? params.year : null;
    const omdbType = params.type === "tv" ? "series" : "movie";

    if (!imdbId && !title) {
      return emptyOmdbResult(null);
    }

    const cacheKey = imdbId
      ? `imdb:${imdbId}`
      : `title:${omdbType}:${title?.toLowerCase()}:${year || ""}`;

    const cached = omdbCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < OMDB_CACHE_TTL_MS) {
      return cached.data;
    }

    const existingInFlight = omdbInFlight.get(cacheKey);
    if (existingInFlight) {
      return existingInFlight;
    }

    if (!canMakeOmdbRequest()) {
      return emptyOmdbResult(imdbId);
    }

    const run = async (): Promise<OmdbNormalizedRatings> => {
      const qs = new URLSearchParams({ apikey: apiKey });
      if (imdbId) {
        qs.set("i", imdbId);
      } else if (title) {
        qs.set("t", title);
        qs.set("type", omdbType);
        if (year) qs.set("y", String(year));
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);

      try {
        recordOmdbRequest();
        const res = await fetch(`https://www.omdbapi.com/?${qs.toString()}`, {
          signal: controller.signal,
          next: { revalidate: 86400 },
        });

        if (!res.ok) {
          return emptyOmdbResult(imdbId);
        }

        const raw = (await res.json()) as OmdbRawResponse;
        const normalized = normalizeOmdbResponse(raw);
        omdbCache.set(cacheKey, { timestamp: Date.now(), data: normalized });
        if (normalized.imdbId && !imdbId) {
          omdbCache.set(`imdb:${normalized.imdbId}`, {
            timestamp: Date.now(),
            data: normalized,
          });
        }
        return normalized;
      } catch {
        return emptyOmdbResult(imdbId);
      } finally {
        clearTimeout(timeout);
        omdbInFlight.delete(cacheKey);
      }
    };

    const promise = run();
    omdbInFlight.set(cacheKey, promise);
    return promise;
  },

  getDailyUsageSnapshot() {
    return {
      dateUtc: dailyCounter.dateUtc,
      used: dailyCounter.count,
      softLimit: OMDB_DAILY_SOFT_LIMIT,
      cacheSize: omdbCache.size,
    };
  },
};
