import type { WatchedExclusionEngine } from "./watchedExclusion";
import { extractTmdbIdFromMediaId, mediaMatchKey } from "@/lib/mediaIdentity";
import {
  MediaItem,
  TVSeason,
  TVEpisode,
  CastMember,
  CrewMember,
  PersonSearchResult,
  PersonCreditItem,
  PersonDetails,
  EpisodeSearchResult,
  ThisOrThatItem,
  ThisOrThatMatchup,
} from "@/types";
import {
  CATEGORY_MAP,
  ThisOrThatCategory,
  buildValidatedMatchups,
  normalizeCategory,
} from "@/lib/thisOrThatPairing";

const universalSearchCache = new Map<
  string,
  { expiresAt: number; payload: { results: MediaItem[]; people: PersonSearchResult[]; episodes: EpisodeSearchResult[] } }
>();
const personDetailsCache = new Map<number, { expiresAt: number; payload: PersonDetails }>();


// --- TMDB DTOs ---

export interface TMDBMovieDTO {
  id: number;
  title: string;
  original_title?: string;
  overview: string;
  release_date?: string;
  runtime?: number;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average: number;
  vote_count: number;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  tagline?: string;
  status?: string;
  original_language?: string;
  production_countries?: { iso_3166_1: string; name: string }[];
  credits?: {
    cast?: Array<{
      id: number;
      name: string;
      character: string;
      profile_path?: string | null;
      order: number;
    }>;
    crew?: Array<{
      id: number;
      name: string;
      job: string;
      department: string;
      profile_path?: string | null;
    }>;
  };
  videos?: {
    results?: Array<{
      id: string;
      key: string;
      name: string;
      site: string;
      type: string;
      official?: boolean;
    }>;
  };
  similar?: {
    results?: TMDBMovieDTO[];
  };
  recommendations?: {
    results?: TMDBMovieDTO[];
  };
  images?: {
    backdrops?: Array<{ file_path: string }>;
    posters?: Array<{ file_path: string }>;
    logos?: Array<{ file_path: string; iso_639_1?: string | null; vote_average?: number }>;
  };
  budget?: number;
  revenue?: number;
  production_companies?: Array<{ id: number; name: string }>;
  belongs_to_collection?: {
    id: number;
    name: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
  } | null;
  release_dates?: {
    results?: Array<{
      iso_3166_1: string;
      release_dates?: Array<{ certification?: string; type?: number }>;
    }>;
  };
  imdb_id?: string;
  external_ids?: {
    imdb_id?: string;
    tvdb_id?: number;
    tvrage_id?: number;
  };
}

export interface TMDBTVShowDTO {
  id: number;
  name: string;
  original_name?: string;
  overview: string;
  first_air_date?: string;
  last_air_date?: string;
  number_of_seasons?: number;
  number_of_episodes?: number;
  poster_path?: string | null;
  backdrop_path?: string | null;
  vote_average: number;
  vote_count: number;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  tagline?: string;
  status?: string;
  original_language?: string;
  origin_country?: string[];
  networks?: { id: number; name: string; logo_path?: string }[];
  created_by?: { id: number; name: string }[];
  external_ids?: {
    imdb_id?: string;
    tvdb_id?: number;
    tvrage_id?: number;
  };
  seasons?: Array<{
    id: number;
    name: string;
    overview: string;
    season_number: number;
    episode_count: number;
    poster_path?: string | null;
    air_date?: string;
  }>;
  next_episode_to_air?: {
    id: number;
    name: string;
    overview: string;
    air_date: string;
    episode_number: number;
    season_number: number;
    runtime?: number;
    still_path?: string | null;
    vote_average?: number;
  } | null;
  last_episode_to_air?: {
    id: number;
    name: string;
    overview: string;
    air_date: string;
    episode_number: number;
    season_number: number;
    runtime?: number;
    still_path?: string | null;
    vote_average?: number;
  } | null;
  credits?: {
    cast?: Array<{
      id: number;
      name: string;
      character: string;
      profile_path?: string | null;
      order: number;
    }>;
    crew?: Array<{
      id: number;
      name: string;
      job: string;
      department: string;
      profile_path?: string | null;
    }>;
  };
  videos?: {
    results?: Array<{
      id: string;
      key: string;
      name: string;
      site: string;
      type: string;
      official?: boolean;
    }>;
  };
  similar?: {
    results?: TMDBTVShowDTO[];
  };
  recommendations?: {
    results?: TMDBTVShowDTO[];
  };
  images?: {
    backdrops?: Array<{ file_path: string }>;
    posters?: Array<{ file_path: string }>;
    logos?: Array<{ file_path: string; iso_639_1?: string | null; vote_average?: number }>;
  };
  budget?: number;
  revenue?: number;
  production_companies?: Array<{ id: number; name: string }>;
  belongs_to_collection?: {
    id: number;
    name: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
  } | null;
  content_ratings?: {
    results?: Array<{ iso_3166_1: string; rating: string }>;
  };
}

export interface TMDBSeasonDTO {
  id: number;
  season_number: number;
  name: string;
  overview: string;
  poster_path?: string | null;
  air_date?: string;
  episodes?: Array<{
    id: number;
    episode_number: number;
    season_number: number;
    name: string;
    overview: string;
    runtime?: number;
    still_path?: string | null;
    air_date: string;
    vote_average: number;
  }>;
}

interface PersonalizedCatalogueMatch {
  media: MediaItem;
  category: "movie" | "tv" | "hidden_gem" | "strongest_match" | "outside_taste";
  matchScore: number;
  whyMatch: string;
  potentialDislike: string;
  explanation: string;
}

// --- TMDB Image Paths ---

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p";

export const tmdbImage = (
  path?: string | null,
  size: "w185" | "w300" | "w500" | "w780" | "w1280" | "original" = "w780"
): string => {
  if (!path) return "";
  if (path.startsWith("http")) return path;
  return `${TMDB_IMAGE_BASE}/${size}${path}`;
};

// --- TMDB Genre Lookup Tables ---

export const TMDB_GENRES_MAP: Record<number, string> = {
  // Movie genres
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
  // TV genres
  10759: "Action & Adventure",
  10762: "Kids",
  10763: "News",
  10764: "Reality",
  10765: "Sci-Fi & Fantasy",
  10766: "Soap",
  10767: "Talk",
  10768: "War & Politics",
};

// --- YouTube Trailer Extractor ---

export function extractYouTubeTrailer(
  videos?: { results?: Array<{ site: string; type: string; key: string; official?: boolean }> }
): string | undefined {
  if (!videos?.results || videos.results.length === 0) return undefined;

  // Prefer official trailer
  const officialTrailer = videos.results.find(
    (v) => v.site === "YouTube" && v.type === "Trailer" && v.official
  );
  if (officialTrailer) {
    return `https://www.youtube.com/embed/${officialTrailer.key}`;
  }

  // Any trailer
  const anyTrailer = videos.results.find((v) => v.site === "YouTube" && v.type === "Trailer");
  if (anyTrailer) {
    return `https://www.youtube.com/embed/${anyTrailer.key}`;
  }

  // Any teaser
  const teaser = videos.results.find((v) => v.site === "YouTube" && v.type === "Teaser");
  if (teaser) {
    return `https://www.youtube.com/embed/${teaser.key}`;
  }

  // Any YouTube video
  const anyVideo = videos.results.find((v) => v.site === "YouTube");
  if (anyVideo) {
    return `https://www.youtube.com/embed/${anyVideo.key}`;
  }

  return undefined;
}

// --- Server-safe TMDB HTTP Request Handler ---

// High-performance in-memory cache and request deduplication to eliminate duplicate network round-trips
interface TMDBMemoryCacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}
const tmdbMemoryCache = new Map<string, TMDBMemoryCacheEntry<unknown>>();
const tmdbInFlightRequests = new Map<string, Promise<unknown>>();
const slugToTmdbIdCache = new Map<string, number>();
const movieDetailsCache = new Map<string, { movie: MediaItem; related: MediaItem[] }>();
const tvDetailsCache = new Map<string, { show: MediaItem; related: MediaItem[] }>();
const seasonEpisodesCache = new Map<string, TVSeason>();
const resolvedMediaCache = new Map<string, {
  tmdbId: number;
  posterPath: string | null;
  backdropPath: string | null;
  genres: string[];
  overview: string;
  releaseYear?: number;
  title: string;
} | null>();

/**
 * Universal Server-safe TMDB API fetcher
 * Prioritizes TMDB_READ_ACCESS_TOKEN (v4 Bearer auth).
 * Falls back to TMDB_API_KEY (v3 query param auth).
 * Includes in-memory caching and in-flight request deduplication.
 */
export async function fetchFromTMDB<T>(
  endpoint: string,
  queryParams: Record<string, string | number | boolean> = {},
  revalidateSeconds: number = 3600
): Promise<T | null> {
  const readAccessToken = process.env.TMDB_READ_ACCESS_TOKEN?.trim();
  const apiKey = process.env.TMDB_API_KEY?.trim();

  if (!readAccessToken && !apiKey) {
    return null;
  }

  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(queryParams)) {
    if (v !== undefined && v !== null) {
      query.set(k, String(v));
    }
  }

  // If using v3 API key without v4 token, append api_key param
  if (!readAccessToken && apiKey) {
    query.set("api_key", apiKey);
  }

  const queryString = query.toString();
  const cacheKey = `${endpoint}?${queryString}`;

  // 1. In-memory Cache Check
  const cached = tmdbMemoryCache.get(cacheKey);
  const now = Date.now();
  if (cached && now - cached.timestamp < cached.ttl) {
    return cached.data as T;
  }

  // 2. In-flight Request Deduplication
  if (tmdbInFlightRequests.has(cacheKey)) {
    return tmdbInFlightRequests.get(cacheKey) as Promise<T | null>;
  }

  const url = `https://api.themoviedb.org/3${endpoint}${queryString ? `?${queryString}` : ""}`;
  const headers: Record<string, string> = {
    Accept: "application/json",
  };

  if (readAccessToken) {
    headers["Authorization"] = `Bearer ${readAccessToken.trim()}`;
  }

  const executeFetch = async (): Promise<T | null> => {
    const maxAttempts = 2;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6_000);

      try {
        const res = await fetch(url, {
          next: { revalidate: revalidateSeconds },
          headers,
          signal: controller.signal,
        });

        if (res.ok) {
          const data = (await res.json()) as T;
          // Cache in memory (minimum 5 mins, up to revalidateSeconds)
          const ttlMs = Math.max(revalidateSeconds * 1000, 300_000);
          tmdbMemoryCache.set(cacheKey, { data, timestamp: Date.now(), ttl: ttlMs });
          return data;
        }

        const retryable = res.status === 408 || res.status === 425 || res.status === 429 || res.status >= 500;
        if (!retryable || attempt === maxAttempts - 1) {
          if (res.status === 401) {
            console.warn(`[TMDB] 401 Unauthorized for ${endpoint}. Verify TMDB credentials in .env.local.`);
          } else if (res.status === 429) {
            console.warn(`[TMDB] 429 Rate Limit encountered for ${endpoint}.`);
          } else if (res.status !== 404) {
            console.warn(`[TMDB] Request failed with HTTP ${res.status} for ${endpoint}`);
          }
          return null;
        }
      } catch (error) {
        if (attempt === maxAttempts - 1) {
          console.error(`[TMDB] Network error connecting to ${endpoint}:`, error);
          return null;
        }
      } finally {
        clearTimeout(timeout);
      }

      await new Promise((resolve) => setTimeout(resolve, 200 * 2 ** attempt));
    }

    return null;
  };

  const fetchPromise = executeFetch().finally(() => {
    tmdbInFlightRequests.delete(cacheKey);
  });

  tmdbInFlightRequests.set(cacheKey, fetchPromise);
  return fetchPromise;
}

// --- Normalizers ---

