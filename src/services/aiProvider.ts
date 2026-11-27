import { MediaItem, MediaType } from "@/types";
import { CATALOG_LANGUAGES, CATALOG_COUNTRIES, MOVIE_GENRES, TV_GENRES } from "./mediaFilters";

/**
 * Robust JSON extraction and recovery for LLM outputs.
 * Strips code fences, isolates outermost object, and removes trailing commas.
 */
export function cleanAndParseJSON<T>(raw: string): T | null {
  try {
    let cleaned = raw.replace(/```(?:json)?\s*([\s\S]*?)\s*```/gi, "$1").trim();
    const startIdx = cleaned.indexOf("{");
    const endIdx = cleaned.lastIndexOf("}");
    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
      cleaned = cleaned.slice(startIdx, endIdx + 1);
    }
    // Remove trailing commas before closing braces/brackets
    cleaned = cleaned.replace(/,\s*([}\]])/g, "$1");
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

/**
 * Resilient fetch with exponential backoff.
 * Fails fast on permanent auth/model errors (400, 401, 403, 404) without useless retries.
 */
async function fetchAIWithRetry(url: string, init: RequestInit): Promise<Response | null> {
  const maxAttempts = 2;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(url, { ...init, signal: controller.signal });

      // Immediate fail on permanent client errors
      if (response.status === 400 || response.status === 401 || response.status === 403 || response.status === 404) {
        console.warn(`[AI] Non-retryable HTTP ${response.status} from ${new URL(url).hostname}`);
        return response;
      }

      if (response.ok || attempt === maxAttempts - 1) {
        return response;
      }
    } catch (error) {
      if (attempt === maxAttempts - 1) {
        console.warn("[AI] Request failed after retries:", error instanceof Error ? error.message : "unknown error");
        return null;
      }
    } finally {
      clearTimeout(timeoutId);
    }
    await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
  }
  return null;
}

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
  isAiGenerated: boolean;
  providerName: "gemini" | "groq" | "deterministic";
}

export interface RecommendationExplanation {
  whyItMatches: string;
  potentialMismatch?: string;
  isAiGenerated: boolean;
  providerName: "gemini" | "groq" | "deterministic";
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
  generateChatResponse?(
    systemPrompt: string,
    history: { role: "user" | "assistant"; content: string }[],
    userMessage: string
  ): Promise<string | null>;
}

/**
 * Deterministic rule-based fallback when AI is offline, unconfigured, or unreachable.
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

  // Match Genres
  const genreList = mediaType === "movie" ? MOVIE_GENRES : TV_GENRES;
  for (const genre of genreList) {
    if (genre.id === 0) continue;
    if (lower.includes(genre.name.toLowerCase())) {
      primaryGenreIds.push(genre.id);
    }
  }

  // Match Keyword Themes & Traits
  if (lower.includes("revenge") || lower.includes("payback")) themes.push("Revenge");
  if (lower.includes("twist") || lower.includes("mindfuck") || lower.includes("unpredictable")) traits.push("Plot twists");
  if (lower.includes("slow burn") || lower.includes("atmospheric")) traits.push("Slow burn");
  if (lower.includes("dark") || lower.includes("noir") || lower.includes("cynical")) themes.push("Moral ambiguity");
  if (lower.includes("existential") || lower.includes("philosophical")) themes.push("Identity");
  if (lower.includes("psychological") || lower.includes("tension")) traits.push("Psychological tension");
  if (lower.includes("disturbing") || lower.includes("bleak")) traits.push("Disturbing ending");

  // Match Year Filters
  let yearMin: number | undefined = undefined;
  let yearMax: number | undefined = undefined;
  if (lower.includes("90s") || lower.includes("1990s")) {
    yearMin = 1990;
    yearMax = 1999;
  } else if (lower.includes("80s") || lower.includes("1980s")) {
    yearMin = 1980;
    yearMax = 1989;
  } else if (lower.includes("2000s")) {
    yearMin = 2000;
    yearMax = 2009;
  } else if (lower.includes("classic") || lower.includes("golden age")) {
    yearMax = 1979;
  } else if (lower.includes("recent") || lower.includes("latest") || lower.includes("new")) {
    yearMin = 2020;
  }

  const hiddenGems = lower.includes("hidden gem") || lower.includes("underrated") || lower.includes("obscure");

  return {
    interpretedMediaType: mediaType,
    languageCode,
    countryCode,
    primaryGenreIds: primaryGenreIds.slice(0, 3),
    themes,
    storytellingPreferences: traits,
    yearMin,
    yearMax,
    hiddenGemsPreference: hiddenGems,
    explanation: "Interpreted via CINNOIR deterministic film grammar engine",
    isAiGenerated: false,
    providerName: "deterministic",
  };
}

/**
 * Deterministic taste-match explanation when AI is offline or unconfigured.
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

  return {
    whyItMatches,
    potentialMismatch,
    isAiGenerated: false,
    providerName: "deterministic",
  };
}

/**
 * Google Gemini Provider Adapter
 * Uses official API format with x-goog-api-key header and currently supported gemini-2.5-flash model.
 */
