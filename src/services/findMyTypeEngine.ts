import { MediaItem, MediaType } from "@/types";
import { fetchFromTMDB, normalizeTMDBMovie, normalizeTMDBTV, TMDBMovieDTO, TMDBTVShowDTO } from "./tmdb";
import { FindMyTypeFilters, MOOD_SEMANTIC_SPECS, buildTMDBDiscoverParams } from "./mediaFilters";
import { WatchedExclusionEngine, UserViewingHistory } from "./watchedExclusion";
import { aiService, ParsedDiscoveryIntent } from "./aiProvider";
import { mediaMatchKey } from "@/lib/mediaIdentity";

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

export class RecommendationCatalogueUnavailable extends Error {}

import { compilePlotFilter } from "./plotFilter";

export class FindMyTypeEngine {
  /**
   * Main recommendation pipeline execution
   */
  public static async execute(
    filters: FindMyTypeFilters,
    viewingHistory: UserViewingHistory = {},
    tasteIntelligence?: UserTasteIntelligence,
    accountExclusion?: WatchedExclusionEngine
  ): Promise<FindMyTypeResponse> {
    const mediaType = filters.mediaType;

    // 1. Natural Language Interpretation (Gemini -> Groq -> Deterministic)
    let detectedIntent: ParsedDiscoveryIntent | undefined = undefined;
    const mergedFilters: FindMyTypeFilters = { ...filters };

    if (filters.naturalQuery && filters.naturalQuery.trim().length > 2) {
      const q = filters.naturalQuery.trim();
      detectedIntent = await aiService.parseQuery(q, mediaType);

      // Avoid locking language/country when user explicitly says "not necessarily Korean" / "outside India"
      const negatedOrigin = /\b(?:not necessarily|doesn'?t have to be|need not be|outside)\s+(?:korean|japanese|indian|hindi|french|spanish|american|british)\b/i.test(q);

      // Merge interpreted filters ONLY where user did not explicitly set them
      if (!mergedFilters.language && detectedIntent.languageCode && !negatedOrigin) {
        mergedFilters.language = detectedIntent.languageCode;
      }
      if (!mergedFilters.country && detectedIntent.countryCode && !negatedOrigin) {
        mergedFilters.country = detectedIntent.countryCode;
      }
      if ((!mergedFilters.genreIds || mergedFilters.genreIds.length === 0) && !mergedFilters.genreId) {
        if (detectedIntent.primaryGenreIds.length > 0) {
          mergedFilters.genreIds = detectedIntent.primaryGenreIds;
        }
      }
      const intentYearMin = detectedIntent.yearMin ?? detectedIntent.yearRange?.min;
      const intentYearMax = detectedIntent.yearMax ?? detectedIntent.yearRange?.max;
      if (intentYearMin && !mergedFilters.yearMin) {
        mergedFilters.yearMin = intentYearMin;
      }
      if (intentYearMax && !mergedFilters.yearMax) {
        mergedFilters.yearMax = intentYearMax;
      }
      if (
        !mergedFilters.runtimeCategory &&
        (detectedIntent.runtimePreference === "short" || /\b(under\s+(?:2|two)\s+hours?|under\s+120\s+min)\b/i.test(q))
      ) {
        mergedFilters.runtimeCategory = "short";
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
    const activeGenreIds = new Set([
      ...(mergedFilters.genreIds || []),
      ...(mergedFilters.genreId ? [mergedFilters.genreId] : []),
    ]);
    const excludedGenreIds = new Set(detectedIntent?.excludedGenreIds || []);
    const country = mergedFilters.country && mergedFilters.country !== "all"
      ? mergedFilters.country.trim().toUpperCase()
      : undefined;
    const hasRuntimeFilter = !isTV && Boolean(mergedFilters.runtimeCategory && mergedFilters.runtimeCategory !== "any");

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
    const meetsCatalogueFilters = (item: MediaItem, raw: TMDBMovieDTO & TMDBTVShowDTO) => {
      if (item.type !== mediaType || !item.posterUrl || !meetsRatingBounds(item)) return false;
      const language = mergedFilters.language?.trim().toLowerCase();
      if (language && language !== "all" && raw.original_language !== language) return false;
      const genres = raw.genre_ids ?? raw.genres?.map((genre) => genre.id) ?? [];
      if ([...activeGenreIds].some((id) => !genres.includes(id))) return false;
      if (excludedGenreIds.size > 0 && genres.some((id) => excludedGenreIds.has(id))) return false;
      if (mergedFilters.yearMin && (!item.releaseYear || item.releaseYear < mergedFilters.yearMin)) return false;
      if (mergedFilters.yearMax && (!item.releaseYear || item.releaseYear > mergedFilters.yearMax)) return false;
      const origins = raw.origin_country?.length
        ? raw.origin_country
        : raw.production_countries?.map((entry) => entry.iso_3166_1);
      if (country && origins?.length && !origins.includes(country)) return false;
      if (mergedFilters.hiddenGemsOnly && (raw.vote_count < 80 || raw.vote_count > 1500)) return false;
      if (hasRuntimeFilter && raw.runtime) {
        if (raw.runtime < Number(tmdbParams["with_runtime.gte"] ?? 0)) return false;
        if (raw.runtime > Number(tmdbParams["with_runtime.lte"] ?? Infinity)) return false;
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

    // If user didn't manually specify a genre, prioritize specific taste genres (Thriller/Crime/Mystery) over broad Drama
    if (!tmdbParams["with_genres"] && tasteIntelligence?.primaryGenres?.length) {
      const specificGenres = tasteIntelligence.primaryGenres.filter(
        (g) => g.toLowerCase() !== "drama"
      );
      const orderedGenres =
        specificGenres.length >= 2
          ? specificGenres
          : tasteIntelligence.primaryGenres;
      const tasteGenreIds = orderedGenres
        .map((g) => GENRE_NAME_TO_ID[g.toLowerCase()])
        .filter((id): id is number => Boolean(id))
        .slice(0, 2);
      if (tasteGenreIds.length > 0) {
        tmdbParams["with_genres"] = tasteGenreIds.join("|");
        if (!filters.sortBy && !filters.hiddenGemsOnly) {
          tmdbParams["sort_by"] = "vote_average.desc";
          tmdbParams["vote_average.gte"] = Math.max(Number(tmdbParams["vote_average.gte"] || 0), 7.2);
          tmdbParams["vote_count.gte"] = Math.max(
            Number(tmdbParams["vote_count.gte"] || 0),
            filters.language || filters.country ? 120 : 300
          );
        }
      }
    }

    const discoverRes = await fetchFromTMDB<{
      results: (TMDBMovieDTO & TMDBTVShowDTO)[];
      total_pages?: number;
      total_results?: number;
    }>(endpoint, tmdbParams, 1800);
    if (!discoverRes) throw new RecommendationCatalogueUnavailable("TMDB catalogue unavailable");

    const rawResults = discoverRes?.results || [];
    for (const raw of rawResults) {
      const item = isTV ? normalizeTMDBTV(raw as TMDBTVShowDTO) : normalizeTMDBMovie(raw as TMDBMovieDTO);
      if (meetsCatalogueFilters(item, raw)) {
        candidatesMap.set(item.id, item);
      }
    }

    // 2b. Secondary Discover Queries (Up to 2 extra pages if candidate pool is under 40)
    let extraPage = (Number(tmdbParams.page) || 1) + 1;
    while (candidatesMap.size < 40 && extraPage <= Math.min(discoverRes?.total_pages ?? 0, (Number(tmdbParams.page) || 1) + 2)) {
      const nextParams = { ...tmdbParams, page: extraPage };
      const nextRes = await fetchFromTMDB<{ results: (TMDBMovieDTO & TMDBTVShowDTO)[] }>(
        endpoint,
        nextParams,
        1800
      );
      const nextRows = nextRes?.results || [];
      if (nextRows.length === 0) break;
      for (const raw of nextRows) {
        const item = isTV ? normalizeTMDBTV(raw as TMDBTVShowDTO) : normalizeTMDBMovie(raw as TMDBMovieDTO);
        if (meetsCatalogueFilters(item, raw)) {
          candidatesMap.set(item.id, item);
        }
      }
      extraPage += 1;
    }

    // 2c. Anchor-Based & Title-Reference Candidate Retrieval
    const anchorProvenanceMap = new Map<string, string>();
    const titleRefExcludeIds = new Set<string>();

    const titleRefMatch = filters.naturalQuery?.match(
      /(?:similar to|movies? like|shows? like|series like|something like|after)\s+([A-Za-z0-9\s:'-]{2,45}?)(?:\s+but\b|\s+without\b|\s+outside\b|$)/i
    );
    if (titleRefMatch?.[1]) {
      const refQuery = titleRefMatch[1].trim();
      const searchEndpoint = isTV ? "/search/tv" : "/search/movie";
      const searchRes = await fetchFromTMDB<{ results: (TMDBMovieDTO & TMDBTVShowDTO)[] }>(
        searchEndpoint,
        { query: refQuery, page: 1 },
        3600
      );
      const refRaw = searchRes?.results?.[0];
      if (refRaw?.id) {
        const refItem = isTV ? normalizeTMDBTV(refRaw as TMDBTVShowDTO) : normalizeTMDBMovie(refRaw as TMDBMovieDTO);
        titleRefExcludeIds.add(refItem.id);
        const [recRes, simRes] = await Promise.all([
          fetchFromTMDB<{ results: (TMDBMovieDTO & TMDBTVShowDTO)[] }>(
            isTV ? `/tv/${refRaw.id}/recommendations` : `/movie/${refRaw.id}/recommendations`,
            { page: 1 },
            3600
          ),
          fetchFromTMDB<{ results: (TMDBMovieDTO & TMDBTVShowDTO)[] }>(
            isTV ? `/tv/${refRaw.id}/similar` : `/movie/${refRaw.id}/similar`,
            { page: 1 },
            3600
          ),
        ]);
        for (const raw of [...(recRes?.results || []).slice(0, 12), ...(simRes?.results || []).slice(0, 8)]) {
          const item = isTV ? normalizeTMDBTV(raw as TMDBTVShowDTO) : normalizeTMDBMovie(raw as TMDBMovieDTO);
          if (item.id !== refItem.id && meetsCatalogueFilters(item, raw)) {
            candidatesMap.set(item.id, item);
            if (!anchorProvenanceMap.has(item.id)) {
              anchorProvenanceMap.set(item.id, refItem.title);
            }
          }
        }
      }
    }

    if (
      !country && !hasRuntimeFilter &&
      tasteIntelligence?.tasteAnchors &&
      tasteIntelligence.tasteAnchors.length > 0
    ) {
      const matchingAnchors = tasteIntelligence.tasteAnchors
        .filter((a) => a.type === mediaType && a.tmdbId)
        .slice(0, 4);
      const anchorPage = Math.max(1, Math.min(3, filters.page || 1));

      await Promise.all(
        matchingAnchors.map(async (anchor) => {
          const recEndpoint = isTV
            ? `/tv/${anchor.tmdbId}/recommendations`
            : `/movie/${anchor.tmdbId}/recommendations`;
          const recRes = await fetchFromTMDB<{ results: (TMDBMovieDTO & TMDBTVShowDTO)[] }>(
            recEndpoint,
            { page: anchorPage },
            3600
          );
          for (const raw of (recRes?.results || []).slice(0, 10)) {
            const item = isTV ? normalizeTMDBTV(raw as TMDBTVShowDTO) : normalizeTMDBMovie(raw as TMDBMovieDTO);
            if (meetsCatalogueFilters(item, raw)) {
              candidatesMap.set(item.id, item);
              if (!anchorProvenanceMap.has(item.id)) {
                anchorProvenanceMap.set(item.id, anchor.title);
              }
            }
          }
          if (anchorPage === 1) {
            const simEndpoint = isTV ? `/tv/${anchor.tmdbId}/similar` : `/movie/${anchor.tmdbId}/similar`;
            const similarRes = await fetchFromTMDB<{ results: (TMDBMovieDTO & TMDBTVShowDTO)[] }>(
              simEndpoint,
              { page: 1 },
              3600
            );
            for (const raw of (similarRes?.results || []).slice(0, 6)) {
              const item = isTV ? normalizeTMDBTV(raw as TMDBTVShowDTO) : normalizeTMDBMovie(raw as TMDBMovieDTO);
              if (meetsCatalogueFilters(item, raw)) {
                candidatesMap.set(item.id, item);
                if (!anchorProvenanceMap.has(item.id)) {
                  anchorProvenanceMap.set(item.id, anchor.title);
                }
              }
            }
          }
        })
      );
    }

    const allCandidates = Array.from(candidatesMap.values());
    const candidatesRetrievedCount = allCandidates.length;

    // 3. Strict Watched-Content Exclusion + Session Pagination Deduplication
    const exclusionEngine = new WatchedExclusionEngine(viewingHistory);
    const sessionExcludeSet = new Set([...(filters.excludeIds || []), ...titleRefExcludeIds]);
    const unWatchedCandidates = exclusionEngine
      .filterCandidates(allCandidates, Boolean(filters.rewatchMode))
      .filter(item => filters.rewatchMode || !accountExclusion?.isWatched(item))
      .filter((item) => !sessionExcludeSet.has(item.id));
    const watchedExcludedCount = candidatesRetrievedCount - unWatchedCandidates.length;

    // 4. Personal Relevance Scoring
    const scoredCandidates: Array<{
      item: MediaItem;
      score: number;
      matchedThemes: string[];
      matchedTraits: string[];
      matchedPlotTopic?: string;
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
    const normalizeFeedbackId = (id: string) => mediaMatchKey(id.replace(/^tmdb:(movie|tv):/, "tmdb-$1-"));
    const notMyTypeSet = new Set((tasteIntelligence?.feedbackNotMyTypeIds || []).map(normalizeFeedbackId));
    const lovedSet = new Set((tasteIntelligence?.feedbackLovedIds || []).map(normalizeFeedbackId));
    const plotFilter = compilePlotFilter(filters.naturalQuery ?? "");

    for (const item of unWatchedCandidates) {
      const itemKey = mediaMatchKey(item.id, item.type, item.tmdbId);
      if (notMyTypeSet.has(itemKey)) continue;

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
      if (voteAvg >= 8.2) score += 8;
      else if (voteAvg >= 7.6) score += 5;
      else if (voteAvg >= 7.0) score += 3;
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

      // F0. Semantic Mood Filter Enforcement & Boost
      const moodSpec = filters.mood ? MOOD_SEMANTIC_SPECS[filters.mood] : undefined;
      if (moodSpec) {
        const violatesMoodExclusion = item.genres.some((g) =>
          moodSpec.excludedGenres.some((eg) => eg.toLowerCase() === g.toLowerCase())
        );
        if (violatesMoodExclusion) continue;
        if (moodSpec.synopsisBoost.test(item.synopsis || "")) {
          score += 18;
        }
        const moodGenreOverlap = item.genres.filter((g) =>
          moodSpec.preferredGenres.some((pg) => pg.toLowerCase() === g.toLowerCase())
        ).length;
        score += moodGenreOverlap * 6;
      }

      // Reject unsupported explicit mature/scene-level natural-language queries rather than returning unrelated filler
      if (
        filters.naturalQuery &&
        /\b(explicit sex|porn|erotic scenes?|nude scenes?|graphic nudity)\b/i.test(filters.naturalQuery)
      ) {
        continue;
      }

      // F. Avoided Tropes & Negative Preferences (penalties)
      const hasAvoidedGenre = item.genres.some((g) =>
        userAvoided.some((a) => a.toLowerCase() === g.toLowerCase())
      );
      if (hasAvoidedGenre) score -= 35;

      // Penalize historical/war epics if user's profile is psychological/crime and they didn't ask for War/History
      if (
        activeGenreIds.size === 0 &&
        item.genres.some((g) => g === "War" || g === "History") &&
        !(tasteIntelligence?.primaryGenres || []).some((g) => g === "War" || g === "History") &&
        !/\b(war|history|historical|medieval|battle)\b/i.test(filters.naturalQuery || "")
      ) {
        score -= 22;
      }

      // Penalize unrelated Family/Animation when user did not ask for them and prefers dark/psychological genres
      const prefersDark = (tasteIntelligence?.primaryGenres || []).some((g) =>
        ["thriller", "crime", "mystery", "horror"].includes(g.toLowerCase())
      );
      if (
        prefersDark &&
        activeGenreIds.size === 0 &&
        item.genres.some((g) => g === "Family" || g === "Animation") &&
        !(tasteIntelligence?.primaryGenres || []).some((g) => g === "Animation" || g === "Family")
      ) {
        score -= 25;
      }

      // G. Feedback & Anchor Provenance Boost
      if (lovedSet.has(itemKey)) score += 15;
      if (anchorProvenanceMap.has(item.id)) score += 16;
      const matchedPlotTopic = plotFilter(item.synopsis);
      if (matchedPlotTopic === null) continue;
      if (matchedPlotTopic) score += 18;

      const finalScore = Math.round(score);

      scoredCandidates.push({
        item,
        score: finalScore,
        matchedThemes,
        matchedTraits,
        matchedPlotTopic,
      });
    }

    // Sort by descending match score
    scoredCandidates.sort((a, b) =>
      Number(Boolean(b.matchedPlotTopic)) - Number(Boolean(a.matchedPlotTopic)) || b.score - a.score
    );

    const hasStrongEvidence =
      tasteIntelligence?.evidenceStrength === "strong" ||
      tasteIntelligence?.evidenceStrength === "moderate";

    // Quality threshold: keep genuinely relevant candidates (up to 20 unique items; never pad with irrelevant titles)
    const qualityFiltered = hasStrongEvidence
      ? scoredCandidates.filter((c) => c.score >= 48)
      : scoredCandidates;

    // Stage E: Diversity-aware selection (avoid franchise/single-anchor monotony in top 10)
    const diverseSelected: typeof qualityFiltered = [];
    const deferred: typeof qualityFiltered = [];
    const franchiseCounts = new Map<string, number>();
    const anchorCounts = new Map<string, number>();

    for (const cand of qualityFiltered) {
      if (diverseSelected.length >= 20) break;
      const stem = cand.item.title.toLowerCase().split(/[:\-—]/)[0].trim().split(/\s+/).slice(0, 2).join(" ");
      const anchorKey = anchorProvenanceMap.get(cand.item.id);
      const stemCount = franchiseCounts.get(stem) || 0;
      const aCount = anchorKey ? (anchorCounts.get(anchorKey) || 0) : 0;

      if (diverseSelected.length < 10 && (stemCount >= 2 || (anchorKey && aCount >= 4))) {
        deferred.push(cand);
        continue;
      }
      franchiseCounts.set(stem, stemCount + 1);
      if (anchorKey) anchorCounts.set(anchorKey, aCount + 1);
      diverseSelected.push(cand);
    }
    const topBatch = [...diverseSelected, ...deferred].slice(0, 20);

    // 5. Generate Grounded Explanations (Dual AI with fallback)
    const results: RecommendationResult[] = await Promise.all(
      topBatch.map(async ({ item, score, matchedThemes, matchedTraits, matchedPlotTopic }) => {
        const evidenceBasis: string[] = [];
        const matchedGenres = item.genres.filter((g) =>
          (tasteIntelligence?.primaryGenres || []).includes(g)
        );
        if (matchedGenres.length > 0) {
          evidenceBasis.push(matchedGenres.slice(0, 2).join(" & "));
        }
        if (
          item.country &&
          (tasteIntelligence?.preferredCountries || []).some(
            (c) => c.toLowerCase() === item.country.toLowerCase()
          )
        ) {
          evidenceBasis.push(`${item.country} cinema`);
        }
        if (
          item.director &&
          (tasteIntelligence?.favoriteDirectors || []).some(
            (d) => d.toLowerCase() === item.director!.toLowerCase()
          )
        ) {
          evidenceBasis.push(`Directed by ${item.director}`);
        }
        if (matchedThemes.length > 0) {
          evidenceBasis.push(matchedThemes.slice(0, 2).join(", "));
        }

        const rawAnchorTitle = anchorProvenanceMap.get(item.id);
        const matchedAnchorTitle =
          rawAnchorTitle && !/^(Favourite|Series)\s+#\d+$/i.test(rawAnchorTitle)
            ? rawAnchorTitle
            : undefined;
        const evidenceSample = (tasteIntelligence?.evidenceTitles || [])
          .filter((t) => Boolean(t) && !/^(Favourite|Series)\s+#\d+$/i.test(t))
          .slice(0, 2);
        const moodSpecForExplain = filters.mood ? MOOD_SEMANTIC_SPECS[filters.mood] : undefined;

        let whyItMatches =
          "Acclaimed catalogue pick — rate a few favourites to personalize your matches.";
        if (matchedPlotTopic) {
          whyItMatches = `The synopsis points to a ${matchedPlotTopic}, matching what you asked for.`;
        } else if (moodSpecForExplain && matchedThemes.length > 0) {
          whyItMatches = `Fits your ${moodSpecForExplain.label} mood with ${matchedThemes.slice(0, 2).join(" & ")} themes.`;
        } else if (matchedThemes.length > 0 && matchedAnchorTitle) {
          whyItMatches = `Matches your preference for ${matchedThemes.slice(0, 2).join(" & ")}, sharing thematic DNA with ${matchedAnchorTitle}.`;
        } else if (matchedAnchorTitle && matchedTraits.length > 0) {
          whyItMatches = `Aligned with your interest in ${matchedTraits.slice(0, 2).join(" & ")} storytelling (${matchedAnchorTitle}).`;
        } else if (matchedAnchorTitle && evidenceBasis.length > 0) {
          whyItMatches = `Shares ${evidenceBasis.slice(0, 2).join(" · ")} sensibilities with ${matchedAnchorTitle}.`;
        } else if (evidenceBasis.length > 0 && evidenceSample.length > 0) {
          whyItMatches = `${evidenceBasis.slice(0, 2).join(" · ")} — aligned with your ratings for ${evidenceSample.join(" & ")}.`;
        } else if (evidenceBasis.length > 0) {
          whyItMatches = `Matches your ${evidenceBasis.slice(0, 2).join(" · ")} taste profile.`;
        } else if (moodSpecForExplain) {
          whyItMatches = `Selected for your ${moodSpecForExplain.label} mood (${item.genres.slice(0, 2).join(", ")}).`;
        } else if (filters.naturalQuery?.trim()) {
          whyItMatches = `Catalogue match based on the available filters (${item.genres.slice(0, 2).join(", ") || mediaType.toUpperCase()}).`;
        }

        const alignmentLabel: RecommendationResult["alignmentLabel"] =
          hasStrongEvidence && score >= 76 && (evidenceBasis.length >= 2 || Boolean(matchedAnchorTitle))
            ? "Strong Taste Match"
            : score >= 64 && (evidenceBasis.length >= 1 || Boolean(matchedAnchorTitle))
            ? "Good Taste Match"
            : "Exploratory Match";

        return {
          media: item,
          matchScore: Math.max(35, Math.min(98, score)),
          alignmentLabel,
          evidenceBasis,
          whyItMatches,
          matchedThemes,
          matchedTraits,
          isRewatch: Boolean(filters.rewatchMode),
          provenance: matchedAnchorTitle ? "similar_anchor" : "catalogue_discover",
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
