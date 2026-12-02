import { MediaItem, TasteProfile, StarRatingValue } from "@/types";
import { UserTasteIntelligence } from "./findMyTypeEngine";
import { buildTasteDNA2Output } from "./tasteDna2Builder";

export interface UserLibraryItem {
  id: string;
  userId: string;
  mediaId: string;
  tmdbId?: number;
  mediaType: "movie" | "tv";
  title: string;
  originalTitle?: string;
  releaseYear?: number;
  posterPath?: string;
  backdropPath?: string;
  genres: string[];
  country?: string;
  language?: string;
  directors?: string[];
  actors?: string[];
  overview?: string;
  isWatched: boolean;
  isLiked: boolean;
  isFavorite: boolean;
  inWatchlist: boolean;
  rating?: number; // 0.5 to 5.0
  watchedDate?: string;
  rewatch: boolean;
  reviewText?: string;
  letterboxdUri?: string;
  importSource: "letterboxd" | "manual" | "tmdb";
  createdAt?: string;
  updatedAt?: string;
}

export interface PairwiseChoice {
  id?: string;
  userId: string;
  itemAId: string;
  itemBId: string;
  chosenItemId: string;
  mediaType: "movie" | "tv";
  category?: string;
  chosenAt?: string;
}

export interface TasteEngineOutput {
  tasteProfile: TasteProfile;
  tasteIntelligence: UserTasteIntelligence;
  archetype: {
    title: string;
    subtitle: string;
    description: string;
    badge: string;
  };
  dominantTraits: Array<{ name: string; score: number; description: string }>;
  topThemes: string[];
  autoAnchors: Array<{
    id: string;
    title: string;
    year?: number;
    rating?: number;
    posterUrl?: string;
    type: "movie" | "tv";
    tmdbId?: number;
  }>;
}

export type EvidenceStrength = "insufficient" | "emerging" | "moderate" | "strong";

export interface TasteEvidenceTitle {
  mediaId: string;
  tmdbId?: number;
  mediaType: "movie" | "tv";
  title: string;
  releaseYear?: number;
  posterUrl?: string;
  userRating?: number;
  whySupports: string;
}

export interface TasteStructuredSection {
  id: string;
  number: number;
  title: string;
  pattern: string;
  observedBehaviour: string;
  calculatedStatistics: string;
  interpretation: string;
  evidenceStrength: "Limited" | "Moderate" | "Strong";
  evidenceTitles: TasteEvidenceTitle[];
}

export interface TasteDNA2Dimension {
  key: string;
  title: string;
  summary: string;
  evidenceStrength: EvidenceStrength;
  sources: string[];
}

export interface TasteDNA2Output extends TasteEngineOutput {
  evidence: {
    level: EvidenceStrength;
    totalSignals: number;
    ratedCount: number;
    movieRatedCount: number;
    tvRatedCount: number;
    watchedCount: number;
    reviewCount: number;
    letterboxdCount: number;
    thisOrThatCount: number;
    summary: string;
  };
  genreDistribution: Array<{
    genre: string;
    count: number;
    averageRating: number;
    sharePercent: number;
  }>;
  dimensions: TasteDNA2Dimension[];
  formatPreference: {
    movieCount: number;
    tvCount: number;
    movieSharePercent: number;
    tvSharePercent: number;
    label: string;
  };
  countryPreferences: Array<{ country: string; count: number; averageRating: number }>;
  languagePreferences: Array<{ language: string; count: number; averageRating: number }>;
  favoriteDirectors: Array<{ name: string; count: number; averageRating: number }>;
  favoriteActors: Array<{ name: string; count: number; averageRating: number }>;
  evolvingHistory: {
    available: boolean;
    summary: string;
    recentTopGenres: string[];
    earlierTopGenres: string[];
    recentAvgRating: number | null;
    earlierAvgRating: number | null;
  };
  explanations: Array<{
    conclusion: string;
    evidenceStrength: EvidenceStrength;
    sources: string[];
  }>;
  movieGenreDistribution: Array<{ genre: string; count: number; averageRating: number }>;
  tvGenreDistribution: Array<{ genre: string; count: number; averageRating: number }>;
  dislikedGenres: string[];
  highestRatedTitles: TasteEvidenceTitle[];
  structuredSections: TasteStructuredSection[];
}

export interface EnrichedTasteLibraryItem extends UserLibraryItem {
  country?: string;
  language?: string;
  directors?: string[];
  actors?: string[];
}