export class GeminiProvider implements AIProvider {
  name = "gemini" as const;
  private apiKey: string;
  private model = "gemini-3.5-flash-lite";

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
  "hiddenGemsPreference": true or false (ONLY true if user explicitly asks for hidden gems, underrated, or obscure titles; false for general "haven't watched" requests),
  "explanation": "Brief 1-sentence summary of what was detected"
}`;

    try {
      const res = await fetchAIWithRetry(
        `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.apiKey,
          },
          body: JSON.stringify({
            contents: [
              { parts: [{ text: `${systemPrompt}\n\nUser Request: "${query}" (Type: ${mediaType})` }] },
            ],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 350,
            },
          }),
        }
      );

      if (!res || !res.ok) return null;
      const data = await res.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) return null;

      const parsed = cleanAndParseJSON<{
        languageCode?: string;
        countryCode?: string;
        genreNames?: string[];
        themes?: string[];
        storytellingPreferences?: string[];
        hiddenGemsPreference?: boolean;
        explanation?: string;
      }>(rawText);

      if (!parsed) return null;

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
        isAiGenerated: true,
        providerName: "gemini",
      };
    } catch (err) {
      console.warn("[Gemini] Query parsing failed:", err instanceof Error ? err.message : "unknown error");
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
      const res = await fetchAIWithRetry(
        `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.apiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 250 },
          }),
        }
      );

      if (!res || !res.ok) return null;
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) return null;

      const parsed = cleanAndParseJSON<{ whyItMatches: string; potentialMismatch?: string }>(text);
      if (!parsed?.whyItMatches) return null;

      return {
        whyItMatches: parsed.whyItMatches,
        potentialMismatch: parsed.potentialMismatch || undefined,
        isAiGenerated: true,
        providerName: "gemini",
      };
    } catch (err) {
      console.warn("[Gemini] Explanation generation failed:", err instanceof Error ? err.message : "unknown error");
      return null;
    }
  }

  async generateChatResponse(
    systemPrompt: string,
    history: { role: "user" | "assistant"; content: string }[],
    userMessage: string
  ): Promise<string | null> {
    if (!this.isConfigured()) return null;
    try {
      const contents = [
        ...history.slice(-8).map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        { role: "user", parts: [{ text: userMessage }] },
      ];

      const res = await fetchAIWithRetry(
        `https://generativelanguage.googleapis.com/v1beta/models/${this.model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": this.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: {
              temperature: 0.45,
              maxOutputTokens: 1200,
            },
          }),
        }
      );

      if (!res || !res.ok) return null;
      const data = await res.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      return typeof text === "string" && text.trim() ? text.trim() : null;
    } catch (err) {
      console.warn("[Gemini] Chat generation failed:", err instanceof Error ? err.message : "unknown");
      return null;
    }
  }
}

/**
 * Groq Provider Adapter
 * Uses stable production model llama-3.3-70b-versatile with OpenAI-compatible API.
 */
export class GroqProvider implements AIProvider {
  name = "groq" as const;
  private apiKey: string;
  private model = "openai/gpt-oss-20b";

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

    const systemPrompt = `You are CINNOIR's cinema taste parser. Analyze the user's movie/TV request and return STRICT JSON ONLY (no markdown fences, no explanation).
Format:
{
  "languageCode": "ko" or "es" or "en" or "hi" or "ja" or "fr" etc or null,
  "countryCode": "KR" or "ES" or "IN" or "US" or "JP" or "FR" etc or null,
  "genreNames": ["Thriller", "Crime", "Mystery", "Drama", "Sci-Fi", "Horror", "Action"],
  "themes": ["Revenge", "Identity", "Moral ambiguity", "Obsession"],
  "storytellingPreferences": ["Plot twists", "Slow burn", "Psychological tension", "Disturbing ending"],
  "hiddenGemsPreference": true or false (ONLY true if user explicitly asks for hidden gems, underrated, or obscure titles; false for general "haven't watched" requests),
  "explanation": "Brief 1-sentence summary of what was detected"
}`;

