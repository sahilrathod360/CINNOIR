export type MediaType = "movie" | "tv";

export type WatchlistStatus = "want_to_watch" | "watching" | "watched" | "dropped";

export type StarRatingValue = 1 | 2 | 3 | 4 | 5;

export interface CastMember {
  id?: number;
  name: string;
  character: string;
  avatarUrl?: string;
}

export interface CrewMember {
  id?: number;
  name: string;
  role: string;
  avatarUrl?: string;
}

export interface TVEpisode {
  id: string;
  episodeNumber: number;
  seasonNumber: number;
  title: string;
  synopsis: string;
  runtimeMinutes: number;
  stillUrl: string;
  airDate: string; // ISO date format e.g. "2026-11-17"
  airtime?: string; // e.g. "21:00"
  rating: number;
}

export interface TVSeason {
  seasonNumber: number;
  title: string;
  overview: string;
  episodeCount: number;
  posterUrl?: string;
  airDate?: string;
  episodes: TVEpisode[];
}

// --- Watchmode Streaming Types ---
export interface WatchmodeSourceItem {
  sourceId: number;
  name: string;
  type: "sub" | "rent" | "buy" | "free";
  region: string;
  webUrl?: string | null;
  format?: string | null; // e.g. "4K", "HD", "SD"
  price?: number | null;
  logoUrl?: string;
}

export interface StreamingAvailability {
  region: string;
  countryName: string;
  stream: WatchmodeSourceItem[];
  rent: WatchmodeSourceItem[];
  buy: WatchmodeSourceItem[];
  free: WatchmodeSourceItem[];
  hasAvailability: boolean;
  attribution: {
    provider: "Watchmode";
    notice: string;
    url: string;
  };
}

// --- TVmaze Supplementary Types ---
export interface TVmazeSchedule {
  time: string;
  days: string[];
}

export interface TVmazeShowInfo {
  id: number;
  name: string;
  status: string; // e.g. "Running", "Ended"
  schedule: TVmazeSchedule;
  network?: string;
  webChannel?: string;
  officialSite?: string;
  summary?: string;
  externals: {
    tvrage?: number | null;
    thetvdb?: number | null;
    imdb?: string | null;
  };
}

export interface TVmazeEpisode {
  id: number;
  season: number;
  number: number;
  name: string;
  airdate: string; // "YYYY-MM-DD"
  airtime: string; // "HH:MM"
  airstamp?: string;
  runtime?: number;
  rating?: number | null;
  image?: {
    medium?: string;
    original?: string;
  } | null;
  summary?: string;
}

export interface MediaItem {
  id: string;
  tmdbId: number;
  slug: string;
  type: MediaType;
  title: string;
  originalTitle?: string;
  tagline?: string;
  synopsis: string;
  releaseYear: number;
  releaseDate: string; // ISO date format
  releaseType?: "theatrical" | "digital" | "festival";
  network?: string; // e.g. "Apple TV+", "Netflix", "HBO"
  releaseStatus: "released" | "upcoming" | "now_showing" | "airing";
  runtime?: number; // minutes for movie
  seasonsCount?: number; // for TV
  episodesCount?: number; // for TV
  seasons?: TVSeason[]; // detailed seasons
  genres: string[];
  subgenres: string[];
  storytellingPreferences: string[]; // e.g. "Plot twists", "Nonlinear storytelling", "Slow burn", "Unreliable narrators"
  themes: string[]; // e.g. "Identity", "Obsession", "Betrayal", "Revenge", "Morality"
  language: string;
  country: string;
  director?: string; // or creator for TV
  cast: CastMember[];
  crew: CrewMember[];
  posterUrl: string;
  backdropUrl: string;
  titleLogoUrl?: string;
  trailerUrl?: string; // YouTube embed or video link
  certification?: string;
  budget?: number;
  revenue?: number;
  productionCompanies?: string[];
  collection?: {
    id: number;
    name: string;
    posterUrl?: string;
    backdropUrl?: string;
    parts: Array<{
      id: string;
      tmdbId: number;
      slug: string;
      title: string;
      releaseYear: number;
      releaseDate: string;
      posterUrl: string;
    }>;
  };
  videos?: Array<{
    key: string;
    name: string;
    type: string;
    site: string;
    official?: boolean;
  }>;
  gallery?: {
    backdrops: string[];
    posters: string[];
  };
  recommendations?: MediaItem[];
  communityRating: number; // e.g. 4.7
  communityVotesCount: number; // e.g. 142500
  tmdbVoteAverage?: number;
  tmdbVoteCount?: number;
  isTrending?: boolean;
  isPopular?: boolean;
  isUpcoming?: boolean;
  isNowShowing?: boolean;
  isAiring?: boolean;
  isHiddenGem?: boolean;
  isTopRated?: boolean;
  provider?: "tmdb" | "tvmaze" | "cinnoir";
  providerId?: string | number;
  firstAirDate?: string;
  lastAirDate?: string;
  imdbId?: string;
  tvdbId?: number;
  tvmazeId?: number;
  tvmazeSchedule?: TVmazeSchedule;
  tvmazeStatus?: string;
  streamingAvailability?: StreamingAvailability;
}