const TRAIT_TAXONOMY: Record<string, { description: string; associatedGenres: string[]; keywords: string[] }> = {
  "Psychological Depth": {
    description: "Deep exploration of fractured psyche, obsession, alienation, and subconscious motives.",
    associatedGenres: ["Psychological Thriller", "Thriller", "Mystery", "Drama"],
    keywords: ["psychological", "mind", "insanity", "paranoia", "memory", "guilt", "schizophrenia", "obsession"],
  },
  "Moral Ambiguity": {
    description: "Narratives where protagonists navigate complex ethical gray zones without simplistic moralizing.",
    associatedGenres: ["Crime", "Neo-Noir", "Film-Noir", "Thriller", "Drama"],
    keywords: ["corrupt", "antihero", "morality", "crime", "betrayal", "noir", "underworld", "cynical"],
  },
  "Labyrinthine Plotting": {
    description: "Complex non-linear structures, revelation twists, and intricate puzzle-box storytelling.",
    associatedGenres: ["Mystery", "Science Fiction", "Thriller"],
    keywords: ["twist", "puzzle", "time loop", "nonlinear", "conspiracy", "revelation", "labyrinth"],
  },
  "Atmospheric Dread": {
    description: "Tense mood, sensory cinematography, existential dread, and oppressive audio-visual landscapes.",
    associatedGenres: ["Horror", "Thriller", "Neo-Noir", "Drama"],
    keywords: ["dread", "rain", "claustrophobic", "night", "dark", "atmospheric", "eerie", "bleak"],
  },
  "Stylistic Auteurism": {
    description: "Signature visual mastery, deliberate camera kinetics, bold composition, and director singularity.",
    associatedGenres: ["Drama", "Action", "Crime", "Thriller"],
    keywords: ["cinematography", "auteur", "stylish", "visual", "composition", "score", "surreal"],
  },
  "Slow-Burn Contemplation": {
    description: "Patience rewarded with emotional crescendo, silence, rich pacing, and lingering resonance.",
    associatedGenres: ["Drama", "Mystery"],
    keywords: ["slow burn", "quiet", "contemplative", "meditative", "patience", "deliberate"],
  },
  "Visceral Impact": {
    description: "High-octane physical conflict, relentless momentum, razor-sharp editing, and raw tension.",
    associatedGenres: ["Action", "Crime", "Thriller"],
    keywords: ["visceral", "fight", "revenge", "kinetic", "brutal", "chase", "explosive", "adrenalin"],
  },
};

