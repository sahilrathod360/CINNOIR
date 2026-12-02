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
  preferredCountries?: string[];
  preferredLanguages?: string[];
  favoriteDirectors?: string[];
  favoriteActors?: string[];
  evidenceTitles?: string[];
  evidenceStrength?: "insufficient" | "emerging" | "moderate" | "strong";
  tasteAnchors?: TasteAnchor[];
  dislikedTitles?: string[];
  feedbackLovedIds?: string[];
  feedbackInterestedIds?: string[];
  feedbackNotMyTypeIds?: string[];
}

export interface RecommendationResult {
  media: MediaItem;
  matchScore: number; // Internal ranking score (not shown as a fabricated percentage)
  alignmentLabel: "Strong Taste Match" | "Good Taste Match" | "Exploratory Match";
  evidenceBasis: string[];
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

    const meetsRatingBounds = (item: MediaItem) => {
      const rating = getTenPointRating(item);
      if (mergedFilters.minRating && mergedFilters.minRating > 0 && rating < mergedFilters.minRating) {
        return false;
      }
      if (mergedFilters.maxRating && mergedFilters.maxRating > 0 && rating > mergedFilters.maxRating) {
        return false;
      }
      return true;
    };

    // Map common genre names to TMDB genre IDs for taste-guided discovery when no explicit genre is selected
    const GENRE_NAME_TO_ID: Record<string, number> = isTV
      ? {
          "action & adventure": 10759,
          animation: 16,
          comedy: 35,
          crime: 80,
          documentary: 99,
          drama: 18,
          family: 10751,
          mystery: 9648,
          "sci-fi & fantasy": 10765,
          "war & politics": 10768,
        }
      : {
          action: 28,
          adventure: 12,
          animation: 16,
          comedy: 35,
          crime: 80,
          documentary: 99,
          drama: 18,
          family: 10751,
          fantasy: 14,
          history: 36,
          horror: 27,
          mystery: 9648,
          romance: 10749,
          "science fiction": 878,
          "sci-fi": 878,
          thriller: 53,
          war: 10752,
        };

    // If user didn't manually specify a genre, inject their top real taste genre for TMDB candidate retrieval
    if (!tmdbParams["with_genres"] && tasteIntelligence?.primaryGenres?.length) {
      const tasteGenreIds = tasteIntelligence.primaryGenres
        .map((g) => GENRE_NAME_TO_ID[g.toLowerCase()])
        .filter((id): id is number => Boolean(id))
        .slice(0, 2);
      if (tasteGenreIds.length > 0) {
        tmdbParams["with_genres"] = tasteGenreIds.join("|");
        if (!filters.sortBy && !filters.hiddenGemsOnly) {
          tmdbParams["sort_by"] = "vote_average.desc";
          tmdbParams["vote_count.gte"] = Math.max(Number(tmdbParams["vote_count.gte"] || 0), 250);
        }
      }
    }

    const discoverRes = await fetchFromTMDB<{
      results: (TMDBMovieDTO & TMDBTVShowDTO)[];
      total_pages?: number;
      total_results?: number;
    }>(endpoint, tmdbParams, 1800);

    const rawResults = discoverRes?.results || [];
    for (const raw of rawResults) {
      const item = isTV ? normalizeTMDBTV(raw as TMDBTVShowDTO) : normalizeTMDBMovie(raw as TMDBMovieDTO);
      if (item.type === mediaType && item.posterUrl && meetsRatingBounds(item)) {
        candidatesMap.set(item.id, item);
      }
    }

    // 2b. Secondary Discover Query (Next page if candidate pool is under 25)
    if (candidatesMap.size < 25) {
      const nextParams = { ...tmdbParams, page: (Number(tmdbParams.page) || 1) + 1 };
      const nextRes = await fetchFromTMDB<{ results: (TMDBMovieDTO & TMDBTVShowDTO)[] }>(
        endpoint,
        nextParams,
        1800
      );
      for (const raw of nextRes?.results || []) {
        const item = isTV ? normalizeTMDBTV(raw as TMDBTVShowDTO) : normalizeTMDBMovie(raw as TMDBMovieDTO);
        if (item.type === mediaType && item.posterUrl && meetsRatingBounds(item)) {
          candidatesMap.set(item.id, item);
        }
      }
    }

    // 2c. Anchor-Based Candidate Retrieval (page 1 only, respecting active language/genre/year/country filters)
    const activeGenreIds = new Set<number>([
      ...(mergedFilters.genreIds || []),
      ...(mergedFilters.genreId ? [mergedFilters.genreId] : []),
    ]);
    const meetsAnchorFilters = (item: MediaItem, raw: TMDBMovieDTO & TMDBTVShowDTO): boolean => {
      if (item.type !== mediaType || !item.posterUrl || !meetsRatingBounds(item)) return false;
      if (mergedFilters.language && mergedFilters.language !== "all") {
        if (item.language.toLowerCase() !== mergedFilters.language.toLowerCase()) return false;
      }
      if (activeGenreIds.size > 0) {
        const rawGenreIds = raw.genre_ids || [];
        if (!Array.from(activeGenreIds).some((gid) => rawGenreIds.includes(gid))) return false;
      }
      if (mergedFilters.yearMin && item.releaseYear && item.releaseYear < mergedFilters.yearMin) return false;
      if (mergedFilters.yearMax && item.releaseYear && item.releaseYear > mergedFilters.yearMax) return false;
      return true;
    };