function createSlug(title: string, id: number): string {
  const cleanTitle = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${id}-${cleanTitle}`;
}

export function normalizeTMDBMovie(
  dto: TMDBMovieDTO,
  options?: {
    credits?: TMDBMovieDTO["credits"];
    videos?: TMDBMovieDTO["videos"];
    similar?: TMDBMovieDTO["similar"];
  }
): MediaItem {
  const credits = options?.credits || dto.credits;
  const videos = options?.videos || dto.videos;

  const releaseDate = dto.release_date || "";
  const releaseYear = parseInt(releaseDate.split("-")[0], 10) || 0;

  // Extract genre names
  const genres: string[] = [];
  if (dto.genres && dto.genres.length > 0) {
    genres.push(...dto.genres.map((g) => g.name));
  } else if (dto.genre_ids && dto.genre_ids.length > 0) {
    genres.push(...dto.genre_ids.map((id) => TMDB_GENRES_MAP[id] || "Cinema"));
  }
  if (genres.length === 0) genres.push("Cinema");

  // Extract director (prefer exact job === "Director" before falling back to Directing department)
  const directorObj =
    credits?.crew?.find((c) => c.job === "Director") ||
    credits?.crew?.find((c) => c.department === "Directing");
  const director = directorObj?.name;

  // Extract cast (up to 24 for View All Cast)
  const cast: CastMember[] = (credits?.cast || []).slice(0, 24).map((c) => ({
    id: c.id,
    name: c.name,
    character: c.character || "Cast Member",
    avatarUrl: c.profile_path ? tmdbImage(c.profile_path, "w185") : undefined,
  }));

  // Extract crew
  const crew: CrewMember[] = (credits?.crew || [])
    .filter((c) =>
      ["Director", "Screenplay", "Writer", "Story", "Director of Photography", "Original Music Composer", "Cinematography"].includes(
        c.job
      )
    )
    .slice(0, 12)
    .map((c) => ({
      id: c.id,
      name: c.name,
      role: c.job,
      avatarUrl: c.profile_path ? tmdbImage(c.profile_path, "w185") : undefined,
    }));

  // Videos & Trailer
  const trailerUrl = extractYouTubeTrailer(videos);
  const videoList = (videos?.results || [])
    .filter((v) => v.site === "YouTube" && ["Trailer", "Teaser", "Clip", "Featurette"].includes(v.type))
    .slice(0, 6)
    .map((v) => ({
      key: v.key,
      name: v.name,
      type: v.type,
      site: v.site,
      official: v.official,
    }));

  // Certification (US -> IN -> first available)
  const rdResults = dto.release_dates?.results || [];
  const certEntry =
    rdResults.find((r) => r.iso_3166_1 === "US") ||
    rdResults.find((r) => r.iso_3166_1 === "IN") ||
    rdResults[0];
  const certification = certEntry?.release_dates?.find((d) => d.certification)?.certification || undefined;

  // Gallery
  const galleryBackdrops = (dto.images?.backdrops || [])
    .slice(0, 8)
    .map((b) => tmdbImage(b.file_path, "w780"))
    .filter(Boolean);
  const galleryPosters = (dto.images?.posters || [])
    .slice(0, 6)
    .map((p) => tmdbImage(p.file_path, "w500"))
    .filter(Boolean);

  const logos = dto.images?.logos || [];
  const preferredLogo =
    logos.find((l) => l.iso_639_1 === "en") ||
    logos.find((l) => l.iso_639_1 === dto.original_language) ||
    logos.find((l) => !l.iso_639_1);
  const titleLogoUrl = preferredLogo?.file_path
    ? `https://image.tmdb.org/t/p/w500${preferredLogo.file_path}`
    : undefined;

  // Status calculation
  const today = new Date().toISOString().split("T")[0];
  const isUpcoming = releaseDate > today;

  // Rating normalized to 5-star scale
  const communityRating = dto.vote_average ? Number(((dto.vote_average / 2).toFixed(1))) : 0;

  return {
    id: `tmdb-movie-${dto.id}`,
    tmdbId: dto.id,
    slug: createSlug(dto.title, dto.id),
    type: "movie",
    title: dto.title,
    originalTitle: dto.original_title,
    tagline: dto.tagline || undefined,
    synopsis: dto.overview || "No official synopsis has been cataloged for this cinematic title.",
    releaseYear,
    releaseDate,
    releaseType: "theatrical",
    releaseStatus: isUpcoming ? "upcoming" : "released",
    runtime: dto.runtime,
    genres,
    subgenres: genres.slice(1),
    storytellingPreferences: [],
    themes: [],
    language: dto.original_language?.toUpperCase() || "",
    country: dto.production_countries?.[0]?.name || "Global",
    director,
    cast,
    crew,
    posterUrl: tmdbImage(dto.poster_path, "w500"),
    backdropUrl: tmdbImage(dto.backdrop_path, "w1280"),
    titleLogoUrl,
    trailerUrl,
    certification,
    budget: dto.budget && dto.budget > 0 ? dto.budget : undefined,
    revenue: dto.revenue && dto.revenue > 0 ? dto.revenue : undefined,
    productionCompanies:
      dto.production_companies && dto.production_companies.length > 0
        ? dto.production_companies.slice(0, 4).map((c) => c.name)
        : undefined,
    videos: videoList.length > 0 ? videoList : undefined,
    gallery:
      galleryBackdrops.length > 0 || galleryPosters.length > 0
        ? { backdrops: galleryBackdrops, posters: galleryPosters }
        : undefined,
    recommendations: (dto.recommendations?.results || []).slice(0, 6).map((m) => normalizeTMDBMovie(m)),
    communityRating,
    communityVotesCount: dto.vote_count ?? 0,
    tmdbVoteAverage: dto.vote_average,
    tmdbVoteCount: dto.vote_count,
    isTrending: false,
    isPopular: dto.vote_count > 1000,
    isUpcoming,
    isTopRated: communityRating >= 4.4,
    provider: "tmdb",
    providerId: dto.id,
    imdbId: dto.imdb_id || dto.external_ids?.imdb_id || undefined,
  };
}

export function normalizeTMDBTV(
  dto: TMDBTVShowDTO,
  options?: {
    credits?: TMDBTVShowDTO["credits"];
    videos?: TMDBTVShowDTO["videos"];
    similar?: TMDBTVShowDTO["similar"];
    seasons?: TVSeason[];
  }
): MediaItem {
  const credits = options?.credits || dto.credits;
  const videos = options?.videos || dto.videos;

  const firstAirDate = dto.first_air_date || "";
  const releaseYear = parseInt(firstAirDate.split("-")[0], 10) || 0;

  // Extract genre names
  const genres: string[] = [];
  if (dto.genres && dto.genres.length > 0) {
    genres.push(...dto.genres.map((g) => g.name));
  } else if (dto.genre_ids && dto.genre_ids.length > 0) {
    genres.push(...dto.genre_ids.map((id) => TMDB_GENRES_MAP[id] || "Television"));
  }
  if (genres.length === 0) genres.push("Television");

  // Creator / Director
  const creator = dto.created_by?.[0]?.name || credits?.crew?.find((c) => c.job === "Director")?.name;

  // Networks
  const network = dto.networks?.[0]?.name;

  // Cast (up to 24 for View All Cast)
  const cast: CastMember[] = (credits?.cast || []).slice(0, 24).map((c) => ({
    id: c.id,
    name: c.name,
    character: c.character || "Regular Cast",
    avatarUrl: c.profile_path ? tmdbImage(c.profile_path, "w185") : undefined,
  }));

  // Crew (include created_by creators + key crew)
  const creatorCrew: CrewMember[] = (dto.created_by || []).map((c) => ({
    id: c.id,
    name: c.name,
    role: "Creator",
  }));
  const otherCrew: CrewMember[] = (credits?.crew || [])
    .filter((c) =>
      ["Creator", "Executive Producer", "Director", "Writer", "Screenplay", "Cinematography"].includes(c.job)
    )
    .slice(0, 12)
    .map((c) => ({
      id: c.id,
      name: c.name,
      role: c.job,
      avatarUrl: c.profile_path ? tmdbImage(c.profile_path, "w185") : undefined,
    }));
  const crew: CrewMember[] = [...creatorCrew, ...otherCrew].slice(0, 14);

  const trailerUrl = extractYouTubeTrailer(videos);
  const videoList = (videos?.results || [])
    .filter((v) => v.site === "YouTube" && ["Trailer", "Teaser", "Clip", "Featurette"].includes(v.type))
    .slice(0, 6)
    .map((v) => ({
      key: v.key,
      name: v.name,
      type: v.type,
      site: v.site,
      official: v.official,
    }));

  const crResults = dto.content_ratings?.results || [];
  const certification =
    crResults.find((r) => r.iso_3166_1 === "US")?.rating ||
    crResults.find((r) => r.iso_3166_1 === "IN")?.rating ||
    crResults[0]?.rating ||
    undefined;

  const galleryBackdrops = (dto.images?.backdrops || [])
    .slice(0, 8)
    .map((b) => tmdbImage(b.file_path, "w780"))
    .filter(Boolean);
  const galleryPosters = (dto.images?.posters || [])
    .slice(0, 6)
    .map((p) => tmdbImage(p.file_path, "w500"))
    .filter(Boolean);

  const tvLogos = dto.images?.logos || [];
  const preferredTvLogo =
    tvLogos.find((l) => l.iso_639_1 === "en") ||
    tvLogos.find((l) => l.iso_639_1 === dto.original_language) ||
    tvLogos.find((l) => !l.iso_639_1);
  const titleLogoUrl = preferredTvLogo?.file_path
    ? `https://image.tmdb.org/t/p/w500${preferredTvLogo.file_path}`
    : undefined;

  const communityRating = dto.vote_average ? Number(((dto.vote_average / 2).toFixed(1))) : 0;

  // Normalized seasons
  let normalizedSeasons: TVSeason[] | undefined = options?.seasons;
  if (!normalizedSeasons && dto.seasons) {
    normalizedSeasons = dto.seasons
      .filter((s) => s.season_number > 0)
      .map((s) => ({
        seasonNumber: s.season_number,
        title: s.name,
        overview: s.overview || `Season ${s.season_number} of ${dto.name}`,
        episodeCount: s.episode_count,
        posterUrl: tmdbImage(s.poster_path, "w500"),
        airDate: s.air_date || undefined,
        episodes: [],
      }));
  }

  return {
    id: `tmdb-tv-${dto.id}`,
    tmdbId: dto.id,
    slug: createSlug(dto.name, dto.id),
    type: "tv",
    title: dto.name,
    originalTitle: dto.original_name,
    tagline: dto.tagline || undefined,
    synopsis: dto.overview || "No official synopsis has been cataloged for this episodic series.",
    releaseYear,
    releaseDate: firstAirDate,
    releaseStatus: dto.status === "Returning Series" ? "airing" : "released",
    seasonsCount: dto.number_of_seasons ?? normalizedSeasons?.length ?? 0,
    episodesCount: dto.number_of_episodes ?? 0,
    seasons: normalizedSeasons,
    genres,
    subgenres: genres.slice(1),
    storytellingPreferences: [],
    themes: [],
    language: dto.original_language?.toUpperCase() || "",
    country: dto.origin_country?.[0] || "Global",
    network,
    director: creator,
    cast,
    crew,
    posterUrl: tmdbImage(dto.poster_path, "w500"),
    backdropUrl: tmdbImage(dto.backdrop_path, "w1280"),
    titleLogoUrl,
    trailerUrl,
    certification,
    productionCompanies:
      dto.production_companies && dto.production_companies.length > 0
        ? dto.production_companies.slice(0, 4).map((c) => c.name)
        : undefined,
    videos: videoList.length > 0 ? videoList : undefined,
    gallery:
      galleryBackdrops.length > 0 || galleryPosters.length > 0
        ? { backdrops: galleryBackdrops, posters: galleryPosters }
        : undefined,
    recommendations: (dto.recommendations?.results || []).slice(0, 6).map((t) => normalizeTMDBTV(t)),
    communityRating,
    communityVotesCount: dto.vote_count ?? 0,
    tmdbVoteAverage: dto.vote_average,
    tmdbVoteCount: dto.vote_count,
    isTrending: false,
    isPopular: dto.vote_count > 800,
    isAiring: dto.status === "Returning Series",
    isTopRated: communityRating >= 4.4,
    provider: "tmdb",
    providerId: dto.id,
    firstAirDate,
    lastAirDate: dto.last_air_date,
    imdbId: dto.external_ids?.imdb_id || undefined,
    tvdbId: dto.external_ids?.tvdb_id || undefined,
  };
}