export class CentralTasteEngine {
  /**
   * Computes a unified taste profile from user's library items and pairwise choices
   */
  public static compute(
    libraryItems: UserLibraryItem[],
    pairwiseChoices: PairwiseChoice[] = [],
    options?: {
      preferredCountry?: string;
      preferredLanguage?: string;
      pacingPreference?: string;
    }
  ): TasteEngineOutput {
    const totalItems = libraryItems.length;
    const watchedItems = libraryItems.filter((i) => i.isWatched);
    const ratedItems = libraryItems.filter((i) => typeof i.rating === "number" && i.rating > 0);
    const favoriteItems = libraryItems.filter((i) => i.isFavorite);
    const likedItems = libraryItems.filter((i) => i.isLiked);

    // 1. Genre Statistics
    const genreStats: Record<string, { count: number; totalRating: number; weight: number }> = {};
    const traitScores: Record<string, number> = {
      "Psychological Depth": 40,
      "Moral Ambiguity": 40,
      "Labyrinthine Plotting": 35,
      "Atmospheric Dread": 35,
      "Stylistic Auteurism": 45,
      "Slow-Burn Contemplation": 30,
      "Visceral Impact": 35,
    };

    // 2. Process library items with mathematical weighting
    for (const item of libraryItems) {
      let weight = 1.0;
      const r = item.rating ?? 3.5;

      // Rating multiplier
      if (r >= 4.5) weight = 3.0; // 4.5 or 5.0 stars
      else if (r >= 4.0) weight = 2.0;
      else if (r >= 3.0) weight = 1.0;
      else if (r <= 2.0) weight = -2.0; // Penalty for low rating
      else weight = 0.5;

      // Bonus for favorites & likes
      if (item.isFavorite) weight += 2.5;
      if (item.isLiked) weight += 1.5;

      // Update genre weights
      for (const genre of item.genres || []) {
        if (!genreStats[genre]) {
          genreStats[genre] = { count: 0, totalRating: 0, weight: 0 };
        }
        genreStats[genre].count += 1;
        if (item.rating) genreStats[genre].totalRating += item.rating;
        genreStats[genre].weight += weight;
      }

      // Trait scoring based on reviews, genres, and title keywords
      const textToScan = `${item.title} ${item.overview || ""} ${item.reviewText || ""}`.toLowerCase();
      for (const [traitName, def] of Object.entries(TRAIT_TAXONOMY)) {
        let matchCount = 0;
        // Genre match
        if (item.genres && item.genres.some((g) => def.associatedGenres.includes(g))) {
          matchCount += 1;
        }
        // Keyword match in review or overview
        for (const kw of def.keywords) {
          if (textToScan.includes(kw)) matchCount += 1;
        }
        if (matchCount > 0) {
          traitScores[traitName] = (traitScores[traitName] || 0) + matchCount * (weight > 0 ? weight * 2 : weight);
        }
      }
    }

    // 3. Integrate Pairwise Choices (This or That)
    for (const choice of pairwiseChoices) {
      // Find matching items if in library
      const winner = libraryItems.find((i) => i.mediaId === choice.chosenItemId || i.id === choice.chosenItemId);
      const loserId = choice.chosenItemId === choice.itemAId ? choice.itemBId : choice.itemAId;
      const loser = libraryItems.find((i) => i.mediaId === loserId || i.id === loserId);

      if (winner) {
        for (const g of winner.genres || []) {
          if (genreStats[g]) genreStats[g].weight += 2;
        }
      }
      if (loser) {
        for (const g of loser.genres || []) {
          if (genreStats[g]) genreStats[g].weight = Math.max(0, genreStats[g].weight - 1);
        }
      }
    }

    // Normalize trait scores
    const maxTraitScore = Math.max(...Object.values(traitScores), 100);
    const dominantTraits = Object.entries(traitScores)
      .map(([name, raw]) => ({
        name,
        score: Math.min(100, Math.max(15, Math.round((raw / maxTraitScore) * 100))),
        description: TRAIT_TAXONOMY[name]?.description || "",
      }))
      .sort((a, b) => b.score - a.score);

    // 4. Derive Archetype
    const archetype = this.deriveArchetype(dominantTraits, genreStats, favoriteItems);

    // 5. Sorted Genres & Distribution
    const sortedGenres = Object.entries(genreStats)
      .map(([name, stat]) => ({
        name,
        count: stat.count,
        percentage: totalItems > 0 ? Math.round((stat.count / totalItems) * 100) : 0,
        averageRating: stat.count > 0 && stat.totalRating > 0 ? Number((stat.totalRating / stat.count).toFixed(1)) : 3.5,
        weight: stat.weight,
      }))
      .sort((a, b) => b.weight - a.weight);

    const primaryGenres = sortedGenres.filter((g) => g.weight > 0).slice(0, 3).map((g) => g.name);
    const secondaryGenres = sortedGenres.filter((g) => !primaryGenres.includes(g.name) && g.weight > 0).slice(0, 3).map((g) => g.name);
    const avoidedGenres = sortedGenres.filter((g) => g.weight < 0 || g.averageRating <= 2.5).map((g) => g.name);

    // 6. Rating Distribution
    const starDistribution: Record<StarRatingValue, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const item of ratedItems) {
      if (item.rating) {
        const roundedStar = Math.min(5, Math.max(1, Math.round(item.rating))) as StarRatingValue;
        starDistribution[roundedStar] = (starDistribution[roundedStar] || 0) + 1;
      }
    }

    const ratingDistribution = ([5, 4, 3, 2, 1] as StarRatingValue[]).map((star) => ({
      star,
      count: starDistribution[star] || 0,
      percentage: ratedItems.length > 0 ? Math.round(((starDistribution[star] || 0) / ratedItems.length) * 100) : 0,
    }));

    // 7. Auto Anchors (from favorites, 5-star ratings, top reviewed)
    const autoAnchors: TasteEngineOutput["autoAnchors"] = [];
    // Priority A: Profile Favorites
    for (const f of favoriteItems.slice(0, 4)) {
      autoAnchors.push({
        id: f.mediaId,
        title: f.title,
        year: f.releaseYear,
        rating: f.rating,
        posterUrl: f.posterPath || undefined,
        type: f.mediaType,
        tmdbId: f.tmdbId,
      });
    }
    // Priority B: Highest rated with review
    if (autoAnchors.length < 5) {
      const topRated = ratedItems
        .filter((r) => !autoAnchors.some((a) => a.id === r.mediaId))
        .sort((a, b) => (b.rating || 0) - (a.rating || 0))
        .slice(0, 5 - autoAnchors.length);

      for (const r of topRated) {
        autoAnchors.push({
          id: r.mediaId,
          title: r.title,
          year: r.releaseYear,
          rating: r.rating,
          posterUrl: r.posterPath || undefined,
          type: r.mediaType,
          tmdbId: r.tmdbId,
        });
      }
    }

