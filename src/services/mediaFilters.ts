export interface LanguageOption {
  code: string;
  name: string;
  nativeName?: string;
}

export interface CountryOption {
  code: string;
  name: string;
}

export interface GenreOption {
  id: number;
  name: string;
  mediaType: "movie" | "tv" | "both";
}

export const CATALOG_LANGUAGES: LanguageOption[] = [
  { code: "all", name: "All Languages" },
  { code: "ko", name: "Korean", nativeName: "한국어" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  { code: "en", name: "English", nativeName: "English" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { code: "ja", name: "Japanese", nativeName: "日本語" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "de", name: "German", nativeName: "Deutsch" },
  { code: "it", name: "Italian", nativeName: "Italiano" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "zh", name: "Chinese / Mandarin", nativeName: "中文" },
  { code: "pt", name: "Portuguese", nativeName: "Português" },
  { code: "ru", name: "Russian", nativeName: "Русский" },
  { code: "sv", name: "Swedish", nativeName: "Svenska" },
  { code: "da", name: "Danish", nativeName: "Dansk" },
  { code: "tr", name: "Turkish", nativeName: "Türkçe" },
  { code: "no", name: "Norwegian", nativeName: "Norsk" },
  { code: "pl", name: "Polish", nativeName: "Polski" },
  { code: "nl", name: "Dutch", nativeName: "Nederlands" },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia" },
  { code: "th", name: "Thai", nativeName: "ไทย" },
  { code: "ar", name: "Arabic", nativeName: "العربية" },
];

export const CATALOG_COUNTRIES: CountryOption[] = [
  { code: "all", name: "All Countries" },
  { code: "KR", name: "South Korea" },
  { code: "ES", name: "Spain" },
  { code: "IN", name: "India" },
  { code: "US", name: "United States" },
  { code: "GB", name: "United Kingdom" },
  { code: "JP", name: "Japan" },
  { code: "FR", name: "France" },
  { code: "DE", name: "Germany" },
  { code: "IT", name: "Italy" },
  { code: "CN", name: "China" },
  { code: "HK", name: "Hong Kong" },
  { code: "TW", name: "Taiwan" },
  { code: "MX", name: "Mexico" },
  { code: "BR", name: "Brazil" },
  { code: "AR", name: "Argentina" },
  { code: "DK", name: "Denmark" },
  { code: "SE", name: "Sweden" },
  { code: "CA", name: "Canada" },
  { code: "AU", name: "Australia" },
  { code: "TR", name: "Turkey" },
];

export const MOVIE_GENRES: GenreOption[] = [
  { id: 28, name: "Action", mediaType: "movie" },
  { id: 12, name: "Adventure", mediaType: "movie" },
  { id: 16, name: "Animation", mediaType: "movie" },
  { id: 35, name: "Comedy", mediaType: "movie" },
  { id: 80, name: "Crime", mediaType: "movie" },
  { id: 99, name: "Documentary", mediaType: "movie" },
  { id: 18, name: "Drama", mediaType: "movie" },
  { id: 10751, name: "Family", mediaType: "movie" },
  { id: 14, name: "Fantasy", mediaType: "movie" },
  { id: 36, name: "History", mediaType: "movie" },
  { id: 27, name: "Horror", mediaType: "movie" },
  { id: 10402, name: "Music", mediaType: "movie" },
  { id: 9648, name: "Mystery", mediaType: "movie" },
  { id: 10749, name: "Romance", mediaType: "movie" },
  { id: 878, name: "Science Fiction", mediaType: "movie" },
  { id: 53, name: "Thriller", mediaType: "movie" },
  { id: 10752, name: "War", mediaType: "movie" },
  { id: 37, name: "Western", mediaType: "movie" },
];

export const TV_GENRES: GenreOption[] = [
  { id: 10759, name: "Action & Adventure", mediaType: "tv" },
  { id: 16, name: "Animation", mediaType: "tv" },
  { id: 35, name: "Comedy", mediaType: "tv" },
  { id: 80, name: "Crime", mediaType: "tv" },
  { id: 99, name: "Documentary", mediaType: "tv" },
  { id: 18, name: "Drama", mediaType: "tv" },
  { id: 10751, name: "Family", mediaType: "tv" },
  { id: 10762, name: "Kids", mediaType: "tv" },
  { id: 9648, name: "Mystery", mediaType: "tv" },
  { id: 10765, name: "Sci-Fi & Fantasy", mediaType: "tv" },
  { id: 10768, name: "War & Politics", mediaType: "tv" },
  { id: 37, name: "Western", mediaType: "tv" },
];

export interface FindMyTypeFilters {
  mediaType: "movie" | "tv";
  language?: string; // ISO code e.g. "ko", "es", "en"
  country?: string; // ISO code e.g. "KR", "ES", "IN"
  genreId?: number;
  genreIds?: number[];
  yearMin?: number;
  yearMax?: number;
  minRating?: number; // 0 to 10
  maxRating?: number; // 0 to 10
  hiddenGemsOnly?: boolean; // prioritizes high rating + low vote count
  runtimeCategory?: "any" | "short" | "standard" | "epic"; // <100m, 100–140m, >140m
  minSeasons?: number;
  maxSeasons?: number;
  naturalQuery?: string;
  mood?: string;
  sortBy?: string;
  rewatchMode?: boolean; // if true, only explores watched content for rewatching
  excludeIds?: string[];
  page?: number;
}

/**
 * Transforms FindMyTypeFilters into genuine TMDB Discover query parameters.
 */
export function buildTMDBDiscoverParams(filters: FindMyTypeFilters): Record<string, string | number> {
  const params: Record<string, string | number> = {
    page: filters.page || 1,
  };

  // 1. Language Filter (with_original_language)
  if (filters.language && filters.language !== "all") {
    params["with_original_language"] = filters.language.toLowerCase().trim();
  }

  // 2. Country of Origin Filter (with_origin_country)
  if (filters.country && filters.country !== "all") {
    params["with_origin_country"] = filters.country.toUpperCase().trim();
  }

  // 3. Genres & Mood Semantic Exclusions
  const genres = [...new Set([...(filters.genreIds ?? []), ...(filters.genreId ? [filters.genreId] : [])])];
  if (genres.length > 0) {
    params["with_genres"] = genres.join(",");
  }
  const moodSpec = filters.mood ? MOOD_SEMANTIC_SPECS[filters.mood] : undefined;
  if (moodSpec?.excludedGenreIds?.length) {
    params["without_genres"] = moodSpec.excludedGenreIds.join(",");
  }

  // 4. Release Year Boundaries
  if (filters.mediaType === "movie") {
    if (filters.yearMin) params["primary_release_date.gte"] = `${filters.yearMin}-01-01`;
    if (filters.yearMax) params["primary_release_date.lte"] = `${filters.yearMax}-12-31`;
  } else {
    if (filters.yearMin) params["first_air_date.gte"] = `${filters.yearMin}-01-01`;
    if (filters.yearMax) params["first_air_date.lte"] = `${filters.yearMax}-12-31`;
  }

  // 5. Minimum & Maximum Rating
  if (filters.minRating && filters.minRating > 0) {
    params["vote_average.gte"] = filters.minRating;
  }
  if (filters.maxRating && filters.maxRating > 0 && filters.maxRating <= 10) {
    params["vote_average.lte"] = filters.maxRating;
  }

  // 6. Hidden Gem vs Popularity Logic
  if (filters.hiddenGemsOnly) {
    params["vote_count.gte"] = 80;
    params["vote_count.lte"] = 1500;
    if (!filters.minRating) params["vote_average.gte"] = 7.0;
    params["sort_by"] = "vote_average.desc";
  } else {
    // Default vote threshold to avoid junk entries with 1 vote
    params["vote_count.gte"] = 150;
    params["sort_by"] = filters.sortBy || "popularity.desc";
  }

  // 7. Runtime for Movies
  if (filters.mediaType === "movie" && filters.runtimeCategory && filters.runtimeCategory !== "any") {
    if (filters.runtimeCategory === "short") {
      params["with_runtime.lte"] = 99;
    } else if (filters.runtimeCategory === "standard") {
      params["with_runtime.gte"] = 100;
      params["with_runtime.lte"] = 140;
    } else if (filters.runtimeCategory === "epic") {
      params["with_runtime.gte"] = 141;
    }
  }

  return params;
}

export interface MoodSemanticSpec {
  id: string;
  label: string;
  excludedGenreIds: number[];
  excludedGenres: string[];
  synopsisBoost: RegExp;
  preferredGenres: string[];
}

export const MOOD_SEMANTIC_SPECS: Record<string, MoodSemanticSpec> = {
  noir: {
    id: "noir",
    label: "Midnight Noir",
    excludedGenreIds: [10751, 16, 10402, 35],
    excludedGenres: ["Family", "Animation", "Music", "Comedy"],
    synopsisBoost: /\b(noir|detective|shadow|corrupt|betray|obsession|murder|night|fatal|secret|conspiracy)\b/i,
    preferredGenres: ["Crime", "Thriller", "Mystery"],
  },
  crime: {
    id: "crime",
    label: "Visceral Crime",
    excludedGenreIds: [10751, 16, 14, 10402],
    excludedGenres: ["Family", "Animation", "Fantasy", "Music"],
    synopsisBoost: /\b(cartel|mob|gangster|heist|undercover|syndicate|crime|brutal|revenge|kingpin)\b/i,
    preferredGenres: ["Crime", "Thriller"],
  },
  scifi: {
    id: "scifi",
    label: "Philosophical Sci-Fi",
    excludedGenreIds: [10751, 35, 27],
    excludedGenres: ["Family", "Comedy", "Horror"],
    synopsisBoost: /\b(memory|consciousness|artificial|existence|time|reality|humanity|isolation|identity|future)\b/i,
    preferredGenres: ["Science Fiction", "Mystery", "Drama"],
  },
  dread: {
    id: "dread",
    label: "Atmospheric Dread",
    excludedGenreIds: [10751, 35, 10749, 10402],
    excludedGenres: ["Family", "Comedy", "Romance", "Music"],
    synopsisBoost: /\b(paranoia|isolation|unsettling|haunt|cult|psychological|terror|dread|darkness|trapped)\b/i,
    preferredGenres: ["Thriller", "Horror", "Mystery"],
  },
  drama: {
    id: "drama",
    label: "Intimate Drama",
    excludedGenreIds: [28, 12, 10752, 878, 14, 27, 16],
    excludedGenres: ["Action", "Adventure", "War", "Science Fiction", "Fantasy", "Horror", "Animation"],
    synopsisBoost: /\b(relationship|marriage|family|intimate|grief|bond|estranged|emotional|memory|heart|tender|divorce|sister|brother|mother|father)\b/i,
    preferredGenres: ["Drama", "Romance"],
  },
  revenge: {
    id: "revenge",
    label: "Revenge",
    excludedGenreIds: [10751, 16, 10402],
    excludedGenres: ["Family", "Animation", "Music"],
    synopsisBoost: /\b(revenge|vengeance|vendetta|aveng|retaliat|payback)\b/i,
    preferredGenres: ["Thriller", "Crime", "Drama"],
  },
  psych: {
    id: "psych",
    label: "Psychological Thriller",
    excludedGenreIds: [10751, 16, 35],
    excludedGenres: ["Family", "Animation", "Comedy"],
    synopsisBoost: /\b(psycholog|obsession|paranoia|identity|amnesia|delusion|manipulat|trauma|mind)\b/i,
    preferredGenres: ["Thriller", "Mystery", "Drama"],
  },
  romance: {
    id: "romance",
    label: "Romance",
    excludedGenreIds: [27, 10752],
    excludedGenres: ["Horror", "War"],
    synopsisBoost: /\b(love|romance|affair|passion|heartbreak|longing|relationship|lovers)\b/i,
    preferredGenres: ["Romance", "Drama"],
  },
  mystery: {
    id: "mystery",
    label: "Mystery",
    excludedGenreIds: [10751, 10402],
    excludedGenres: ["Family", "Music"],
    synopsisBoost: /\b(mystery|disappear|clue|secret|investigat|unravel|detective|missing)\b/i,
    preferredGenres: ["Mystery", "Thriller", "Crime"],
  },
  dark_comedy: {
    id: "dark_comedy",
    label: "Dark Comedy",
    excludedGenreIds: [10751],
    excludedGenres: ["Family"],
    synopsisBoost: /\b(satire|absurd|darkly|scheme|blackmail|misfortune|cynical|ironic)\b/i,
    preferredGenres: ["Comedy", "Crime", "Drama"],
  },
};
