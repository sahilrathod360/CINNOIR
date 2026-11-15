import { MediaItem, MediaType } from "@/types";
import { CATALOG_LANGUAGES, CATALOG_COUNTRIES, MOVIE_GENRES, TV_GENRES } from "./mediaFilters";

export interface ParsedDiscoveryIntent {
  interpretedMediaType: MediaType;
  languageCode?: string; // e.g. "ko", "es", "en"
  countryCode?: string; // e.g. "KR", "ES", "IN"
  primaryGenreIds: number[];
  themes: string[]; // e.g. "Revenge", "Identity", "Moral ambiguity"
  storytellingPreferences: string[]; // e.g. "Plot twists", "Disturbing ending", "Slow burn"
  mood?: string;
  yearMin?: number;
  yearMax?: number;
  hiddenGemsPreference?: boolean;
  explanation: string;
}

export interface RecommendationExplanation {
  whyItMatches: string;
  potentialMismatch?: string;
}

export interface ExtractedTasteInsights {
  dominantThemes: string[];
  preferredStorytellingTraits: string[];
  avoidedTropes: string[];
  pacingPreference: "slow_burn" | "kinetic" | "balanced";
  summary: string;
}

// Normalized AI Provider Interface
export interface AIProvider {
  name: "gemini" | "groq";
  isConfigured: () => boolean;
  parseNaturalLanguage(
    query: string,
    mediaType: MediaType
  ): Promise<ParsedDiscoveryIntent | null>;
  generateExplanation(
    candidate: MediaItem,
    topThemes: string[],
    topTraits: string[],
    queryIntent?: string
  ): Promise<RecommendationExplanation | null>;
}

/**
 * Deterministic rule-based fallback when AI is offline or unreachable.
 */
export function deterministicQueryParser(
  query: string,
  mediaType: MediaType
): ParsedDiscoveryIntent {
  const lower = query.toLowerCase();
  let languageCode: string | undefined = undefined;
  let countryCode: string | undefined = undefined;
  const primaryGenreIds: number[] = [];
  const themes: string[] = [];
  const traits: string[] = [];

  // Match Languages
  for (const lang of CATALOG_LANGUAGES) {
    if (lang.code === "all") continue;
    const nameMatch = lower.includes(lang.name.toLowerCase());
    if (nameMatch) {
      languageCode = lang.code;
      break;
    }
  }

  // Match Countries
  for (const country of CATALOG_COUNTRIES) {
    if (country.code === "all") continue;
    const nameMatch = lower.includes(country.name.toLowerCase());
    if (nameMatch) {
      countryCode = country.code;
      break;
    }
  }

  // Common country/language shorthands
  if (lower.includes("korean") || lower.includes("k-drama") || lower.includes("korea")) {
    languageCode = languageCode || "ko";
    countryCode = countryCode || "KR";
  } else if (lower.includes("spanish") || lower.includes("spain")) {
    languageCode = languageCode || "es";
    countryCode = countryCode || "ES";
  } else if (lower.includes("hindi") || lower.includes("bollywood") || lower.includes("india")) {
    languageCode = languageCode || "hi";
    countryCode = countryCode || "IN";
  } else if (lower.includes("japanese") || lower.includes("anime") || lower.includes("japan")) {
    languageCode = languageCode || "ja";
    countryCode = countryCode || "JP";
  } else if (lower.includes("french") || lower.includes("france")) {
    languageCode = languageCode || "fr";
    countryCode = countryCode || "FR";
  } else if (lower.includes("german") || lower.includes("germany")) {
    languageCode = languageCode || "de";
    countryCode = countryCode || "DE";
  } else if (lower.includes("italian") || lower.includes("italy")) {
    languageCode = languageCode || "it";
    countryCode = countryCode || "IT";
  }

  // Match Genres
  const genreList = mediaType === "movie" ? MOVIE_GENRES : TV_GENRES;
  for (const g of genreList) {
    if (lower.includes(g.name.toLowerCase())) {
      primaryGenreIds.push(g.id);
    }
  }

  // Detect Themes & Traits
  if (lower.includes("twist") || lower.includes("unpredictable")) traits.push("Plot twists", "Unpredictable ending");
  if (lower.includes("mind") || lower.includes("psychological")) traits.push("Psychological tension", "Mind games");
  if (lower.includes("slow burn") || lower.includes("atmospheric")) traits.push("Atmospheric slow-burn");
  if (lower.includes("fast") || lower.includes("kinetic") || lower.includes("intense")) traits.push("Kinetic pacing");
  if (lower.includes("revenge")) themes.push("Revenge", "Retribution");
  if (lower.includes("moral") || lower.includes("grey") || lower.includes("ambiguous")) themes.push("Moral ambiguity");
  if (lower.includes("identity") || lower.includes("memory")) themes.push("Identity");
  if (lower.includes("crime") || lower.includes("underworld")) themes.push("Crime", "Underworld politics");

  return {
    interpretedMediaType: mediaType,
    languageCode,
    countryCode,
    primaryGenreIds: primaryGenreIds.slice(0, 3),
    themes,
    storytellingPreferences: traits,
    explanation: `Calibrated from keyword indicators: ${[
      languageCode ? `Language: ${languageCode}` : null,
      countryCode ? `Country: ${countryCode}` : null,
      primaryGenreIds.length > 0 ? `Genres: ${primaryGenreIds.length}` : null,
    ]
      .filter(Boolean)
      .join(", ") || "General thematic search"}`,
  };
}

