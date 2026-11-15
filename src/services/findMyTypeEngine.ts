import { MediaItem, MediaType } from "@/types";
import { fetchFromTMDB, normalizeTMDBMovie, normalizeTMDBTV, TMDBMovieDTO, TMDBTVShowDTO } from "./tmdb";
import { FindMyTypeFilters, buildTMDBDiscoverParams } from "./mediaFilters";
import { WatchedExclusionEngine, UserViewingHistory } from "./watchedExclusion";
import { aiService, ParsedDiscoveryIntent, RecommendationExplanation } from "./aiProvider";

export interface TasteAnchor {
  id?: string;
  tmdbId?: number;
  title: string;
  type: MediaType;
  reason?: string; // e.g. "I liked the mind games and psychological tension"
}

export interface UserTasteIntelligence {
  primaryGenres: string[];
  secondaryGenres: string[];
  avoidedGenres: string[];
  favoriteThemes: string[];
  preferredStorytellingTraits: string[];
  avoidedTropes: string[];
  pacingPreference?: string;
  tasteAnchors?: TasteAnchor[];
  dislikedTitles?: string[];
  feedbackLovedIds?: string[];
  feedbackInterestedIds?: string[];
  feedbackNotMyTypeIds?: string[];
}

export interface RecommendationResult {
  media: MediaItem;
  matchScore: number; // 0 to 100
  whyItMatches: string;
  potentialMismatch?: string;
  matchedThemes: string[];
  matchedTraits: string[];
  isRewatch: boolean;
  provenance: "catalogue_discover" | "similar_anchor" | "curated_top";
}

export interface FindMyTypeResponse {
  results: RecommendationResult[];
  page: number;
  totalPages: number;
  totalResults: number;
  mediaType: MediaType;
  activeFilters: {
    language?: string;
    country?: string;
    genreIds?: number[];
    yearMin?: number;
    yearMax?: number;
    hiddenGemsOnly?: boolean;
    rewatchMode?: boolean;
  };
  detectedIntent?: ParsedDiscoveryIntent;
  stats: {
    candidatesRetrieved: number;
    watchedExcluded: number;
    finalReturned: number;
  };
}