export interface UserRating {
  mediaId: string;
  rating: StarRatingValue;
  ratedAt: string;
}

export interface UserReview {
  id: string;
  mediaId: string;
  mediaTitle: string;
  mediaType: MediaType;
  mediaPoster: string;
  mediaYear: number;
  authorName: string;
  authorUsername: string;
  authorAvatar: string;
  rating: StarRatingValue;
  reviewText: string;
  containsSpoilers: boolean;
  createdAt: string;
  likesCount: number;
  isLikedByCurrentUser?: boolean;
}

export interface CustomList {
  id: string;
  title: string;
  description: string;
  isPrivate: boolean;
  createdAt: string;
  updatedAt: string;
  itemIds: string[]; // references to MediaItem.id
  creatorUsername: string;
}

export interface ThisOrThatItem {
  id: string;
  title: string;
  type: MediaType;
  year: number;
  posterUrl: string;
  backdropUrl: string;
  genres: string[];
  communityRating: number;
  tagline?: string;
  synopsis: string;
  highlights: string[];
}

export interface ThisOrThatMatchup {
  id: string;
  category: string;
  itemA: ThisOrThatItem;
  itemB: ThisOrThatItem;
}

export interface TasteInterviewAnswers {
  psychologicalVsEmotional?: "psychological" | "emotional" | "balanced";
  unpredictableEndings?: "essential" | "preferred" | "indifferent";
  pacingPreference?: "slow_burn" | "fast_paced" | "moderate";
  crimeVsSciFi?: "realistic_crime" | "mind_bending_scifi" | "both";
  characterImportance?: "paramount" | "plot_first" | "balanced";
  formatPreference?: "movies_only" | "tv_only" | "both";
  avoidedGenres?: string[];
  lastUpdated?: string;
}

export interface PersonalizedRecommendation {
  media: MediaItem;
  category: "movie" | "tv" | "hidden_gem" | "strongest_match" | "outside_taste";
  matchScore: number;
  whyMatch: string;
  potentialDislike: string;
  explanation: string;
}

export interface TasteProfile {
  archetype: {
    title: string;
    subtitle: string;
    description: string;
    badge: string;
  };
  confidenceScore: number;
  confidenceLevel: "low" | "medium" | "high";
  totalRated: number;
  minRequiredForHighConfidence: number;
  primaryGenres: string[];
  secondaryGenres: string[];
  leastPreferredGenres: string[];
  favouriteThemes: string[];
  pacingPreference: string;
  storytellingStyle: string;
  emotionalIntensity: string;
  twistSuspensePreference: string;
  characterVsPlot: string;
  movieVsTvPreference: string;
  strongDislikes: string[];
  evidence: { conclusion: string; evidenceText: string }[];
  topGenres: { name: string; count: number; percentage: number; averageRating: number }[];
  favoriteSubgenres: { name: string; count: number }[];
  preferredThemes: { name: string; count: number }[];
  storytellingPreferences: { name: string; percentage: number }[];
  moodProfile: { mood: string; intensity: number }[];
  mediaDistribution: {
    moviesCount: number;
    tvShowsCount: number;
    moviePercentage: number;
    tvPercentage: number;
  };
  ratingDistribution: {
    star: StarRatingValue;
    count: number;
    percentage: number;
  }[];
  favoriteHighlights: MediaItem[];
  viewingPatterns: string[];
  summaryNote: string;
  isDemoProfile?: boolean;
  interviewAnswers?: TasteInterviewAnswers;
}

// ============================================
// NOIRTRACKER ENTERTAINMENT TRACKING TYPES
// ============================================

export type TrackedShowStatus = "watching" | "completed" | "paused" | "dropped";

export interface TrackedMovieRecord {
  mediaId: string;
  releaseDate: string;
  releaseType: "theatrical" | "digital" | "festival";
  country: string;
  reminderEnabled: boolean;
  isWatched: boolean;
  trackedAt: string;
}