/**
 * Deterministic explanation generator
 */
export function deterministicExplanation(
  candidate: MediaItem,
  topThemes: string[] = [],
  topTraits: string[] = []
): RecommendationExplanation {
  const matchedGenres = candidate.genres.slice(0, 2).join(" & ");
  const matchedThemes = candidate.themes?.filter((t) => topThemes.includes(t)) || [];
  const matchedTraits = candidate.storytellingPreferences?.filter((t) => topTraits.includes(t)) || [];

  let whyItMatches = `Recommended for its compelling ${matchedGenres || "narrative structure"}`;
  if (matchedThemes.length > 0) {
    whyItMatches += ` and exploration of ${matchedThemes.join(", ")}`;
  }
  if (matchedTraits.length > 0) {
    whyItMatches += `, aligned with your preference for ${matchedTraits.join(" and ")}.`;
  } else {
    whyItMatches += ` with high critical regard (${candidate.communityRating || candidate.tmdbVoteAverage || 7.5}★).`;
  }

  let potentialMismatch: string | undefined = undefined;
  if (candidate.runtime && candidate.runtime > 150) {
    potentialMismatch = `Runtime is expansive (${candidate.runtime}m), requiring committed viewing.`;
  } else if (candidate.runtime && candidate.runtime < 85) {
    potentialMismatch = `Briefer runtime (${candidate.runtime}m) with concentrated pacing.`;
  }

  return { whyItMatches, potentialMismatch };
}

/**
 * Google Gemini Provider Adapter
 */