    try {
      const res = await fetchAIWithRetry("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: `User Request: "${query}" (Type: ${mediaType})` },
          ],
          response_format: { type: "json_object" },
          temperature: 0.1,
          max_tokens: 1024,
        }),
      });

      if (!res || !res.ok) return null;
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content;
      if (!content) return null;

      const parsed = cleanAndParseJSON<{
        languageCode?: string;
        countryCode?: string;
        genreNames?: string[];
        themes?: string[];
        storytellingPreferences?: string[];
        hiddenGemsPreference?: boolean;
        explanation?: string;
      }>(content);

      if (!parsed) return null;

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
        isAiGenerated: true,
        providerName: "groq",
      };
    } catch (err) {
      console.warn("[Groq] Query parsing failed:", err instanceof Error ? err.message : "unknown error");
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
User Preferred Themes: ${topThemes.join(", ")}
User Preferred Traits: ${topTraits.join(", ")}
${queryIntent ? `Query Intent: ${queryIntent}` : ""}`;

    try {
      const res = await fetchAIWithRetry("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
          temperature: 0.2,
          max_tokens: 800,
        }),
      });

      if (!res || !res.ok) return null;
      const data = await res.json();
      const content = data.choices?.[0]?.message?.content;
      if (!content) return null;

      const parsed = cleanAndParseJSON<{ whyItMatches: string; potentialMismatch?: string }>(content);
      if (!parsed?.whyItMatches) return null;

      return {
        whyItMatches: parsed.whyItMatches,
        potentialMismatch: parsed.potentialMismatch || undefined,
        isAiGenerated: true,
        providerName: "groq",
      };
    } catch (err) {
      console.warn("[Groq] Explanation generation failed:", err instanceof Error ? err.message : "unknown error");
      return null;
    }
  }

  async generateChatResponse(
    systemPrompt: string,
    history: { role: "user" | "assistant"; content: string }[],
    userMessage: string
  ): Promise<string | null> {
    if (!this.isConfigured()) return null;
    try {
      const messages = [
        { role: "system", content: systemPrompt },
        ...history.slice(-8).map((m) => ({
          role: m.role,
          content: m.content,
        })),
        { role: "user", content: userMessage },
      ];

      const res = await fetchAIWithRetry("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: 0.45,
          max_tokens: 1200,
        }),
      });

      if (!res || !res.ok) return null;
      const data = await res.json();
      const text = data.choices?.[0]?.message?.content;
      return typeof text === "string" && text.trim() ? text.trim() : null;
    } catch (err) {
      console.warn("[Groq] Chat generation failed:", err instanceof Error ? err.message : "unknown");
      return null;
    }
  }
}

/**
 * Unified AI Service with primary Gemini -> Groq fallback -> deterministic fallback
 */
export class UnifiedAIService {
  public primaryProvider: AIProvider;
  public fallbackProvider: AIProvider;

  constructor(primary?: AIProvider, fallback?: AIProvider) {
    this.primaryProvider = primary || new GeminiProvider();
    this.fallbackProvider = fallback || new GroqProvider();
  }

  async parseQuery(query: string, mediaType: MediaType): Promise<ParsedDiscoveryIntent> {
    // 1. Try Gemini
    if (this.primaryProvider.isConfigured()) {
      try {
        const res = await this.primaryProvider.parseNaturalLanguage(query, mediaType);
        if (res) return res;
      } catch (error) {
        console.warn("[AI] Gemini parser failed; trying Groq:", error instanceof Error ? error.message : "unknown error");
      }
    }

    // 2. Try Groq
    if (this.fallbackProvider.isConfigured()) {
      try {
        const res = await this.fallbackProvider.parseNaturalLanguage(query, mediaType);
        if (res) return res;
      } catch (error) {
        console.warn("[AI] Groq parser failed; using deterministic parser:", error instanceof Error ? error.message : "unknown error");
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
      } catch (error) {
        console.warn("[AI] Gemini explanation failed; trying Groq:", error instanceof Error ? error.message : "unknown error");
      }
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
      } catch (error) {
        console.warn("[AI] Groq explanation failed; using deterministic explanation:", error instanceof Error ? error.message : "unknown error");
      }
    }

      // 3. Deterministic Fallback
    return deterministicExplanation(candidate, topThemes, topTraits);
  }

  async chat(
    systemPrompt: string,
    history: { role: "user" | "assistant"; content: string }[],
    userMessage: string
  ): Promise<{ text: string; providerName: "gemini" | "groq" | "deterministic" } | null> {
    if (this.primaryProvider.isConfigured() && this.primaryProvider.generateChatResponse) {
      try {
        const text = await this.primaryProvider.generateChatResponse(systemPrompt, history, userMessage);
        if (text && text.trim()) {
          return { text: text.trim(), providerName: this.primaryProvider.name };
        }
      } catch (err) {
        console.warn("[AI] Primary chat failed; trying fallback:", err instanceof Error ? err.message : "unknown");
      }
    }

    if (this.fallbackProvider.isConfigured() && this.fallbackProvider.generateChatResponse) {
      try {
        const text = await this.fallbackProvider.generateChatResponse(systemPrompt, history, userMessage);
        if (text && text.trim()) {
          return { text: text.trim(), providerName: this.fallbackProvider.name };
        }
      } catch (err) {
        console.warn("[AI] Fallback chat failed:", err instanceof Error ? err.message : "unknown");
      }
    }

    return null;
  }
}

export const aiService = new UnifiedAIService();