export class FindMyTypeEngine {
  /**
   * Main recommendation pipeline execution
   */
  public static async execute(
    filters: FindMyTypeFilters,
    viewingHistory: UserViewingHistory = {},
    tasteIntelligence?: UserTasteIntelligence
  ): Promise<FindMyTypeResponse> {
    const mediaType = filters.mediaType;

    // 1. Natural Language Interpretation (Gemini -> Groq -> Deterministic)
    let detectedIntent: ParsedDiscoveryIntent | undefined = undefined;
    const mergedFilters: FindMyTypeFilters = { ...filters };

    if (filters.naturalQuery && filters.naturalQuery.trim().length > 2) {
      detectedIntent = await aiService.parseQuery(filters.naturalQuery.trim(), mediaType);

      // Merge interpreted filters ONLY where user did not explicitly set them
      if (!mergedFilters.language && detectedIntent.languageCode) {
        mergedFilters.language = detectedIntent.languageCode;
      }
      if (!mergedFilters.country && detectedIntent.countryCode) {
        mergedFilters.country = detectedIntent.countryCode;
      }
      if ((!mergedFilters.genreIds || mergedFilters.genreIds.length === 0) && !mergedFilters.genreId) {
        if (detectedIntent.primaryGenreIds.length > 0) {
          mergedFilters.genreIds = detectedIntent.primaryGenreIds;
        }
      }
      if (detectedIntent.hiddenGemsPreference && mergedFilters.hiddenGemsOnly === undefined) {
        mergedFilters.hiddenGemsOnly = true;
      }
    }

    // 2. Candidate Retrieval from TMDB
    const isTV = mediaType === "tv";
    const candidatesMap = new Map<string, MediaItem>();

    // 2a. Primary Discover Query
    const tmdbParams = buildTMDBDiscoverParams(mergedFilters);
    const endpoint = isTV ? "/discover/tv" : "/discover/movie";

    const getTenPointRating = (item: MediaItem): number => {
      if (typeof item.tmdbVoteAverage === "number" && item.tmdbVoteAverage > 0) {
        return item.tmdbVoteAverage;
      }
      if (typeof item.communityRating === "number" && item.communityRating > 0) {
        return item.communityRating <= 5 ? item.communityRating * 2 : item.communityRating;
      }
      return 0;
    };

    const meetsMinRating = (item: MediaItem) => {
      if (mergedFilters.minRating && mergedFilters.minRating > 0) {
        const rating = getTenPointRating(item);
        if (rating < mergedFilters.minRating) return false;
      }
      return true;
    };

    const discoverRes = await fetchFromTMDB<{
      results: (TMDBMovieDTO & TMDBTVShowDTO)[];
      total_pages?: number;
      total_results?: number;
    }>(endpoint, tmdbParams, 1800);

    const rawResults = discoverRes?.results || [];
    for (const raw of rawResults) {
      const item = isTV ? normalizeTMDBTV(raw as TMDBTVShowDTO) : normalizeTMDBMovie(raw as TMDBMovieDTO);
      if (item.type === mediaType && item.posterUrl && meetsMinRating(item)) {
        candidatesMap.set(item.id, item);
      }
    }

    // 2b. Secondary Discover Query (Next page if candidate pool is under 20)
    if (candidatesMap.size < 25) {
      const nextParams = { ...tmdbParams, page: (Number(tmdbParams.page) || 1) + 1 };
      const nextRes = await fetchFromTMDB<{ results: (TMDBMovieDTO & TMDBTVShowDTO)[] }>(
        endpoint,
        nextParams,
        1800
      );
      for (const raw of nextRes?.results || []) {
        const item = isTV ? normalizeTMDBTV(raw as TMDBTVShowDTO) : normalizeTMDBMovie(raw as TMDBMovieDTO);
        if (item.type === mediaType && item.posterUrl && meetsMinRating(item)) {
          candidatesMap.set(item.id, item);
        }
      }
    }

    // 2c. Anchor-Based Candidate Retrieval (if user has taste anchors matching this mediaType)
    if (tasteIntelligence?.tasteAnchors && tasteIntelligence.tasteAnchors.length > 0) {
      const matchingAnchors = tasteIntelligence.tasteAnchors
        .filter((a) => a.type === mediaType && a.tmdbId)
        .slice(0, 2);

      for (const anchor of matchingAnchors) {
        const anchorEndpoint = isTV ? `/tv/${anchor.tmdbId}/similar` : `/movie/${anchor.tmdbId}/similar`;
        const similarRes = await fetchFromTMDB<{ results: (TMDBMovieDTO & TMDBTVShowDTO)[] }>(
          anchorEndpoint,
          { page: 1 },
          3600
        );
        for (const raw of (similarRes?.results || []).slice(0, 8)) {
          const item = isTV ? normalizeTMDBTV(raw as TMDBTVShowDTO) : normalizeTMDBMovie(raw as TMDBMovieDTO);
          if (item.type === mediaType && item.posterUrl && meetsMinRating(item)) {
            candidatesMap.set(item.id, item);
          }
        }
      }
    }

    const allCandidates = Array.from(candidatesMap.values());
    const candidatesRetrievedCount = allCandidates.length;

    // 3. Strict Watched-Content Exclusion
    const exclusionEngine = new WatchedExclusionEngine(viewingHistory);
    const unWatchedCandidates = exclusionEngine.filterCandidates(allCandidates, Boolean(filters.rewatchMode));
    const watchedExcludedCount = candidatesRetrievedCount - unWatchedCandidates.length;

    // 4. Personal Relevance Scoring
    const scoredCandidates: Array<{
      item: MediaItem;
      score: number;
      matchedThemes: string[];
      matchedTraits: string[];
    }> = [];

    const userThemes = [
      ...(tasteIntelligence?.favoriteThemes || []),
      ...(detectedIntent?.themes || []),
    ];
    const userTraits = [
      ...(tasteIntelligence?.preferredStorytellingTraits || []),
      ...(detectedIntent?.storytellingPreferences || []),
    ];
    const userAvoided = [
      ...(tasteIntelligence?.avoidedGenres || []),
      ...(tasteIntelligence?.avoidedTropes || []),
    ];
    const notMyTypeSet = new Set(tasteIntelligence?.feedbackNotMyTypeIds || []);
    const lovedSet = new Set(tasteIntelligence?.feedbackLovedIds || []);

    for (const item of unWatchedCandidates) {
      // Strict hard filter: minRating assertion
      if (mergedFilters.minRating && mergedFilters.minRating > 0) {
        const candidateRating = getTenPointRating(item);
        if (candidateRating < mergedFilters.minRating) {
          continue;
        }
      }

      let score = 55; // Base neutral calibration

      // A. Genre Relevance (up to +20 points)
      const primaryGenres = tasteIntelligence?.primaryGenres || [];
      const genreMatches = item.genres.filter((g) => primaryGenres.includes(g));
      score += Math.min(20, genreMatches.length * 8);

      // B. Theme Relevance (up to +15 points)
      const matchedThemes = (item.themes || []).filter((t) =>
        userThemes.some((ut) => ut.toLowerCase() === t.toLowerCase() || t.toLowerCase().includes(ut.toLowerCase()))
      );
      score += Math.min(15, matchedThemes.length * 6);

      // C. Storytelling Trait Alignment (up to +15 points)
      const matchedTraits = (item.storytellingPreferences || []).filter((tr) =>
        userTraits.some((ut) => ut.toLowerCase() === tr.toLowerCase() || tr.toLowerCase().includes(ut.toLowerCase()))
      );
      score += Math.min(15, matchedTraits.length * 5);

      // D. Critical Rating / Quality (up to +15 points)
      const voteAvg = getTenPointRating(item) || 7.0;
      if (voteAvg >= 8.2) score += 15;
      else if (voteAvg >= 7.6) score += 10;
      else if (voteAvg >= 7.0) score += 5;
      else if (voteAvg < 6.0) score -= 15;

      // E. Language & Country Precision (up to +10 points)
      if (filters.language && filters.language !== "all") {
        if (item.language.toLowerCase() === filters.language.toLowerCase()) score += 8;
      }
      if (filters.country && filters.country !== "all") {
        if (item.country.toUpperCase() === filters.country.toUpperCase()) score += 8;
      }

      // F. Avoided Tropes & Negative Preferences (penalties)
      const hasAvoidedGenre = item.genres.some((g) =>
        userAvoided.some((a) => a.toLowerCase() === g.toLowerCase())
      );
      if (hasAvoidedGenre) score -= 30;

      // G. Feedback History
      if (notMyTypeSet.has(item.id)) score -= 35;
      if (lovedSet.has(item.id)) score += 15;

      // Clamp score between 40 and 99
      const finalScore = Math.max(42, Math.min(99, Math.round(score)));

      scoredCandidates.push({
        item,
        score: finalScore,
        matchedThemes,
        matchedTraits,
      });
    }

    // Sort by descending match score
    scoredCandidates.sort((a, b) => b.score - a.score);

    // Limit to top 16 recommendations for the batch
    const topBatch = scoredCandidates.slice(0, 16);

    // 5. Generate Grounded Explanations (Dual AI with fallback)
    const results: RecommendationResult[] = await Promise.all(
      topBatch.map(async ({ item, score, matchedThemes, matchedTraits }) => {
        const explanation = await aiService.explainRecommendation(
          item,
          userThemes,
          userTraits,
          detectedIntent?.explanation
        );

        return {
          media: item,
          matchScore: score,
          whyItMatches: explanation.whyItMatches,
          potentialMismatch: explanation.potentialMismatch,
          matchedThemes,
          matchedTraits,
          isRewatch: Boolean(filters.rewatchMode),
          provenance: "catalogue_discover",
        };
      })
    );

    return {
      results,
      page: filters.page || 1,
      totalPages: discoverRes?.total_pages || 1,
      totalResults: discoverRes?.total_results || results.length,
      mediaType,
      activeFilters: {
        language: mergedFilters.language,
        country: mergedFilters.country,
        genreIds: mergedFilters.genreIds,
        yearMin: mergedFilters.yearMin,
        yearMax: mergedFilters.yearMax,
        hiddenGemsOnly: mergedFilters.hiddenGemsOnly,
        rewatchMode: mergedFilters.rewatchMode,
      },
      detectedIntent,
      stats: {
        candidatesRetrieved: candidatesRetrievedCount,
        watchedExcluded: watchedExcludedCount,
        finalReturned: results.length,
      },
    };
  }
}