export class GeminiProvider implements AIProvider {
  name: "gemini" = "gemini";
  private apiKey: string;
  private model = "gemini-3.8-flash";

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.GEMINI_API_KEY || "";
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.length > 5);
  }

  async parseNaturalLanguage(
    query: string,
    mediaType: MediaType
  ): Promise<ParsedDiscoveryIntent | null> {
    if (!this.isConfigured()) return null;

    const systemPrompt = `You are CINNOIR's cinema taste parser. Analyze the user's movie/TV request and return STRICT JSON ONLY (no markdown fences, no explanation).
Format:
{
  "languageCode": "ko" or "es" or "en" or "hi" or "ja" or "fr" etc or null,
  "countryCode": "KR" or "ES" or "IN" or "US" or "JP" or "FR" etc or null,
  "genreNames": ["Thriller", "Crime", "Mystery", "Drama", "Sci-Fi", "Horror", "Action"],
  "themes": ["Revenge", "Identity", "Moral ambiguity", "Obsession"],
  "storytellingPreferences": ["Plot twists", "Slow burn", "Psychological tension", "Disturbing ending"],
  "hiddenGemsPreference": true or false,
  "explanation": "Brief 1-sentence summary of what was detected"
}`;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              { parts: [{ text: `${systemPrompt}\n\nUser Request: "${query}" (Type: ${mediaType})` }] },
            ],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 350,
            },
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timeoutId);

      if (!res.ok) return null;
      const data = await res.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return null;

      const cleaned = rawText.replace(/```json\n?|\n?```/g, "").trim();
      const parsed = JSON.parse(cleaned);

      // Map genre names to IDs
      const genreList = mediaType === "movie" ? MOVIE_GENRES : TV_GENRES;
      const genreIds: number[] = [];
      if (Array.isArray(parsed.genreNames)) {
        for (const gn of parsed.genreNames) {
          const match = genreList.find(
            (g) => g.name.toLowerCase() === String(gn).toLowerCase() || String(gn).toLowerCase().includes(g.name.toLowerCase())
          );
          if (match && !genreIds.includes(match.id)) genreIds.push(match.id);
        }
      }

      return {
        interpretedMediaType: mediaType,
        languageCode: parsed.languageCode || undefined,
        countryCode: parsed.countryCode || undefined,
        primaryGenreIds: genreIds.slice(0, 3),
        themes: Array.isArray(parsed.themes) ? parsed.themes : [],
        storytellingPreferences: Array.isArray(parsed.storytellingPreferences) ? parsed.storytellingPreferences : [],
        hiddenGemsPreference: Boolean(parsed.hiddenGemsPreference),
        explanation: parsed.explanation || "Interpreted via Google Gemini",
      };
    } catch (err) {
      return null;
    }
  }

  async generateExplanation(
    candidate: MediaItem,
    topThemes: string[],
    topTraits: string[],
    queryIntent?: string
  ): Promise<RecommendationExplanation | null> {
    if (!this.isConfigured()) return null;

    const prompt = `You are CINNOIR's editorial film critic. Write a personalized 1-2 sentence explanation for recommending this title to a discerning cinephile.
Return STRICT JSON: {"whyItMatches": "...", "potentialMismatch": "..." or null}.

Title: ${candidate.title} (${candidate.releaseYear})
Type: ${candidate.type}
Genres: ${candidate.genres.join(", ")}
Themes: ${candidate.themes.join(", ")}
Storytelling Traits: ${candidate.storytellingPreferences.join(", ")}
Synopsis: ${candidate.synopsis.slice(0, 180)}
User's Preferred Themes: ${topThemes.join(", ")}
User's Preferred Traits: ${topTraits.join(", ")}
${queryIntent ? `User Query Intent: ${queryIntent}` : ""}`;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent?key=${this.apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 250 },
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timeoutId);

      if (!res.ok) return null;
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) return null;

      const parsed = JSON.parse(text.replace(/```json\n?|\n?```/g, "").trim());
      return {
        whyItMatches: parsed.whyItMatches,
        potentialMismatch: parsed.potentialMismatch || undefined,
      };
    } catch (err) {
      return null;
    }
  }
}

/**
 * Groq Provider Adapter
 */