    // 8. Top Themes
    const topThemes = dominantTraits.slice(0, 3).map((t) => t.name);

    // 9. Confidence Calculation
    const evidenceCount = ratedItems.length + (pairwiseChoices.length * 2) + (favoriteItems.length * 3);
    const confidenceScore = Math.min(100, Math.round(Math.min(evidenceCount / 30, 1.0) * 85 + (totalItems > 10 ? 15 : 5)));
    const confidenceLevel: "low" | "medium" | "high" = confidenceScore >= 75 ? "high" : confidenceScore >= 45 ? "medium" : "low";

    // 10. Construct Evidence Logs
    const evidence: { conclusion: string; evidenceText: string }[] = [];
    if (primaryGenres.length > 0) {
      evidence.push({
        conclusion: `Dominant Affinity: ${primaryGenres.join(", ")}`,
        evidenceText: `Calibrated from ${watchedItems.length} watched titles and ${ratedItems.length} ratings with an average score of ${sortedGenres[0]?.averageRating || 4.0}★.`,
      });
    }
    if (favoriteItems.length > 0) {
      evidence.push({
        conclusion: `Anchor Favorites: ${favoriteItems.map((f) => f.title).join(", ")}`,
        evidenceText: `Personal profile signature films heavily informing narrative tone and visual style.`,
      });
    }
    if (pairwiseChoices.length > 0) {
      evidence.push({
        conclusion: `This or That Calibrations: ${pairwiseChoices.length} pairwise decisions recorded`,
        evidenceText: `Pairwise selections continuously refine trait differentials.`,
      });
    }

    const moviesCount = libraryItems.filter((i) => i.mediaType === "movie").length;
    const tvShowsCount = libraryItems.filter((i) => i.mediaType === "tv").length;

    const tasteProfile: TasteProfile = {
      archetype,
      confidenceScore,
      confidenceLevel,
      totalRated: ratedItems.length,
      minRequiredForHighConfidence: 20,
      primaryGenres: primaryGenres.length > 0 ? primaryGenres : ["Thriller", "Drama", "Crime"],
      secondaryGenres,
      leastPreferredGenres: avoidedGenres,
      favouriteThemes: topThemes,
      pacingPreference: options?.pacingPreference || (dominantTraits.some((t) => t.name === "Slow-Burn Contemplation" && t.score >= 70) ? "Atmospheric Slow-Burn" : "Dynamic Narrative Momentum"),
      storytellingStyle: dominantTraits[0]?.name || "Psychological Depth",
      emotionalIntensity: dominantTraits.some((t) => t.name === "Visceral Impact" && t.score >= 65) ? "Visceral & Relentless" : "Subterranean & Cerebral",
      twistSuspensePreference: dominantTraits.some((t) => t.name === "Labyrinthine Plotting" && t.score >= 60) ? "Essential Labyrinthine Twists" : "Character-Driven Arcs",
      characterVsPlot: "Balanced Character & Narrative Synergy",
      movieVsTvPreference: moviesCount >= tvShowsCount ? "Feature Film Dominance" : "Serialized Television",
      strongDislikes: avoidedGenres,
      evidence,
      topGenres: sortedGenres.slice(0, 6),
      favoriteSubgenres: [],
      preferredThemes: dominantTraits.map((t) => ({ name: t.name, count: t.score })),
      storytellingPreferences: dominantTraits.map((t) => ({ name: t.name, percentage: t.score })),
      moodProfile: [
        { mood: "Mind-Bending", intensity: dominantTraits.find((t) => t.name === "Labyrinthine Plotting")?.score || 60 },
        { mood: "Atmospheric & Bleak", intensity: dominantTraits.find((t) => t.name === "Atmospheric Dread")?.score || 55 },
        { mood: "Dark & Gritty", intensity: dominantTraits.find((t) => t.name === "Moral Ambiguity")?.score || 65 },
      ],
      mediaDistribution: {
        moviesCount,
        tvShowsCount,
        moviePercentage: totalItems > 0 ? Math.round((moviesCount / totalItems) * 100) : 100,
        tvPercentage: totalItems > 0 ? Math.round((tvShowsCount / totalItems) * 100) : 0,
      },
      ratingDistribution,
      favoriteHighlights: [],
      viewingPatterns: [
        `${watchedItems.length} verified watched films`,
        `${ratedItems.length} calibrated user ratings`,
        `${favoriteItems.length} signature profile favorites`,
      ],
      summaryNote: `A curated taste profile synthesized from your personal library of ${totalItems} cinematic records.`,
    };