export interface TrackedShowRecord {
  mediaId: string;
  status: TrackedShowStatus;
  watchedEpisodeIds: string[]; // Array of unique episode IDs e.g. ["tv-1-s1e1", "tv-1-s1e2"]
  trackedAt: string;
  lastWatchedAt?: string;
}

export interface UpcomingEpisodeScheduleItem {
  id: string;
  showId: string;
  showTitle: string;
  showPoster: string;
  seasonNumber: number;
  episodeNumber: number;
  episodeTitle: string;
  airDate: string; // ISO date
  network?: string;
  synopsis?: string;
  stillUrl?: string;
}

export interface NextUnwatchedEpisode {
  showId: string;
  showTitle: string;
  seasonNumber: number;
  episodeNumber: number;
  episodeTitle: string;
  episodeId: string;
  airDate: string;
  synopsis: string;
  stillUrl: string;
}

// ============================================
// USER PROFILE, NOTIFICATIONS & SETTINGS TYPES
// ============================================

export interface UserProfile {
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  location?: string;
  favoriteGenres: string[];
  favoriteMediaIds: string[];
  favoriteMovieIds: string[];
  favoriteTVIds: string[];
  isPrivate: boolean;
  joinedDate: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  type: "reminder" | "release" | "episode" | "system" | "social" | "review_like" | "comment" | "reply" | "follow";
  link?: string;
  mediaId?: string;
  actorUsername?: string;
  actorAvatar?: string;
}

export type CinnoirTheme =
  | "obsidian"
  | "gunmetal"
  | "darkroom"
  | "midnight-teal"
  | "cinema-burgundy"
  | "arctic-blue"
  | "graphite-mono"
  | "deep-violet"
  | "cinnoir-light"
  | "cinnoir-dark"
  | "cinema"
  | "midnight"
  | "oled-black"
  | "system";

export interface UserSettings {
  account: {
    username: string;
    displayName: string;
    isPrivate: boolean;
  };
  appearance: {
    theme: CinnoirTheme;
    accentColor: "gold" | "crimson" | "silver" | "emerald";
    animationIntensity: "full" | "subtle" | "off";
  };
  notifications: {
    movieReminders: boolean;
    episodeReminders: boolean;
    inAppAlerts: boolean;
  };
  playback: {
    preferredLanguage: string;
    preferredCountry: string;
    defaultContentType: "all" | "movie" | "tv";
  };
  accessibility: {
    reduceMotion: boolean;
    spoilerBlur: boolean;
    largeText: boolean;
  };
}

// ============================================
// FIND MY TYPE & LETTERBOXD IMPORT TYPES
// ============================================

export interface LetterboxdImportedItem {
  title: string;
  year?: number;
  tmdbId?: number;
  mediaType?: "movie" | "tv";
  rating?: number;
  watchedDate?: string;
  review?: string;
}

export interface LetterboxdImportSummary {
  importedAt: string;
  ratingsCount: number;
  watchedCount: number;
  diaryCount: number;
  watchlistCount: number;
  items: LetterboxdImportedItem[];
}

export interface TasteAnchorItem {
  id?: string;
  tmdbId?: number;
  title: string;
  year?: number;
  mediaType: "movie" | "tv";
  weight: number; // 0.1 to 1.0
  notes?: string;
}

export type RecommendationFeedbackType = "loved" | "interested" | "watched" | "not_for_me";

export interface PersonSearchResult {
  id: number;
  name: string;
  profileUrl: string;
  knownForDepartment: string;
  popularity: number;
  knownForTitles: string[];
}

export interface PersonCreditItem {
  id: string;
  tmdbId: number;
  slug: string;
  mediaType: MediaType;
  title: string;
  releaseYear: number;
  posterUrl: string;
  voteAverage: number;
  popularity: number;
  role: string;
  department: "Acting" | "Directing" | "Writing" | "Production" | "Crew";
}

export interface PersonDetails {
  id: number;
  name: string;
  biography: string;
  birthday: string | null;
  deathday: string | null;
  placeOfBirth: string | null;
  profileUrl: string;
  knownForDepartment: string;
  imdbId?: string | null;
  actingCredits: PersonCreditItem[];
  directingCredits: PersonCreditItem[];
  writingCredits: PersonCreditItem[];
  productionCredits: PersonCreditItem[];
}

export interface EpisodeSearchResult {
  id: string;
  showId: string;
  showSlug: string;
  showTitle: string;
  seasonNumber: number;
  episodeNumber: number;
  episodeTitle: string;
  airDate: string;
  overview: string;
  stillUrl: string;
}