export class GroqProvider implements AIProvider {
  name: "groq" = "groq";
  private apiKey: string;
  private model = "qwen/qwen3.8-27b";

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.GROQ_API_KEY || "";
  }

  isConfigured(): boolean {
    return Boolean(this.apiKey && this.apiKey.length > 5);
  }

  async parseNaturalLanguage(
    query: string,
    mediaType: MediaType
  ): Promise<ParsedDiscoveryIntent | null> {
    if (!this.isConfigured()) return null;

    const systemPrompt = `You are CINNOIR's cinema taste parser. Analyze the user's movie/TV request and return STRICT JSON ONLY (no markdown fences).
Format:
{
  "languageCode": "ko" or "es" or "en" or "hi" or "ja" or "fr" etc or null,
  "countryCode": "KR" or "ES" or "IN" or "US" or "JP" or "FR" etc or null,
  "genreNames": ["Thriller", "Crime", "Mystery", "Drama", "Sci-Fi", "Horror", "Action"],
  "themes": ["Revenge", "Identity", "Moral ambiguity", "Obsession"],
  "storytellingPreferences": ["Plot twists", "Slow burn", "Psychological tension", "Disturbing ending"],
  "hiddenGemsPreference": true or false,
  "explanation": "Brief 1-sentence summary"
}`;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `Query: "${query}" (Type: ${mediaType})` },
          ],
          temperature: 0.1,
          max_tokens: 300,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) return null;
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content;
      if (!content) return null;

      const parsed = JSON.parse(content.replace(/```json\n?|\n?```/g, "").trim());
      const genreList = mediaType === "movie" ? MOVIE_GENRES : TV_GENRES;
      const genreIds: number[] = [];
      if (Array.isArray(parsed.genreNames)) {
        for (const gn of parsed.genreNames) {
          const match = genreList.find(
            (g) => g.name.toLowerCase() === String(gn).toLowerCase() || String(gn).toLowerCase().includes(g.name.toLowerCase())
          );
          if (match && !genreIds.includes(match.id)) genreIds.push(match.id);
        }
      }

      return {
        interpretedMediaType: mediaType,
        languageCode: parsed.languageCode || undefined,
        countryCode: parsed.countryCode || undefined,
        primaryGenreIds: genreIds.slice(0, 3),
        themes: Array.isArray(parsed.themes) ? parsed.themes : [],
        storytellingPreferences: Array.isArray(parsed.storytellingPreferences) ? parsed.storytellingPreferences : [],
        hiddenGemsPreference: Boolean(parsed.hiddenGemsPreference),
        explanation: parsed.explanation || "Interpreted via Groq",
      };
    } catch (err) {
      return null;
    }
  }

  async generateExplanation(
    candidate: MediaItem,
    topThemes: string[],
    topTraits: string[],
    queryIntent?: string
  ): Promise<RecommendationExplanation | null> {
    if (!this.isConfigured()) return null;

    const prompt = `Write a personalized 1-2 sentence cinema recommendation explanation.
Return STRICT JSON: {"whyItMatches": "...", "potentialMismatch": "..." or null}.

Title: ${candidate.title} (${candidate.releaseYear})
Genres: ${candidate.genres.join(", ")}
Themes: ${candidate.themes.join(", ")}
Storytelling: ${candidate.storytellingPreferences.join(", ")}
User Preferred Themes: ${topThemes.join(", ")}
User Preferred Traits: ${topTraits.join(", ")}
${queryIntent ? `Query Intent: ${queryIntent}` : ""}`;

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 6000);

      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: "user", content: prompt }],
          temperature: 0.2,
          max_tokens: 200,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) return null;
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content;
      if (!content) return null;

      const parsed = JSON.parse(content.replace(/```json\n?|\n?```/g, "").trim());
      return {
        whyItMatches: parsed.whyItMatches,
        potentialMismatch: parsed.potentialMismatch || undefined,
      };
    } catch (err) {
      return null;
    }
  }
}

/**
 * Unified AI Service with primary Gemini -> Groq fallback -> deterministic fallback
 */
export class UnifiedAIService {
  private primaryProvider: AIProvider;
  private fallbackProvider: AIProvider;

  constructor() {
    this.primaryProvider = new GeminiProvider();
    this.fallbackProvider = new GroqProvider();
  }

  async parseQuery(query: string, mediaType: MediaType): Promise<ParsedDiscoveryIntent> {
    // 1. Try Gemini
    if (this.primaryProvider.isConfigured()) {
      try {
        const res = await this.primaryProvider.parseNaturalLanguage(query, mediaType);
        if (res) return res;
      } catch (err) {
        // Fall through to fallback
      }
    }

    // 2. Try Groq
    if (this.fallbackProvider.isConfigured()) {
      try {
        const res = await this.fallbackProvider.parseNaturalLanguage(query, mediaType);
        if (res) return res;
      } catch (err) {
        // Fall through to deterministic
      }
    }

    // 3. Deterministic Fallback
    return deterministicQueryParser(query, mediaType);
  }

  async explainRecommendation(
    candidate: MediaItem,
    topThemes: string[] = [],
    topTraits: string[] = [],
    queryIntent?: string
  ): Promise<RecommendationExplanation> {
    // 1. Try Gemini
    if (this.primaryProvider.isConfigured()) {
      try {
        const res = await this.primaryProvider.generateExplanation(
          candidate,
          topThemes,
          topTraits,
          queryIntent
        );
        if (res?.whyItMatches) return res;
      } catch (err) {}
    }

    // 2. Try Groq
    if (this.fallbackProvider.isConfigured()) {
      try {
        const res = await this.fallbackProvider.generateExplanation(
          candidate,
          topThemes,
          topTraits,
          queryIntent
        );
        if (res?.whyItMatches) return res;
      } catch (err) {}
    }

    // 3. Deterministic Fallback
    return deterministicExplanation(candidate, topThemes, topTraits);
  }
}

export const aiService = new UnifiedAIService();