// --- ID Parser Helper & Title Validation ---

export function slugMatchesTitle(slug: string, title?: string, originalTitle?: string): boolean {
  if (!title && !originalTitle) return false;
  const tokenize = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 1);

  const cleanSlug = slug
    .replace(/^letterboxd-/, "")
    .replace(/^\d+-/, "")
    .replace(/^tmdb-(movie-|tv-)?\d+-?/, "")
    .replace(/-\d{4}$/, "");
  const slugWords = tokenize(cleanSlug);
  if (slugWords.length === 0) return true;

  const titleWords = new Set([...tokenize(title || ""), ...tokenize(originalTitle || "")]);
  const matchCount = slugWords.filter((w) => titleWords.has(w)).length;
  return matchCount > 0;
}

export function buildMediaSlug(id: number | string, title: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return clean ? `${id}-${clean}` : String(id);
}

export function parseIdFromSlug(slug: string): number | null {
  if (/^\d+$/.test(slug)) {
    return parseInt(slug, 10);
  }
  const leadingMatch = slug.match(/^(\d+)-/);
  if (leadingMatch) {
    return parseInt(leadingMatch[1], 10);
  }
  if (slug.startsWith("tmdb-")) {
    const raw = slug.replace(/^tmdb-(movie-|tv-)?/, "");
    const parsed = parseInt(raw, 10);
    if (!isNaN(parsed)) return parsed;
  }
  // Trailing digits like "-2049" in "blade-runner-2049" or "-1984" in "wonder-woman-1984"
  // are almost always release years or title components, NOT TMDB IDs.
  // Real TMDB IDs in cinnoir URLs are either leading ("1423191-resident-evil") or pure numeric ("335984").
  return null;
}

// --- High-Level Media Data Service ---