    const hasCountryFilter = Boolean(mergedFilters.country && mergedFilters.country !== "all");
    if (
      (filters.page || 1) === 1 &&
      !hasCountryFilter &&
      tasteIntelligence?.tasteAnchors &&
      tasteIntelligence.tasteAnchors.length > 0
    ) {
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
          if (meetsAnchorFilters(item, raw)) {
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

      // E. Language & Country Precision (explicit filter + demonstrated user affinity)
      const prefLangs = (tasteIntelligence?.preferredLanguages || []).map((l) => l.toLowerCase());
      const prefCountries = (tasteIntelligence?.preferredCountries || []).map((c) => c.toLowerCase());
      if (filters.language && filters.language !== "all") {
        if (item.language.toLowerCase() === filters.language.toLowerCase()) score += 8;
      } else if (item.language && prefLangs.includes(item.language.toLowerCase())) {
        score += 6;
      }
      if (filters.country && filters.country !== "all") {
        if (item.country.toUpperCase() === filters.country.toUpperCase()) score += 8;
      } else if (item.country && prefCountries.includes(item.country.toLowerCase())) {
        score += 6;
      }

      // E2. Director / Actor Affinity
      const favDirs = (tasteIntelligence?.favoriteDirectors || []).map((d) => d.toLowerCase());
      if (item.director && favDirs.includes(item.director.toLowerCase())) {
        score += 12;
      }

      // F. Avoided Tropes & Negative Preferences (penalties)
      const hasAvoidedGenre = item.genres.some((g) =>
        userAvoided.some((a) => a.toLowerCase() === g.toLowerCase())
      );
      if (hasAvoidedGenre) score -= 35;

      // G. Feedback History
      if (notMyTypeSet.has(item.id)) score -= 40;
      if (lovedSet.has(item.id)) score += 15;

      const finalScore = Math.max(35, Math.min(98, Math.round(score)));

      scoredCandidates.push({
        item,
        score: finalScore,
        matchedThemes,
        matchedTraits,
      });
    }

    // Sort by descending match score
    scoredCandidates.sort((a, b) => b.score - a.score);

    const hasStrongEvidence =
      tasteIntelligence?.evidenceStrength === "strong" ||
      tasteIntelligence?.evidenceStrength === "moderate";

    // Quality threshold: keep genuinely relevant candidates (or top 12 if user applied strict filters)
    const qualityFiltered = hasStrongEvidence
      ? scoredCandidates.filter((c) => c.score >= 58)
      : scoredCandidates;
    const topBatch = (qualityFiltered.length > 0 ? qualityFiltered : scoredCandidates).slice(0, 12);

    // 5. Generate Grounded Explanations (Dual AI with fallback)
    const results: RecommendationResult[] = await Promise.all(
      topBatch.map(async ({ item, score, matchedThemes, matchedTraits }) => {
        const explanation = await aiService.explainRecommendation(
          item,
          userThemes,
          userTraits,
          detectedIntent?.explanation
        );

        const evidenceBasis: string[] = [];
        const matchedGenres = item.genres.filter((g) =>
          (tasteIntelligence?.primaryGenres || []).includes(g)
        );
        if (matchedGenres.length > 0) {
          evidenceBasis.push(`Genres: ${matchedGenres.slice(0, 2).join(", ")}`);
        }
        if (
          item.country &&
          (tasteIntelligence?.preferredCountries || []).some(
            (c) => c.toLowerCase() === item.country.toLowerCase()
          )
        ) {
          evidenceBasis.push(`Origin: ${item.country}`);
        }
        if (
          item.director &&
          (tasteIntelligence?.favoriteDirectors || []).some(
            (d) => d.toLowerCase() === item.director!.toLowerCase()
          )
        ) {
          evidenceBasis.push(`Director: ${item.director}`);
        }
        if (tasteIntelligence?.evidenceTitles && tasteIntelligence.evidenceTitles.length > 0) {
          evidenceBasis.push(`Ref: ${tasteIntelligence.evidenceTitles.slice(0, 2).join(", ")}`);
        }

        const alignmentLabel: RecommendationResult["alignmentLabel"] =
          hasStrongEvidence && score >= 78
            ? "Strong Taste Match"
            : score >= 64
            ? "Good Taste Match"
            : "Exploratory Match";

        return {
          media: item,
          matchScore: score,
          alignmentLabel,
          evidenceBasis,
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