    const tasteIntelligence: UserTasteIntelligence = {
      primaryGenres: tasteProfile.primaryGenres,
      secondaryGenres: tasteProfile.secondaryGenres,
      avoidedGenres: tasteProfile.leastPreferredGenres,
      favoriteThemes: topThemes,
      preferredStorytellingTraits: dominantTraits.slice(0, 3).map((t) => t.name),
      avoidedTropes: avoidedGenres,
      pacingPreference: tasteProfile.pacingPreference,
      tasteAnchors: autoAnchors.map((a) => ({
        title: a.title,
        year: a.year,
        type: a.type,
        tmdbId: a.tmdbId,
      })),
      feedbackLovedIds: favoriteItems.map((f) => f.mediaId),
      feedbackNotMyTypeIds: libraryItems.filter((i) => i.rating && i.rating <= 2.0).map((i) => i.mediaId),
    };

    return {
      tasteProfile,
      tasteIntelligence,
      archetype,
      dominantTraits,
      topThemes,
      autoAnchors,
    };
  }

  private static deriveArchetype(
    traits: Array<{ name: string; score: number }>,
    genreStats: Record<string, { weight: number }>,
    favorites: UserLibraryItem[]
  ): { title: string; subtitle: string; description: string; badge: string } {
    const topTrait = traits[0]?.name || "Psychological Depth";
    const secondTrait = traits[1]?.name || "Moral Ambiguity";

    // Detect specific archetypes based on dominant trait combinations
    if (topTrait === "Psychological Depth" || secondTrait === "Psychological Depth") {
      if (topTrait === "Atmospheric Dread" || secondTrait === "Atmospheric Dread") {
        return {
          title: "The Neo-Noir Nihilist",
          subtitle: "Obsessed with moral ambiguity, subterranean rain-soaked tension, and psychological disintegration.",
          description: "You gravitate toward intense character studies where morality is shattered, dread is palpable, and closure is never clean. Your cinema breathes in darkness.",
          badge: "Auteur Noir",
        };
      }
      return {
        title: "The Psychological Noirist",
        subtitle: "Uncompromising seeker of complex human pathology, intricate tension, and ethical gray zones.",
        description: "You respect films that challenge moral certainty and plunge headfirst into obsession, fractured psyches, and labyrinthine truths.",
        badge: "Cerebral Vault",
      };
    }

    if (topTrait === "Labyrinthine Plotting" || secondTrait === "Labyrinthine Plotting") {
      return {
        title: "The Cerebral Architect",
        subtitle: "Drawn to nonlinear puzzles, intellectual precision, temporal loops, and conceptual depth.",
        description: "You demand stories that challenge intellect and perception, valuing intricate construction, hidden clues, and staggering revelations.",
        badge: "Puzzle Architect",
      };
    }

    if (topTrait === "Visceral Impact" || secondTrait === "Visceral Impact") {
      return {
        title: "The Visceral Auteur",
        subtitle: "Thrives on kinetic storytelling, razor-sharp tension, and relentless physical momentum.",
        description: "You appreciate cinema that hits the nervous system directly—flawlessly choreographed action, merciless revenge odysseys, and high-velocity pacing.",
        badge: "Kinetic Edge",
      };
    }

    if (topTrait === "Slow-Burn Contemplation" || secondTrait === "Slow-Burn Contemplation") {
      return {
        title: "The Atmospheric Contemplator",
        subtitle: "Patient observer of lingering frames, meditative pacing, existential dread, and visual poetry.",
        description: "You prioritize sensory immersion over rapid-fire exposition. A quiet gesture or pregnant pause speaks louder to you than explosions.",
        badge: "Contemplative Vision",
      };
    }

    return {
      title: "The Eclectic Observer",
      subtitle: "A balanced cinematic omnivore navigating between high auteurism, gritty realism, and stylish tension.",
      description: "Your taste refuses easy categorization, embracing distinct narrative voices, world cinema treasures, and genre-defying experiments.",
      badge: "Cinematic Scholar",
    };
  }

  public static computeTasteDNA2(
    libraryItems: EnrichedTasteLibraryItem[],
    pairwiseChoices: PairwiseChoice[] = [],
    options?: {
      preferredCountry?: string;
      preferredLanguage?: string;
      pacingPreference?: string;
    }
  ): TasteDNA2Output {
    const base = this.compute(libraryItems, pairwiseChoices, options);
    return buildTasteDNA2Output(base, libraryItems, pairwiseChoices, options);
  }
}