export const MediaDataService = {
  hasLiveTMDBKey(): boolean {
    return !!(process.env.TMDB_READ_ACCESS_TOKEN || process.env.TMDB_API_KEY);
  },

  /**
   * Real Trending Movies (/trending/movie/week)
   */
  async getTrendingMovies(limit: number = 10): Promise<MediaItem[]> {
    const data = await fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/trending/movie/week");
    if (!data?.results || data.results.length === 0) {
      return [];
    }
    return data.results.slice(0, limit).map((m) => {
      const item = normalizeTMDBMovie(m);
      item.isTrending = true;
      return item;
    });
  },

  /**
   * Real Trending TV Shows (/trending/tv/week)
   */
  async getTrendingTV(limit: number = 10): Promise<MediaItem[]> {
    const data = await fetchFromTMDB<{ results: TMDBTVShowDTO[] }>("/trending/tv/week");
    if (!data?.results || data.results.length === 0) {
      return [];
    }
    return data.results.slice(0, limit).map((t) => {
      const item = normalizeTMDBTV(t);
      item.isTrending = true;
      return item;
    });
  },

  /**
   * Real Upcoming Theatrical Releases (Strictly pending release, date >= today)
   */
  async getUpcomingTheatrical(limit: number = 6): Promise<MediaItem[]> {
    const today = new Date().toISOString().split("T")[0];
    let data = await fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/discover/movie", {
      "primary_release_date.gte": today,
      sort_by: "popularity.desc",
      page: 1,
    });
    if (!data?.results || data.results.length === 0) {
      data = await fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/movie/upcoming", { page: 1 });
    }
    if (!data?.results || data.results.length === 0) {
      return [];
    }
    return data.results
      .filter((m) => Boolean(m.release_date && m.release_date >= today && m.poster_path))
      .slice(0, limit)
      .map((m) => {
        const item = normalizeTMDBMovie(m);
        item.isUpcoming = true;
        item.releaseStatus = "upcoming";
        return item;
      });
  },

  /**
   * Real Popular Movies (/movie/popular)
   */
  async getPopularMovies(limit: number = 10): Promise<MediaItem[]> {
    const data = await fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/movie/popular", { page: 1 });
    if (!data?.results || data.results.length === 0) {
      return [];
    }
    return data.results.slice(0, limit).map((m) => {
      const item = normalizeTMDBMovie(m);
      item.isPopular = true;
      return item;
    });
  },

  /**
   * Real Top Rated Movies (/movie/top_rated)
   */
  async getTopRatedMovies(limit: number = 10): Promise<MediaItem[]> {
    const data = await fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/movie/top_rated", { page: 1 });
    if (!data?.results || data.results.length === 0) {
      return [];
    }
    return data.results.slice(0, limit).map((m) => {
      const item = normalizeTMDBMovie(m);
      item.isTopRated = true;
      return item;
    });
  },

  /**
   * Real Popular TV Shows (/tv/popular)
   */
  async getPopularTV(limit: number = 10): Promise<MediaItem[]> {
    const data = await fetchFromTMDB<{ results: TMDBTVShowDTO[] }>("/tv/popular", { page: 1 });
    if (!data?.results || data.results.length === 0) {
      return [];
    }
    return data.results.slice(0, limit).map((t) => {
      const item = normalizeTMDBTV(t);
      item.isPopular = true;
      return item;
    });
  },

  /**
   * Real Top Rated TV Shows (/tv/top_rated)
   */
  async getTopRatedTV(limit: number = 10): Promise<MediaItem[]> {
    const data = await fetchFromTMDB<{ results: TMDBTVShowDTO[] }>("/tv/top_rated", { page: 1 });
    if (!data?.results || data.results.length === 0) {
      return [];
    }
    return data.results.slice(0, limit).map((t) => {
      const item = normalizeTMDBTV(t);
      item.isTopRated = true;
      return item;
    });
  },

  /**
   * Real Airing TV Episodes Schedule (/tv/on_the_air)
   * Retrieves genuine TV series with next air dates, episode titles, still images & networks.
   */
  async getUpcomingTVEpisodes(): Promise<
    Array<{
      id: string;
      showTitle: string;
      showId: string;
      showPoster: string;
      seasonNumber: number;
      episodeNumber: number;
      episodeTitle: string;
      airDate: string;
      synopsis: string;
      network: string;
      stillUrl: string;
    }>
  > {
    try {
      const airing = await fetchFromTMDB<{ results: TMDBTVShowDTO[] }>("/tv/on_the_air", { page: 1 });
      if (airing?.results && airing.results.length > 0) {
        // Fetch detailed record for top airing shows to obtain genuine episode metadata
        const topShows = airing.results.slice(0, 5);
        const detailedShows = await Promise.all(
          topShows.map((s) =>
            fetchFromTMDB<TMDBTVShowDTO>(`/tv/${s.id}`, {}, 3600)
          )
        );

        const lineup = detailedShows
          .filter((s): s is TMDBTVShowDTO => !!s && (!!s.next_episode_to_air || !!s.last_episode_to_air))
          .map((s) => {
            const ep = s.next_episode_to_air || s.last_episode_to_air!;
            return {
              id: `tmdb-ep-${ep.id}`,
              showTitle: s.name,
              showId: `tmdb-tv-${s.id}`,
              showPoster: tmdbImage(s.poster_path, "w500"),
              seasonNumber: ep.season_number,
              episodeNumber: ep.episode_number,
              episodeTitle: ep.name || `Episode ${ep.episode_number}`,
              airDate: ep.air_date,
              synopsis: ep.overview || "No synopsis available.",
              network: s.networks?.[0]?.name || "Broadcast",
              stillUrl: tmdbImage(ep.still_path || s.backdrop_path, "w780"),
            };
          });

        if (lineup.length > 0) {
          return lineup.slice(0, 3);
        }
      }
    } catch (e) {
      console.warn("Failed to retrieve TMDB live episode lineup:", e);
    }

    // Do not invent episode schedules or substitute unrelated artwork.
    return [];
  },

  /**
   * Real Movie Details & Related Movies
   * Fetches full movie record, credits, official trailers, and similar movies.
   * Includes title validation, memory caching, and slug-to-TMDB canonical matching.
   */
  async getMovieDetails(slugOrId: string): Promise<{ movie: MediaItem; related: MediaItem[] } | null> {
    // 0. Instant Memory Cache
    const cached = movieDetailsCache.get(slugOrId);
    if (cached) return cached;

    // 1. Check legacy ID map, cache, or parse numeric ID
    let tmdbId: number | null = extractTmdbIdFromMediaId(slugOrId);
    if (!tmdbId) {
      if (slugToTmdbIdCache.has(slugOrId)) {
        tmdbId = slugToTmdbIdCache.get(slugOrId)!;
      } else {
        tmdbId = parseIdFromSlug(slugOrId);
      }
    }

    // 2. If slug is a plain text title, Letterboxd slug, or title-year without ID, resolve via TMDB Search
    if (!tmdbId) {
      const cleanSlug = slugOrId
        .replace(/^letterboxd-/, "")
        .replace(/^tmdb-(movie-|tv-)?/, "")
        .replace(/^\d+-/, "");
      const yearMatch = cleanSlug.match(/-(\d{4})$/);
      const parsedYear = yearMatch ? parseInt(yearMatch[1], 10) : undefined;
      const cleanTitle = cleanSlug.replace(/-(\d{4})$/, "").replace(/-/g, " ").trim();

      const searchParams: Record<string, string> = { query: cleanTitle };
      if (parsedYear) {
        searchParams.primary_release_year = String(parsedYear);
      }

      let searchRes = await fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/search/movie", searchParams);
      if ((!searchRes?.results || searchRes.results.length === 0) && parsedYear) {
        searchRes = await fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/search/movie", { query: cleanTitle });
      }

      if (searchRes?.results && searchRes.results.length > 0) {
        const matched =
          (parsedYear
            ? searchRes.results.find((r) => {
                const rYear = r.release_date ? parseInt(r.release_date.slice(0, 4), 10) : null;
                return rYear && Math.abs(rYear - parsedYear) <= 1 && slugMatchesTitle(cleanTitle, r.title, r.original_title);
              })
            : null) ||
          searchRes.results.find((r) =>
            slugMatchesTitle(cleanTitle, r.title, r.original_title)
          ) ||
          searchRes.results[0];
        tmdbId = matched.id;
        slugToTmdbIdCache.set(slugOrId, tmdbId);
      }
    }

    if (tmdbId) {
      slugToTmdbIdCache.set(slugOrId, tmdbId);
      const data = await fetchFromTMDB<TMDBMovieDTO>(
        `/movie/${tmdbId}`,
        { append_to_response: "credits,videos,similar,recommendations,images,release_dates,external_ids" },
        3600
      );

      if (data) {
        // Validation: If candidate ID resulted in a completely mismatched title, search TMDB for the real title
        const isPureNumeric = /^\d+$/.test(slugOrId) || slugOrId.startsWith("tmdb-");
        if (!isPureNumeric && !slugMatchesTitle(slugOrId, data.title, data.original_title)) {
          const searchRes = await fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/search/movie", {
            query: slugOrId.replace(/^\d+-/, "").replace(/-/g, " "),
          });
          if (searchRes?.results && searchRes.results.length > 0) {
            const matched = searchRes.results.find((r) =>
              slugMatchesTitle(slugOrId, r.title, r.original_title)
            ) || searchRes.results[0];
            if (matched.id !== tmdbId) {
              return this.getMovieDetails(String(matched.id));
            }
          }
        }

        const movie = normalizeTMDBMovie(data);
        if (data.belongs_to_collection?.id) {
          try {
            const col = await fetchFromTMDB<{
              id: number;
              name: string;
              poster_path?: string | null;
              backdrop_path?: string | null;
              parts?: TMDBMovieDTO[];
            }>(`/collection/${data.belongs_to_collection.id}`, {}, 3600);
            if (col?.parts && col.parts.length > 1) {
              const sortedParts = [...col.parts].sort((a, b) =>
                (a.release_date || "9999").localeCompare(b.release_date || "9999")
              );
              movie.collection = {
                id: col.id,
                name: col.name,
                posterUrl: col.poster_path ? tmdbImage(col.poster_path, "w500") : undefined,
                backdropUrl: col.backdrop_path ? tmdbImage(col.backdrop_path, "w1280") : undefined,
                parts: sortedParts.map((p) => ({
                  id: `tmdb-movie-${p.id}`,
                  tmdbId: p.id,
                  slug: createSlug(p.title, p.id),
                  title: p.title,
                  releaseYear: p.release_date ? parseInt(p.release_date.slice(0, 4), 10) || 0 : 0,
                  releaseDate: p.release_date || "",
                  posterUrl: tmdbImage(p.poster_path, "w500"),
                })),
              };
            }
          } catch {
            // Optional franchise collection metadata
          }
        }
        const related = (data.similar?.results || []).slice(0, 6).map((m) => normalizeTMDBMovie(m));
        const result = { movie, related };

        // Cache under multiple keys for instant lookup
        movieDetailsCache.set(slugOrId, result);
        if (movie.id) movieDetailsCache.set(movie.id, result);
        if (movie.slug) movieDetailsCache.set(movie.slug, result);
        if (movie.tmdbId) movieDetailsCache.set(String(movie.tmdbId), result);

        return result;
      }
    }

    return null;
  },

  /**
   * Real TV Show Details & Related Shows
   * Fetches full TV record, cast/crew, official trailers, seasons list, and season 1 episodes.
   * Includes title validation, memory caching, and progressive season loading.
   */
  async getTVDetails(
    slugOrId: string,
    fetchAllSeasons: boolean = false
  ): Promise<{ show: MediaItem; related: MediaItem[] } | null> {
    // 0. Instant Memory Cache
    const cacheKey = `${slugOrId}::full=${fetchAllSeasons}`;
    const cached = tvDetailsCache.get(cacheKey) || tvDetailsCache.get(slugOrId);
    if (cached) return cached;

    // 1. Check legacy ID map, cache, or parse numeric ID
    let tmdbId: number | null = extractTmdbIdFromMediaId(slugOrId);
    if (!tmdbId) {
      if (slugToTmdbIdCache.has(slugOrId)) {
        tmdbId = slugToTmdbIdCache.get(slugOrId)!;
      } else {
        tmdbId = parseIdFromSlug(slugOrId);
      }
    }

    if (!tmdbId) {
      const cleanSlug = slugOrId
        .replace(/^letterboxd-/, "")
        .replace(/^tmdb-(movie-|tv-)?/, "")
        .replace(/^\d+-/, "");
      const yearMatch = cleanSlug.match(/-(\d{4})$/);
      const parsedYear = yearMatch ? parseInt(yearMatch[1], 10) : undefined;
      const cleanTitle = cleanSlug.replace(/-(\d{4})$/, "").replace(/-/g, " ").trim();

      const searchParams: Record<string, string> = { query: cleanTitle };
      if (parsedYear) {
        searchParams.first_air_date_year = String(parsedYear);
      }

      let searchRes = await fetchFromTMDB<{ results: TMDBTVShowDTO[] }>("/search/tv", searchParams);
      if ((!searchRes?.results || searchRes.results.length === 0) && parsedYear) {
        searchRes = await fetchFromTMDB<{ results: TMDBTVShowDTO[] }>("/search/tv", { query: cleanTitle });
      }

      if (searchRes?.results && searchRes.results.length > 0) {
        const matched =
          (parsedYear
            ? searchRes.results.find((r) => {
                const rYear = r.first_air_date ? parseInt(r.first_air_date.slice(0, 4), 10) : null;
                return rYear && Math.abs(rYear - parsedYear) <= 1 && slugMatchesTitle(cleanTitle, r.name, r.original_name);
              })
            : null) ||
          searchRes.results.find((r) =>
            slugMatchesTitle(cleanTitle, r.name, r.original_name)
          ) ||
          searchRes.results[0];
        tmdbId = matched.id;
        slugToTmdbIdCache.set(slugOrId, tmdbId);
      }
    }

    if (tmdbId) {
      slugToTmdbIdCache.set(slugOrId, tmdbId);
      const data = await fetchFromTMDB<TMDBTVShowDTO>(
        `/tv/${tmdbId}`,
        { append_to_response: "credits,videos,similar,recommendations,images,content_ratings,external_ids" },
        3600
      );

      if (data) {
        // Validation: If candidate ID resulted in a completely mismatched title, search TMDB for the real title
        const isPureNumeric = /^\d+$/.test(slugOrId) || slugOrId.startsWith("tmdb-");
        if (!isPureNumeric && !slugMatchesTitle(slugOrId, data.name, data.original_name)) {
          const searchRes = await fetchFromTMDB<{ results: TMDBTVShowDTO[] }>("/search/tv", {
            query: slugOrId.replace(/^\d+-/, "").replace(/-/g, " "),
          });
          if (searchRes?.results && searchRes.results.length > 0) {
            const matched = searchRes.results.find((r) =>
              slugMatchesTitle(slugOrId, r.name, r.original_name)
            ) || searchRes.results[0];
            if (matched.id !== tmdbId) {
              return this.getTVDetails(String(matched.id), fetchAllSeasons);
            }
          }
        }

        // Optimized Season Loading:
        // By default, fetch Season 1 immediately for ultra-fast SSR.
        // If fetchAllSeasons is requested (e.g. for complete tracker workflow), fetch up to 8.
        let detailedSeasons: TVSeason[] = [];
        if (data.seasons && data.seasons.length > 0) {
          const regularSeasons = data.seasons.filter((s) => s.season_number > 0);
          const seasonsToFetch = fetchAllSeasons ? regularSeasons.slice(0, 8) : regularSeasons.slice(0, 1);

          const seasonDetailsList = await Promise.all(
            seasonsToFetch.map((s) =>
              fetchFromTMDB<TMDBSeasonDTO>(`/tv/${tmdbId}/season/${s.season_number}`, {}, 3600)
            )
          );

          detailedSeasons = regularSeasons.map((s, idx) => {
            const seasonDetails = idx < seasonDetailsList.length ? seasonDetailsList[idx] : null;
            let episodes: TVEpisode[] = [];

            if (seasonDetails?.episodes && seasonDetails.episodes.length > 0) {
              episodes = seasonDetails.episodes.map((ep) => ({
                id: `tmdb-ep-${data.id}-s${ep.season_number}-e${ep.episode_number}`,
                episodeNumber: ep.episode_number,
                seasonNumber: ep.season_number,
                title: ep.name || `Episode ${ep.episode_number}`,
                synopsis: ep.overview || "No synopsis available.",
                runtimeMinutes: ep.runtime ?? 0,
                stillUrl: tmdbImage(ep.still_path || data.backdrop_path, "w780"),
                airDate: ep.air_date || "",
                rating: ep.vote_average ? Number(((ep.vote_average / 2).toFixed(1))) : 0,
              }));
            } else {
              const count = Math.max(0, s.episode_count ?? 0);
              episodes = Array.from({ length: count }, (_, i) => ({
                id: `tmdb-ep-${data.id}-s${s.season_number}-e${i + 1}`,
                episodeNumber: i + 1,
                seasonNumber: s.season_number,
                title: `Episode ${i + 1}`,
                synopsis: `Episode ${i + 1} of Season ${s.season_number}.`,
                runtimeMinutes: 0,
                stillUrl: tmdbImage(s.poster_path || data.backdrop_path, "w780"),
                airDate: "",
                rating: 0,
              }));
            }

            return {
              seasonNumber: s.season_number,
              title: s.name,
              overview: s.overview || `Season ${s.season_number} of ${data.name}`,
              episodeCount: s.episode_count || episodes.length,
              posterUrl: tmdbImage(s.poster_path, "w500"),
              airDate: s.air_date || undefined,
              episodes,
            };
          });
        }

        const show = normalizeTMDBTV(data, { seasons: detailedSeasons });
        const related = (data.similar?.results || []).slice(0, 6).map((t) => normalizeTMDBTV(t));
        const result = { show, related };

        // Cache under multiple keys for instant lookup
        tvDetailsCache.set(cacheKey, result);
        tvDetailsCache.set(slugOrId, result);
        if (show.id) tvDetailsCache.set(show.id, result);
        if (show.slug) tvDetailsCache.set(show.slug, result);
        if (show.tmdbId) tvDetailsCache.set(String(show.tmdbId), result);

        return result;
      }
    }

    return null;
  },

  /**
   * Real Season Episode Details with In-Memory Caching
   */
  async getTVSeason(tvId: number, seasonNumber: number): Promise<TVSeason | null> {
    const cacheKey = `${tvId}-s${seasonNumber}`;
    const cached = seasonEpisodesCache.get(cacheKey);
    if (cached) return cached;

    const data = await fetchFromTMDB<TMDBSeasonDTO>(`/tv/${tvId}/season/${seasonNumber}`);
    if (!data) return null;

    const result: TVSeason = {
      seasonNumber: data.season_number,
      title: data.name,
      overview: data.overview || `Season ${data.season_number}`,
      episodeCount: data.episodes?.length || 0,
      posterUrl: tmdbImage(data.poster_path, "w500"),
      episodes: (data.episodes || []).map((ep) => ({
        id: `tmdb-ep-${ep.id}`,
        episodeNumber: ep.episode_number,
        seasonNumber: ep.season_number,
        title: ep.name || `Episode ${ep.episode_number}`,
        synopsis: ep.overview || "No synopsis available.",
        runtimeMinutes: ep.runtime ?? 0,
        stillUrl: tmdbImage(ep.still_path, "w780"),
        airDate: ep.air_date || "",
        rating: ep.vote_average ? Number(((ep.vote_average / 2).toFixed(1))) : 0,
      })),
    };
    seasonEpisodesCache.set(cacheKey, result);
    return result;
  },

  /**
   * Real Universal Multi-Search (/search/multi)
   */
  async search(query: string, filterType?: "all" | "movie" | "tv" | "person"): Promise<MediaItem[]> {
    if (!query.trim()) return [];

    const data = await fetchFromTMDB<{
      results: Array<
        TMDBMovieDTO &
          TMDBTVShowDTO & {
            media_type?: "movie" | "tv" | "person";
            known_for?: Array<TMDBMovieDTO & TMDBTVShowDTO>;
          }
      >;
    }>("/search/multi", { query: query.trim() }, 600);

    if (data?.results && data.results.length > 0) {
      const items: MediaItem[] = [];

      for (const item of data.results) {
        if (filterType === "movie" && item.media_type !== "movie") continue;
        if (filterType === "tv" && item.media_type !== "tv") continue;

        if (item.media_type === "movie" || (!item.media_type && item.title)) {
          items.push(normalizeTMDBMovie(item));
        } else if (item.media_type === "tv" || (!item.media_type && item.name)) {
          items.push(normalizeTMDBTV(item));
        } else if (item.media_type === "person" && item.known_for && item.known_for.length > 0) {
          // If searching for an actor/director, surface their top known titles
          for (const k of item.known_for.slice(0, 2)) {
            if (k.title) items.push(normalizeTMDBMovie(k));
            else if (k.name) items.push(normalizeTMDBTV(k));
          }
        }
      }

      if (items.length > 0) {
        return items.slice(0, 15);
      }
    }

    return [];
  },

  /**
   * Resolves a media title and release year against TMDB without fabricating IDs.
   * Accurately extracts poster_path, backdrop_path, genres, and TMDB ID.
   */
  async resolveMediaByTitleAndYear(
    title: string,
    year?: number,
    mediaType: "movie" | "tv" = "movie"
  ): Promise<{
    tmdbId: number;
    posterPath: string | null;
    backdropPath: string | null;
    genres: string[];
    overview: string;
    releaseYear?: number;
    title: string;
  } | null> {
    if (!title || !title.trim()) return null;
    const cleanTitle = title.trim();
    const cacheKey = `${mediaType}::${cleanTitle.toLowerCase()}::${year || "noyear"}`;

    if (resolvedMediaCache.has(cacheKey)) {
      return resolvedMediaCache.get(cacheKey)!;
    }

    if (mediaType === "tv") {
      let searchRes = year
        ? await fetchFromTMDB<{ results: TMDBTVShowDTO[] }>("/search/tv", {
            query: cleanTitle,
            first_air_date_year: String(year),
          })
        : null;

      if (!searchRes?.results || searchRes.results.length === 0) {
        searchRes = await fetchFromTMDB<{ results: TMDBTVShowDTO[] }>("/search/tv", {
          query: cleanTitle,
        });
      }

      if (searchRes?.results && searchRes.results.length > 0) {
        const match =
          (year
            ? searchRes.results.find((r) => {
                const rYear = r.first_air_date ? parseInt(r.first_air_date.slice(0, 4), 10) : null;
                return rYear && Math.abs(rYear - year) <= 1 && slugMatchesTitle(cleanTitle, r.name, r.original_name);
              })
            : null) ||
          searchRes.results.find((r) => slugMatchesTitle(cleanTitle, r.name, r.original_name)) ||
          searchRes.results[0];

        const genreNames = (match.genre_ids || [])
          .map((id) => TMDB_GENRES_MAP[id])
          .filter(Boolean) as string[];

        const resolved = {
          tmdbId: match.id,
          posterPath: match.poster_path || null,
          backdropPath: match.backdrop_path || null,
          genres: genreNames,
          overview: match.overview || "",
          releaseYear: match.first_air_date ? parseInt(match.first_air_date.slice(0, 4), 10) : year,
          title: match.name || cleanTitle,
        };
        resolvedMediaCache.set(cacheKey, resolved);
        return resolved;
      }
      resolvedMediaCache.set(cacheKey, null);
      return null;
    }

    // Movie search
    let searchRes = year
      ? await fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/search/movie", {
          query: cleanTitle,
          primary_release_year: String(year),
        })
      : null;

    if (!searchRes?.results || searchRes.results.length === 0) {
      searchRes = await fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/search/movie", {
        query: cleanTitle,
      });
    }

    if (searchRes?.results && searchRes.results.length > 0) {
      const match =
        (year
          ? searchRes.results.find((r) => {
              const rYear = r.release_date ? parseInt(r.release_date.slice(0, 4), 10) : null;
              return rYear && Math.abs(rYear - year) <= 1 && slugMatchesTitle(cleanTitle, r.title, r.original_title);
            })
          : null) ||
        searchRes.results.find((r) => slugMatchesTitle(cleanTitle, r.title, r.original_title)) ||
        searchRes.results[0];

      const genreNames = (match.genre_ids || [])
        .map((id) => TMDB_GENRES_MAP[id])
        .filter(Boolean) as string[];

      const resolved = {
        tmdbId: match.id,
        posterPath: match.poster_path || null,
        backdropPath: match.backdrop_path || null,
        genres: genreNames,
        overview: match.overview || "",
        releaseYear: match.release_date ? parseInt(match.release_date.slice(0, 4), 10) : year,
        title: match.title || cleanTitle,
      };
      resolvedMediaCache.set(cacheKey, resolved);
      return resolved;
    }

    resolvedMediaCache.set(cacheKey, null);
    return null;
  },

  /**
   * Discover Cinema with Dynamic TMDB Filters
   */
  async discover(options: {
    type?: "movie" | "tv";
    genreId?: number;
    genreIds?: number[];
    sortBy?: string;
    language?: string;
    originCountry?: string;
    year?: number;
    yearMin?: number;
    yearMax?: number;
    minRating?: number;
    maxRating?: number;
    maxRuntime?: number;
    page?: number;
  }): Promise<{
    results: MediaItem[];
    page: number;
    totalPages: number;
    totalResults: number;
  }> {
    const isTV = options.type === "tv";
    const endpoint = isTV ? "/discover/tv" : "/discover/movie";

    const params: Record<string, string | number | boolean> = {
      page: options.page || 1,
      sort_by: options.sortBy || "popularity.desc",
    };

    if (options.genreIds && options.genreIds.length > 0) {
      params.with_genres = options.genreIds.join(",");
    } else if (options.genreId) {
      params.with_genres = options.genreId;
    }

    if (options.yearMin) {
      params[isTV ? "first_air_date.gte" : "primary_release_date.gte"] = `${options.yearMin}-01-01`;
    }
    if (options.yearMax) {
      params[isTV ? "first_air_date.lte" : "primary_release_date.lte"] = `${options.yearMax}-12-31`;
    }

    if (options.language && options.language !== "All Languages") {
      const langCodeMap: Record<string, string> = {
        English: "en",
        Hindi: "hi",
        Korean: "ko",
        German: "de",
        French: "fr",
        Japanese: "ja",
        Spanish: "es",
      };
      if (langCodeMap[options.language]) {
        params.with_original_language = langCodeMap[options.language];
      }
    }

    if (options.originCountry && options.originCountry !== "All Countries") {
      const countryCodeMap: Record<string, string> = {
        "United States": "US",
        India: "IN",
        "South Korea": "KR",
        Germany: "DE",
        France: "FR",
        Japan: "JP",
        "United Kingdom": "GB",
      };
      if (countryCodeMap[options.originCountry]) {
        params.with_origin_country = countryCodeMap[options.originCountry];
      }
    }

    if (options.year) {
      if (isTV) {
        params.first_air_date_year = options.year;
      } else {
        params.primary_release_year = options.year;
      }
    }

    if (options.minRating !== undefined && options.minRating > 0) {
      params["vote_average.gte"] = options.minRating * 2;
    }

    if (options.maxRating !== undefined && options.maxRating < 5) {
      params["vote_average.lte"] = options.maxRating * 2;
    }

    if (!isTV && options.maxRuntime !== undefined && options.maxRuntime < 360) {
      params["with_runtime.lte"] = options.maxRuntime;
    }

    if (isTV) {
      const data = await fetchFromTMDB<{
        page?: number;
        total_pages?: number;
        total_results?: number;
        results: TMDBTVShowDTO[];
      }>(endpoint, params);
      return {
        results: (data?.results || []).map((t) => normalizeTMDBTV(t)),
        page: data?.page || options.page || 1,
        totalPages: data?.total_pages || 0,
        totalResults: data?.total_results || 0,
      };
    } else {
      const data = await fetchFromTMDB<{
        page?: number;
        total_pages?: number;
        total_results?: number;
        results: TMDBMovieDTO[];
      }>(endpoint, params);
      return {
        results: (data?.results || []).map((m) => normalizeTMDBMovie(m)),
        page: data?.page || options.page || 1,
        totalPages: data?.total_pages || 0,
        totalResults: data?.total_results || 0,
      };
    }
  },

  /**
   * Category-specific discovery. Each preset maps to its dedicated TMDB endpoint.
   * When custom filters (genre, language, rating, runtime) are active, requests route through
   * /discover/movie and /discover/tv so that TMDB actually executes the filtering.
   */
  async getDiscoverCategory(
    category: string,
    type: "movie" | "tv" | "all" = "all",
    page: number = 1,
    options: {
      genreId?: number;
      sortBy?: string;
      language?: string;
      originCountry?: string;
      minRating?: number;
      maxRuntime?: number;
    } = {}
  ): Promise<{
    results: MediaItem[];
    page: number;
    totalPages: number;
    totalResults: number;
  }> {
    // Determine strict media type for dedicated presets
    let effectiveType: "movie" | "tv" | "all" = type;
    if (category === "popular_movies") effectiveType = "movie";
    if (category === "popular_tv") effectiveType = "tv";

    const hasCustomFilters = Boolean(
      options.genreId ||
      (options.language && options.language !== "All Languages") ||
      (options.originCountry && options.originCountry !== "All Countries") ||
      (options.minRating && options.minRating > 0) ||
      (options.maxRuntime && options.maxRuntime < 360) ||
      (options.sortBy && options.sortBy !== "popularity.desc" && category !== "trending")
    );

    const today = new Date().toISOString().split("T")[0];

    // Helper to build discovery parameters for /discover/movie or /discover/tv
    const buildDiscoverParams = (targetType: "movie" | "tv") => {
      const isTV = targetType === "tv";
      const params: Record<string, string | number | boolean> = { page };

      // Set base sorting based on category or options
      if (category === "hidden_gems") {
        params.sort_by = "vote_average.desc";
        params["vote_count.gte"] = isTV ? 100 : 150;
        params["vote_count.lte"] = isTV ? 1500 : 2500;
        params["vote_average.gte"] = isTV ? 7.8 : 7.4;
        params["vote_average.lte"] = isTV ? 9.2 : 8.8;
        if (!isTV) {
          // Exclude documentaries and concert films to focus on cinematic storytelling gems
          params.without_genres = "99,10402";
        }
      } else if (category === "upcoming") {
        if (isTV) {
          params.sort_by = options.sortBy || "popularity.desc";
          params["first_air_date.gte"] = today;
        } else {
          params.sort_by = options.sortBy || "popularity.desc";
          params["primary_release_date.gte"] = today;
        }
      } else if (category === "popular_movies") {
        params.sort_by = options.sortBy || "popularity.desc";
        params["vote_count.gte"] = 200;
      } else if (category === "popular_tv") {
        params.sort_by = options.sortBy || "popularity.desc";
        params["vote_count.gte"] = 100;
      } else {
        params.sort_by = options.sortBy || "popularity.desc";
      }

      // Safeguard: When sorting by rating, ALWAYS enforce a minimum vote count
      // so TMDB returns verified titles instead of obscure 1-vote entries
      if (typeof params.sort_by === "string" && params.sort_by.includes("vote_average") && !params["vote_count.gte"]) {
        params["vote_count.gte"] = isTV ? 80 : 150;
      }

      if (options.genreId) params.with_genres = options.genreId;

      if (options.language && options.language !== "All Languages") {
        const languageCodes: Record<string, string> = {
          English: "en",
          Hindi: "hi",
          Korean: "ko",
          German: "de",
          French: "fr",
          Japanese: "ja",
          Spanish: "es",
        };
        if (languageCodes[options.language]) {
          params.with_original_language = languageCodes[options.language];
        } else if (/^[a-z]{2}$/i.test(options.language)) {
          params.with_original_language = options.language.toLowerCase();
        }
      }

      if (options.originCountry && options.originCountry !== "All Countries") {
        const countryCodes: Record<string, string> = {
          "United States": "US",
          India: "IN",
          "South Korea": "KR",
          Germany: "DE",
          France: "FR",
          Japan: "JP",
          "United Kingdom": "GB",
        };
        if (countryCodes[options.originCountry]) {
          params.with_origin_country = countryCodes[options.originCountry];
        } else if (/^[a-z]{2}$/i.test(options.originCountry)) {
          params.with_origin_country = options.originCountry.toUpperCase();
        }
      }

      if (options.minRating && options.minRating > 0) {
        params["vote_average.gte"] =
          options.minRating <= 5 ? options.minRating * 2 : Math.min(options.minRating, 10);
      }

      if (!isTV && options.maxRuntime && options.maxRuntime < 360) {
        params["with_runtime.lte"] = options.maxRuntime;
      }

      return params;
    };

    // 1. Fetching single type: "movie"
    if (effectiveType === "movie") {
      let endpoint = "/discover/movie";
      let params = buildDiscoverParams("movie");

      if (!hasCustomFilters) {
        if (category === "trending") {
          endpoint = "/trending/movie/week";
          params = { page };
        } else if (category === "popular_movies") {
          endpoint = "/discover/movie";
          params = buildDiscoverParams("movie");
        } else if (category === "upcoming") {
          endpoint = "/discover/movie";
          params = buildDiscoverParams("movie");
        } else if (category === "hidden_gems") {
          endpoint = "/discover/movie";
          params = buildDiscoverParams("movie");
        } else {
          endpoint = "/discover/movie";
          params = { page, sort_by: "popularity.desc" };
        }
      }

      const data = await fetchFromTMDB<{
        page?: number;
        total_pages?: number;
        total_results?: number;
        results: TMDBMovieDTO[];
      }>(endpoint, params);

      let items = (data?.results || []).map((item) => normalizeTMDBMovie(item));

      // Post-filtering for quality, authenticity and strict date adherence
      if (category === "upcoming") {
        // Enforce release pending only (strictly >= today)
        items = items.filter((m) => Boolean(m.releaseDate && m.releaseDate >= today && m.posterUrl));
      } else if (category === "popular_movies") {
        // Enforce genuine, verified popular cinema with sufficient vote weight & valid synopsis
        items = items.filter((m) => (m.tmdbVoteCount || 0) >= 150 && m.posterUrl && m.synopsis.length > 20);
      } else if (category === "hidden_gems") {
        // Underrated cinema: high rating, moderate recognition, valid artwork and narrative synopsis
        items = items.filter(
          (m) =>
            (m.tmdbVoteCount || 0) >= 150 &&
            (m.tmdbVoteCount || 0) <= 2500 &&
            m.posterUrl &&
            m.synopsis.length > 30
        );
      } else if (category === "trending") {
        // Show limited top trending movies (top 16) with verified recognition
        const filtered = items.filter((m) => (m.tmdbVoteCount || 0) >= 15 && m.posterUrl).slice(0, 16);
        items = filtered.length > 0 ? filtered : items.filter((m) => m.posterUrl).slice(0, 16);
      }

      return {
        results: items,
        page: data?.page || page,
        totalPages: Math.min(data?.total_pages || 1, 500),
        totalResults: data?.total_results || 0,
      };
    }

    // 2. Fetching single type: "tv"
    if (effectiveType === "tv") {
      let endpoint = "/discover/tv";
      let params = buildDiscoverParams("tv");

      if (!hasCustomFilters) {
        if (category === "trending") {
          endpoint = "/trending/tv/week";
          params = { page };
        } else if (category === "popular_tv") {
          endpoint = "/discover/tv";
          params = buildDiscoverParams("tv");
        } else if (category === "upcoming") {
          endpoint = "/discover/tv";
          params = buildDiscoverParams("tv");
        } else if (category === "hidden_gems") {
          endpoint = "/discover/tv";
          params = buildDiscoverParams("tv");
        } else {
          endpoint = "/discover/tv";
          params = { page, sort_by: "popularity.desc" };
        }
      }

      const data = await fetchFromTMDB<{
        page?: number;
        total_pages?: number;
        total_results?: number;
        results: TMDBTVShowDTO[];
      }>(endpoint, params);

      let items = (data?.results || []).map((item) => normalizeTMDBTV(item));

      // Post-filtering for quality, authenticity and strict date adherence
      if (category === "upcoming") {
        // Enforce series pending premiere only (strictly >= today)
        items = items.filter((t) => Boolean(t.releaseDate && t.releaseDate >= today && t.posterUrl));
      } else if (category === "popular_tv") {
        // Enforce genuine, verified popular television with sufficient vote weight & valid synopsis
        items = items.filter((t) => (t.tmdbVoteCount || 0) >= 80 && t.posterUrl && t.synopsis.length > 20);
      } else if (category === "hidden_gems") {
        // Underrated television: high rating, moderate recognition, valid artwork and narrative synopsis
        items = items.filter(
          (t) =>
            (t.tmdbVoteCount || 0) >= 80 &&
            (t.tmdbVoteCount || 0) <= 1500 &&
            t.posterUrl &&
            t.synopsis.length > 20
        );
      } else if (category === "trending") {
        // Show limited top trending television series (top 16)
        const filtered = items.filter((t) => (t.tmdbVoteCount || 0) >= 10 && t.posterUrl).slice(0, 16);
        items = filtered.length > 0 ? filtered : items.filter((t) => t.posterUrl).slice(0, 16);
      }

      return {
        results: items,
        page: data?.page || page,
        totalPages: Math.min(data?.total_pages || 1, 500),
        totalResults: data?.total_results || 0,
      };
    }

    // 3. Dual format ("all"): Concurrently query both movies & TV, then interleave
    let movieEndpoint = "/discover/movie";
    let tvEndpoint = "/discover/tv";
    let movieParams = buildDiscoverParams("movie");
    let tvParams = buildDiscoverParams("tv");

    if (!hasCustomFilters) {
      if (category === "trending") {
        movieEndpoint = "/trending/movie/week";
        tvEndpoint = "/trending/tv/week";
        movieParams = { page };
        tvParams = { page };
      } else if (category === "upcoming") {
        movieEndpoint = "/discover/movie";
        tvEndpoint = "/discover/tv";
        movieParams = buildDiscoverParams("movie");
        tvParams = buildDiscoverParams("tv");
      }
    }

    const [movieData, tvData] = await Promise.all([
      fetchFromTMDB<{
        page?: number;
        total_pages?: number;
        total_results?: number;
        results: TMDBMovieDTO[];
      }>(movieEndpoint, movieParams),
      fetchFromTMDB<{
        page?: number;
        total_pages?: number;
        total_results?: number;
        results: TMDBTVShowDTO[];
      }>(tvEndpoint, tvParams),
    ]);

    let movies = (movieData?.results || []).map((item) => normalizeTMDBMovie(item));
    let tvs = (tvData?.results || []).map((item) => normalizeTMDBTV(item));

    if (category === "upcoming") {
      movies = movies.filter((m) => Boolean(m.releaseDate && m.releaseDate >= today && m.posterUrl));
      tvs = tvs.filter((t) => Boolean(t.releaseDate && t.releaseDate >= today && t.posterUrl));
    } else if (category === "hidden_gems") {
      movies = movies.filter((m) => (m.tmdbVoteCount || 0) >= 150 && (m.tmdbVoteCount || 0) <= 2500 && m.posterUrl);
      tvs = tvs.filter((t) => (t.tmdbVoteCount || 0) >= 80 && (t.tmdbVoteCount || 0) <= 1500 && t.posterUrl);
    } else if (category === "trending") {
      const filteredMovies = movies.filter((m) => (m.tmdbVoteCount || 0) >= 15 && m.posterUrl).slice(0, 8);
      movies = filteredMovies.length > 0 ? filteredMovies : movies.filter((m) => m.posterUrl).slice(0, 8);
      const filteredTvs = tvs.filter((t) => (t.tmdbVoteCount || 0) >= 10 && t.posterUrl).slice(0, 8);
      tvs = filteredTvs.length > 0 ? filteredTvs : tvs.filter((t) => t.posterUrl).slice(0, 8);
    }

    // Interleave movie and TV results 1-to-1
    const interleaved: MediaItem[] = [];
    const maxLen = Math.max(movies.length, tvs.length);
    for (let i = 0; i < maxLen; i++) {
      if (i < movies.length) interleaved.push(movies[i]);
      if (i < tvs.length) interleaved.push(tvs[i]);
    }

    const totalPages = Math.min(Math.max(movieData?.total_pages || 0, tvData?.total_pages || 0, 1), 500);
    const totalResults = (movieData?.total_results || 0) + (tvData?.total_results || 0);

    return {
      results: interleaved,
      page,
      totalPages,
      totalResults,
    };
  },

  /**
   * Real Mood Discovery Provider Engine
   * Maps human emotional/aesthetic moods to real TMDB discover parameters.
   */
  async getMoodTitles(
    moodKey: string,
    type: "all" | "movie" | "tv" = "all",
    page: number = 1,
    excludedIds: Set<string> = new Set(),
    viewingHistory?: WatchedExclusionEngine,
  ): Promise<{ results: MediaItem[]; totalResults: number; totalPages: number; page: number }> {
    const normalizedKey = moodKey.toLowerCase().replace(/\s+/g, "-");
    const MOOD_CONFIGS: Record<
      string,
      {
        movieGenres: number[];
        tvGenres: number[];
        sortBy: string;
        minVoteAverage?: number;
        minVoteCount?: number;
      }
    > = {
      "mind-bending": {
        movieGenres: [878, 9648],
        tvGenres: [10765, 9648],
        sortBy: "vote_average.desc",
        minVoteAverage: 7.0,
        minVoteCount: 250,
      },
      "dark-and-disturbing": {
        movieGenres: [27, 53, 80],
        tvGenres: [80, 9648],
        sortBy: "vote_average.desc",
        minVoteAverage: 6.8,
        minVoteCount: 200,
      },
      "dark": {
        movieGenres: [53, 80, 27],
        tvGenres: [80, 9648],
        sortBy: "vote_average.desc",
        minVoteAverage: 6.8,
        minVoteCount: 200,
      },
      suspenseful: {
        movieGenres: [53, 9648],
        tvGenres: [80, 9648],
        sortBy: "popularity.desc",
        minVoteAverage: 6.8,
        minVoteCount: 200,
      },
      "emotionally-intense": {
        movieGenres: [18, 10749],
        tvGenres: [18],
        sortBy: "vote_average.desc",
        minVoteAverage: 7.2,
        minVoteCount: 250,
      },
      "feel-good": {
        movieGenres: [35, 10751, 12],
        tvGenres: [35, 16],
        sortBy: "popularity.desc",
        minVoteAverage: 7.0,
        minVoteCount: 200,
      },
      romantic: {
        movieGenres: [10749, 18],
        tvGenres: [18],
        sortBy: "vote_average.desc",
        minVoteAverage: 7.0,
        minVoteCount: 200,
      },
      funny: {
        movieGenres: [35],
        tvGenres: [35],
        sortBy: "popularity.desc",
        minVoteAverage: 6.8,
        minVoteCount: 250,
      },
      mysterious: {
        movieGenres: [9648, 80],
        tvGenres: [9648, 80],
        sortBy: "vote_average.desc",
        minVoteAverage: 7.0,
        minVoteCount: 250,
      },
      "thought-provoking": {
        movieGenres: [18, 878, 99],
        tvGenres: [18, 99],
        sortBy: "vote_average.desc",
        minVoteAverage: 7.4,
        minVoteCount: 200,
      },
      "adrenaline-filled": {
        movieGenres: [28, 12, 53],
        tvGenres: [10759],
        sortBy: "popularity.desc",
        minVoteAverage: 6.8,
        minVoteCount: 300,
      },
      "comfort-watching": {
        movieGenres: [35, 16, 10751],
        tvGenres: [35, 16, 10751],
        sortBy: "popularity.desc",
        minVoteAverage: 7.0,
        minVoteCount: 200,
      },
      psychological: {
        movieGenres: [53, 9648, 18],
        tvGenres: [9648, 18],
        sortBy: "vote_average.desc",
        minVoteAverage: 7.2,
        minVoteCount: 250,
      },
    };

    const cfg = MOOD_CONFIGS[normalizedKey] || MOOD_CONFIGS["psychological"];

    // Deterministic daily rotation based on UTC date + moodKey (stable all day, fresh next day)
    const todayStr = new Date().toISOString().slice(0, 10);
    const seedStr = `${todayStr}:${normalizedKey}`;
    let hash = 0;
    for (let i = 0; i < seedStr.length; i++) {
      hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
    }
    const dailyPageOffset = hash % 2; // Safely rotates page 1 or 2
    const sortOptions = ["vote_average.desc", "popularity.desc", "vote_count.desc"];
    const effectiveSortBy = page === 1 ? sortOptions[hash % sortOptions.length] : cfg.sortBy;
    const tmdbPage = page + dailyPageOffset;

    const fetchMovie = type === "all" || type === "movie";
    const fetchTV = type === "all" || type === "tv";

    const movieParams: Record<string, string | number> = {
      page: tmdbPage,
      sort_by: effectiveSortBy,
      with_genres: cfg.movieGenres.join(","),
      "vote_count.gte": cfg.minVoteCount || 150,
    };
    if (cfg.minVoteAverage) movieParams["vote_average.gte"] = cfg.minVoteAverage;

    const tvParams: Record<string, string | number> = {
      page: tmdbPage,
      sort_by: effectiveSortBy,
      with_genres: cfg.tvGenres.join(","),
      "vote_count.gte": Math.max(50, Math.floor((cfg.minVoteCount || 150) / 2)),
    };
    if (cfg.minVoteAverage) tvParams["vote_average.gte"] = cfg.minVoteAverage;

    let [movieData, tvData] = await Promise.all([
      fetchMovie
        ? fetchFromTMDB<{ results: TMDBMovieDTO[]; total_results?: number; total_pages?: number }>(
            "/discover/movie",
            movieParams
          )
        : Promise.resolve(null),
      fetchTV
        ? fetchFromTMDB<{ results: TMDBTVShowDTO[]; total_results?: number; total_pages?: number }>(
            "/discover/tv",
            tvParams
          )
        : Promise.resolve(null),
    ]);

    // Safety fallback to page 1 if rotated page exceeds available TMDB pages for niche mood
    if (tmdbPage > 1 && (!movieData?.results?.length && !tvData?.results?.length)) {
      [movieData, tvData] = await Promise.all([
        fetchMovie
          ? fetchFromTMDB<{ results: TMDBMovieDTO[]; total_results?: number; total_pages?: number }>(
              "/discover/movie",
              { ...movieParams, page: 1 }
            )
          : Promise.resolve(null),
        fetchTV
          ? fetchFromTMDB<{ results: TMDBTVShowDTO[]; total_results?: number; total_pages?: number }>(
              "/discover/tv",
              { ...tvParams, page: 1 }
            )
          : Promise.resolve(null),
      ]);
    }

    const excluded = new Set([...excludedIds].map((id) => mediaMatchKey(id)));
    const isExcluded = (item: MediaItem) =>
      excluded.has(mediaMatchKey(item.id, item.type, item.tmdbId)) || viewingHistory?.isWatched(item);
    const items: MediaItem[] = [];
    const rawMovies = (movieData?.results || [])
      .map((m) => normalizeTMDBMovie(m))
      .filter((m) => Boolean(m.posterUrl && !isExcluded(m)));

    const rawTVs = (tvData?.results || [])
      .map((t) => normalizeTMDBTV(t))
      .filter((t) => Boolean(t.posterUrl && !isExcluded(t)));

    if (type === "movie") {
      items.push(...rawMovies);
    } else if (type === "tv") {
      items.push(...rawTVs);
    } else {
      const maxLen = Math.max(rawMovies.length, rawTVs.length);
      for (let i = 0; i < maxLen; i++) {
        if (i < rawMovies.length) items.push(rawMovies[i]);
        if (i < rawTVs.length) items.push(rawTVs[i]);
      }
    }

    const totalResults = (movieData?.total_results || 0) + (tvData?.total_results || 0);
    const totalPages = Math.min(Math.max(movieData?.total_pages || 1, tvData?.total_pages || 1), 500);

    return {
      results: items,
      totalResults,
      totalPages,
      page,
    };
  },

  /**
   * Real This or That Head-to-Head Arena Generator
   * Pairs real acclaimed titles from TMDB into thematic matchups.
   */
  async getThisOrThatMatchups(
    type: "all" | "movie" | "tv" = "all",
    page: number = 1,
    rawCategory: string = "All"
  ): Promise<ThisOrThatMatchup[]> {
    const isTV = type === "tv";
    const isMovie = type === "movie";
    const category: ThisOrThatCategory = normalizeCategory(rawCategory);
    const catCfg = category !== "All" ? CATEGORY_MAP[category] : null;

    const movieParams: Record<string, string | number> = {
      page,
      sort_by: "vote_average.desc",
      "vote_count.gte": catCfg?.keywordIds ? 150 : 500,
      with_genres: catCfg ? catCfg.movieGenreIds.join("|") : "18|53|878|80|28|35|27|10749|9648",
    };
    if (catCfg?.keywordIds?.length) {
      movieParams.with_keywords = catCfg.keywordIds.join("|");
    }

    const tvParams: Record<string, string | number> = {
      page,
      sort_by: "vote_average.desc",
      "vote_count.gte": catCfg?.keywordIds ? 80 : 250,
      with_genres: catCfg ? catCfg.tvGenreIds.join("|") : "18|80|9648|10765|10759|35",
    };
    if (catCfg?.keywordIds?.length) {
      tvParams.with_keywords = catCfg.keywordIds.join("|");
    }

    const [topMovies, topTVs] = await Promise.all([
      !isTV
        ? fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/discover/movie", movieParams)
        : Promise.resolve(null),
      !isMovie
        ? fetchFromTMDB<{ results: TMDBTVShowDTO[] }>("/discover/tv", tvParams)
        : Promise.resolve(null),
    ]);

    const toPairItem = (m: MediaItem): ThisOrThatItem => ({
      id: m.id,
      type: m.type,
      title: m.title,
      year: m.releaseYear,
      posterUrl: m.posterUrl,
      backdropUrl: m.backdropUrl || m.posterUrl,
      communityRating: m.communityRating,
      genres: m.genres,
      synopsis: m.synopsis,
      highlights: m.genres.slice(0, 3),
    });

    const moviePool = (topMovies?.results || [])
      .map((m) => normalizeTMDBMovie(m))
      .filter((m) => Boolean(m.posterUrl && m.backdropUrl))
      .map(toPairItem);

    const tvPool = (topTVs?.results || [])
      .map((t) => normalizeTMDBTV(t))
      .filter((t) => Boolean(t.posterUrl && t.backdropUrl))
      .map(toPairItem);

    const pool = type === "tv" ? tvPool : type === "movie" ? moviePool : [...moviePool, ...tvPool];
    return buildValidatedMatchups(pool, category, new Set(), 10);
  },

  /**
   * Real Personalized Recommendations Generator
   * Discovers movies and shows tailored to user profile across 5 distinct categories.
   */
  async getPersonalizedRecommendations(
    topGenres: string[] = [],
    preferredThemes: string[] = [],
    avoidedGenres: string[] = [],
    excludedIds: Set<string> = new Set(),
    viewingHistory?: WatchedExclusionEngine,
  ): Promise<{
    movies: PersonalizedCatalogueMatch[];
    tvShows: PersonalizedCatalogueMatch[];
    hiddenGems: PersonalizedCatalogueMatch[];
    strongestMatches: PersonalizedCatalogueMatch[];
    outsideUsualTaste: PersonalizedCatalogueMatch[];
  }> {
    const genreMap: Record<string, number> = {
      Action: 28,
      Adventure: 12,
      Animation: 16,
      Comedy: 35,
      Crime: 80,
      Documentary: 99,
      Drama: 18,
      Family: 10751,
      Fantasy: 14,
      History: 36,
      Horror: 27,
      Music: 10402,
      Mystery: 9648,
      Romance: 10749,
      "Science Fiction": 878,
      "Sci-Fi": 878,
      Thriller: 53,
      War: 10752,
      Western: 37,
    };

    const targetGenreIds = topGenres
      .map((g) => genreMap[g])
      .filter(Boolean)
      .slice(0, 3);
    const withGenresParam = targetGenreIds.length > 0 ? targetGenreIds.join("|") : "";

    // Disallow avoided genres
    const withoutGenresParam = avoidedGenres
      .map((g) => genreMap[g])
      .filter(Boolean)
      .join(",");

    const tvIds: Record<string, number> = {
      ...genreMap, Action: 10759, Adventure: 10759, Fantasy: 10765, "Science Fiction": 10765,
      "Sci-Fi": 10765, War: 10768, "Action & Adventure": 10759, "Sci-Fi & Fantasy": 10765,
      "War & Politics": 10768, Kids: 10762, News: 10763, Reality: 10764, Soap: 10766, Talk: 10767,
    };
    const tvFilters = (genres: string[], separator: string) =>
      [...new Set(genres.map(g => tvIds[g]).filter(id => id >= 10759 || [16,35,80,99,18,10751,9648,37].includes(id)))].join(separator);
    const [popMovies, popTV, gemsMovie, altMovie] = await Promise.all([
      fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/discover/movie", {
        sort_by: "vote_average.desc",
        with_genres: withGenresParam,
        without_genres: withoutGenresParam,
        "vote_count.gte": 500,
        page: 1,
      }),
      fetchFromTMDB<{ results: TMDBTVShowDTO[] }>("/discover/tv", {
        sort_by: "vote_average.desc",
        with_genres: tvFilters(topGenres, "|"),
        without_genres: tvFilters(avoidedGenres, ","),
        "vote_count.gte": 300,
        page: 1,
      }),
      fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/discover/movie", {
        sort_by: "vote_average.desc",
        with_genres: withGenresParam,
        without_genres: withoutGenresParam,
        "vote_count.gte": 150,
        "vote_count.lte": 2000,
        "vote_average.gte": 7.8,
        page: 1,
      }),
      fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/discover/movie", {
        sort_by: "popularity.desc",
        without_genres: [...targetGenreIds, ...withoutGenresParam.split(",")].filter(Boolean).join(","),
        "vote_average.gte": 7.5,
        "vote_count.gte": 600,
        page: 1,
      }),
    ]);

    const formatRec = (
      media: MediaItem,
      category: PersonalizedCatalogueMatch["category"],
    ) => {
      const genreMatches = [...new Set(media.genres.filter(g => topGenres.includes(g) ||
        (media.type === "tv" && tvIds[g] && topGenres.some(a => tvIds[a] === tvIds[g]))))];
      const synopsis = media.synopsis.toLowerCase();
      const terms = preferredThemes.filter(t => t.trim().length >= 4 && synopsis.includes(t.trim().toLowerCase()));
      const whyMatch = terms.length
        ? `The synopsis mentions ${terms.slice(0, 2).join(" and ")}.`
        : genreMatches.length
          ? `Shares ${genreMatches.join(" and ")} with your selected genres.`
          : "A catalogue suggestion outside the matched genres.";
      const potentialDislike = genreMatches.length
        ? "Genre overlap alone cannot predict tone or pacing."
        : "No direct genre overlap was found.";
      return { media, category, matchScore: genreMatches.length, whyMatch, potentialDislike, explanation: whyMatch };
    };

    const excluded = new Set([...excludedIds].map((id) => mediaMatchKey(id)));
    const isEligible = (item: MediaItem) =>
      Boolean(item.posterUrl) &&
      !item.genres.some(g => avoidedGenres.includes(g) ||
        (item.type === "tv" && tvIds[g] && avoidedGenres.some(a => tvIds[a] === tvIds[g]))) &&
      !excluded.has(mediaMatchKey(item.id, item.type, item.tmdbId)) &&
      !viewingHistory?.isWatched(item);

    const moviesList = (popMovies?.results || [])
      .map((m) => normalizeTMDBMovie(m))
      .filter(isEligible)
      .slice(0, 6)
      .map((m) => formatRec(m, "movie"));

    const tvList = (popTV?.results || [])
      .map((t) => normalizeTMDBTV(t))
      .filter(isEligible)
      .slice(0, 6)
      .map((t) => formatRec(t, "tv"));

    const hiddenGemsList = (gemsMovie?.results || [])
      .map((m) => normalizeTMDBMovie(m))
      .filter(isEligible)
      .filter(m => !topGenres.length || m.genres.some(g => topGenres.includes(g)))
      .filter(m => !moviesList.some(entry => entry.media.id === m.id))
      .slice(0, 6)
      .map((m) => formatRec(m, "hidden_gem"));

    const strongestMatchesList = [...moviesList, ...tvList]
      .filter(item => item.matchScore > 0)
      .sort((a, b) => b.matchScore - a.matchScore || b.media.communityRating - a.media.communityRating)
      .slice(0, 6)
      .map((item) => ({ ...item, category: "strongest_match" as const }));

    const outsideList = (altMovie?.results || [])
      .map((m) => normalizeTMDBMovie(m))
      .filter(isEligible)
      .slice(0, 6)
      .map((m) => formatRec(m, "outside_taste"));

    return {
      movies: moviesList,
      tvShows: tvList,
      hiddenGems: hiddenGemsList,
      strongestMatches: strongestMatchesList,
      outsideUsualTaste: outsideList,
    };
  },

  /**
   * Universal Search across Movies, TV Shows, People (Directors/Actors/Writers),
   * and indexed TV Episodes (via TVmaze/TMDB show episode lookups).
   * Uses a 5-minute TTL cache to prevent redundant external API calls.
   */
  async universalSearch(
    query: string,
    filterType: "all" | "movie" | "tv" | "person" | "episode" = "all",
    page = 1
  ): Promise<{ results: MediaItem[]; people: PersonSearchResult[]; episodes: EpisodeSearchResult[]; cached: boolean }> {
    const trimmed = query.trim();
    if (!trimmed) return { results: [], people: [], episodes: [], cached: false };

    const cacheKey = `${filterType}::${page}::${trimmed.toLowerCase()}`;
    const cachedEntry = universalSearchCache.get(cacheKey);
    if (cachedEntry && cachedEntry.expiresAt > Date.now()) {
      return { ...cachedEntry.payload, cached: true };
    }

    if (universalSearchCache.size > 300) {
      const now = Date.now();
      for (const [k, v] of universalSearchCache.entries()) {
        if (v.expiresAt <= now) universalSearchCache.delete(k);
      }
    }

    const results: MediaItem[] = [];
    const people: PersonSearchResult[] = [];
    const episodes: EpisodeSearchResult[] = [];

    if (filterType === "person") {
      const data = await fetchFromTMDB<{
        results: Array<{
          id: number;
          name: string;
          profile_path?: string | null;
          known_for_department?: string;
          popularity?: number;
          known_for?: Array<{ title?: string; name?: string }>;
        }>;
      }>("/search/person", { query: trimmed, page });

      for (const p of data?.results || []) {
        people.push({
          id: p.id,
          name: p.name,
          profileUrl: p.profile_path ? tmdbImage(p.profile_path, "w185") : "",
          knownForDepartment: p.known_for_department || "Film",
          popularity: p.popularity || 0,
          knownForTitles: (p.known_for || []).map((k) => k.title || k.name || "").filter(Boolean).slice(0, 3),
        });
      }
    } else if (filterType === "episode") {
      // Search matching TV shows via TMDB, then scan their Season 1/2 episodes for title matches
      // (TMDB does not expose a global arbitrary episode-title index endpoint)
      const tvSearch = await fetchFromTMDB<{ results: TMDBTVShowDTO[] }>("/search/tv", {
        query: trimmed.split(":")[0].trim(),
        page: 1,
      });
      const candidateShows = (tvSearch?.results || []).slice(0, 4);
      const qLower = trimmed.toLowerCase();

      await Promise.all(
        candidateShows.map(async (s) => {
          try {
            const season1 = await fetchFromTMDB<{
              episodes?: Array<{
                id: number;
                name: string;
                overview?: string;
                air_date?: string;
                episode_number: number;
                season_number: number;
                still_path?: string | null;
              }>;
            }>(`/tv/${s.id}/season/1`);

            for (const ep of season1?.episodes || []) {
              if (
                ep.name?.toLowerCase().includes(qLower) ||
                s.name?.toLowerCase().includes(qLower.split(":")[0].trim())
              ) {
                episodes.push({
                  id: `tmdb-ep-${s.id}-s${ep.season_number}-e${ep.episode_number}`,
                  showId: `tmdb-tv-${s.id}`,
                  showSlug: createSlug(s.name, s.id),
                  showTitle: s.name,
                  seasonNumber: ep.season_number,
                  episodeNumber: ep.episode_number,
                  episodeTitle: ep.name,
                  airDate: ep.air_date || "",
                  overview: ep.overview || "",
                  stillUrl: ep.still_path ? tmdbImage(ep.still_path, "w500") : tmdbImage(s.backdrop_path, "w500"),
                });
              }
            }
          } catch {
            // Skip failed season fetch
          }
        })
      );
    } else {
      const endpoint =
        filterType === "movie" ? "/search/movie" : filterType === "tv" ? "/search/tv" : "/search/multi";

      const data = await fetchFromTMDB<{
        results: Array<
          TMDBMovieDTO &
            TMDBTVShowDTO & {
              media_type?: string;
              profile_path?: string | null;
              known_for_department?: string;
              popularity?: number;
              known_for?: Array<TMDBMovieDTO & TMDBTVShowDTO>;
            }
        >;
      }>(endpoint, { query: trimmed, page });

      for (const item of data?.results || []) {
        const mType = item.media_type || (filterType === "movie" ? "movie" : filterType === "tv" ? "tv" : "");
        if (mType === "person") {
          people.push({
            id: item.id,
            name: item.name,
            profileUrl: item.profile_path ? tmdbImage(item.profile_path, "w185") : "",
            knownForDepartment: item.known_for_department || "Film",
            popularity: item.popularity || 0,
            knownForTitles: (item.known_for || []).map((k) => k.title || k.name || "").filter(Boolean).slice(0, 3),
          });
          // Also surface their top 2 known-for works in results if filterType === "all"
          if (filterType === "all" && item.known_for) {
            for (const k of item.known_for.slice(0, 2)) {
              if (k.title) results.push(normalizeTMDBMovie(k));
              else if (k.name) results.push(normalizeTMDBTV(k));
            }
          }
        } else if (mType === "movie" || (!mType && item.title)) {
          results.push(normalizeTMDBMovie(item));
        } else if (mType === "tv" || (!mType && item.name)) {
          results.push(normalizeTMDBTV(item));
        }
      }
    }

    // Deduplicate results
    const seenIds = new Set<string>();
    const uniqueResults = results.filter((r) => {
      if (seenIds.has(r.id)) return false;
      seenIds.add(r.id);
      return true;
    });

    const payload = {
      results: uniqueResults.slice(0, 18),
      people: people.slice(0, 12),
      episodes: episodes.slice(0, 15),
    };

    universalSearchCache.set(cacheKey, { expiresAt: Date.now() + 5 * 60_000, payload });
    return { ...payload, cached: false };
  },

  /**
   * Fetch full Person Profile + Separated Filmography (Directing, Acting, Writing, Production)
   */
  async getPersonDetails(personId: number | string): Promise<PersonDetails | null> {
    const idNum = Number(personId);
    if (!idNum || isNaN(idNum)) return null;

    const cached = personDetailsCache.get(idNum);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload;
    }

    interface TMDBPersonDTO {
      id: number;
      name: string;
      biography?: string;
      birthday?: string | null;
      deathday?: string | null;
      place_of_birth?: string | null;
      profile_path?: string | null;
      known_for_department?: string;
      imdb_id?: string | null;
      combined_credits?: {
        cast?: Array<{
          id: number;
          media_type: "movie" | "tv";
          title?: string;
          name?: string;
          release_date?: string;
          first_air_date?: string;
          poster_path?: string | null;
          vote_average?: number;
          popularity?: number;
          character?: string;
        }>;
        crew?: Array<{
          id: number;
          media_type: "movie" | "tv";
          title?: string;
          name?: string;
          release_date?: string;
          first_air_date?: string;
          poster_path?: string | null;
          vote_average?: number;
          popularity?: number;
          job?: string;
          department?: string;
        }>;
      };
    }

    const data = await fetchFromTMDB<TMDBPersonDTO>(`/person/${idNum}`, {
      append_to_response: "combined_credits",
    });
    if (!data || !data.id) return null;

    const mapCredit = (
      raw: {
        id: number;
        media_type: "movie" | "tv";
        title?: string;
        name?: string;
        release_date?: string;
        first_air_date?: string;
        poster_path?: string | null;
        vote_average?: number;
        popularity?: number;
      },
      role: string,
      department: PersonCreditItem["department"]
    ): PersonCreditItem => {
      const title = raw.title || raw.name || "Untitled";
      const dateStr = raw.release_date || raw.first_air_date || "";
      const releaseYear = dateStr ? parseInt(dateStr.slice(0, 4), 10) || 0 : 0;
      return {
        id: `tmdb-${raw.media_type}-${raw.id}`,
        tmdbId: raw.id,
        slug: createSlug(title, raw.id),
        mediaType: raw.media_type === "tv" ? "tv" : "movie",
        title,
        releaseYear,
        posterUrl: raw.poster_path ? tmdbImage(raw.poster_path, "w500") : "",
        voteAverage: raw.vote_average || 0,
        popularity: raw.popularity || 0,
        role: role || department,
        department,
      };
    };

    const actingCredits = (data.combined_credits?.cast || [])
      .map((c) => mapCredit(c, c.character || "Actor", "Acting"))
      .sort((a, b) => b.popularity - a.popularity);

    const directingCredits: PersonCreditItem[] = [];
    const writingCredits: PersonCreditItem[] = [];
    const productionCredits: PersonCreditItem[] = [];

    for (const c of data.combined_credits?.crew || []) {
      const dept = (c.department || "").toLowerCase();
      const job = (c.job || "").toLowerCase();
      if (dept === "directing" || job === "director") {
        directingCredits.push(mapCredit(c, c.job || "Director", "Directing"));
      } else if (dept === "writing" || job.includes("writer") || job.includes("screenplay")) {
        writingCredits.push(mapCredit(c, c.job || "Writer", "Writing"));
      } else if (dept === "production" || job.includes("producer")) {
        productionCredits.push(mapCredit(c, c.job || "Producer", "Production"));
      }
    }

    const dedupeById = (arr: PersonCreditItem[]) => {
      const map = new Map<string, PersonCreditItem>();
      for (const item of arr) {
        const existing = map.get(item.id);
        if (!existing) {
          map.set(item.id, item);
        } else if (!existing.role.includes(item.role)) {
          existing.role = `${existing.role}, ${item.role}`;
        }
      }
      return Array.from(map.values()).sort((a, b) => b.releaseYear - a.releaseYear || b.popularity - a.popularity);
    };

    const details: PersonDetails = {
      id: data.id,
      name: data.name,
      biography: data.biography || "",
      birthday: data.birthday || null,
      deathday: data.deathday || null,
      placeOfBirth: data.place_of_birth || null,
      profileUrl: data.profile_path ? tmdbImage(data.profile_path, "w500") : "",
      knownForDepartment: data.known_for_department || "Acting",
      imdbId: data.imdb_id || null,
      actingCredits: dedupeById(actingCredits),
      directingCredits: dedupeById(directingCredits),
      writingCredits: dedupeById(writingCredits),
      productionCredits: dedupeById(productionCredits),
    };

    personDetailsCache.set(idNum, { expiresAt: Date.now() + 10 * 60_000, payload: details });
    return details;
  },
};
