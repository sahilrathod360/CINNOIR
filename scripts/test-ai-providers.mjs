import assert from "node:assert";
import {
  cleanAndParseJSON,
  deterministicQueryParser,
  deterministicExplanation,
  GeminiProvider,
  GroqProvider,
  UnifiedAIService,
} from "../src/services/aiProvider.ts";

console.log("=== CINNOIR AI PROVIDER COMPREHENSIVE TEST SUITE ===");

// 1. Test cleanAndParseJSON
console.log("\n1. Testing cleanAndParseJSON...");
const raw1 = '{"languageCode": "ko", "themes": ["Revenge"]}';
assert.deepStrictEqual(cleanAndParseJSON(raw1), { languageCode: "ko", themes: ["Revenge"] });

const raw2 = '```json\n{"whyItMatches": "Atmospheric slow burn", "potentialMismatch": null}\n```';
assert.deepStrictEqual(cleanAndParseJSON(raw2), { whyItMatches: "Atmospheric slow burn", potentialMismatch: null });

const raw3 = 'Here is the analysis:\n{"explanation": "Dark neo-noir", "themes": ["Identity",],}\nHope this helps!';
assert.deepStrictEqual(cleanAndParseJSON(raw3), { explanation: "Dark neo-noir", themes: ["Identity"] });

const rawInvalid = 'This is not JSON at all';
assert.strictEqual(cleanAndParseJSON(rawInvalid), null);
console.log("✓ cleanAndParseJSON handles raw JSON, markdown blocks, text wrapping, and trailing commas.");

// 2. Test Deterministic Fallback Parser
console.log("\n2. Testing deterministicQueryParser...");
const parsedKoreanRevenge = deterministicQueryParser("Korean revenge thriller with mindfuck plot twists from 2000s", "movie");
assert.strictEqual(parsedKoreanRevenge.interpretedMediaType, "movie");
assert.strictEqual(parsedKoreanRevenge.languageCode, "ko");
assert.strictEqual(parsedKoreanRevenge.yearMin, 2000);
assert.strictEqual(parsedKoreanRevenge.yearMax, 2009);
assert.strictEqual(parsedKoreanRevenge.isAiGenerated, false);
assert.strictEqual(parsedKoreanRevenge.providerName, "deterministic");
assert.ok(parsedKoreanRevenge.themes.includes("Revenge"), "Contains Revenge theme");
assert.ok(parsedKoreanRevenge.storytellingPreferences.includes("Plot twists"), "Contains Plot twists trait");
console.log("✓ deterministicQueryParser extracts language, year range, themes, and storytelling preferences.");

// 3. Test Deterministic Explanation
console.log("\n3. Testing deterministicExplanation...");
const mockMovie = {
  id: "550",
  tmdbId: 550,
  slug: "fight-club",
  type: "movie",
  title: "Fight Club",
  releaseYear: 1999,
  genres: ["Drama", "Thriller"],
  themes: ["Identity", "Obsession"],
  storytellingPreferences: ["Plot twists"],
  synopsis: "An insomniac office worker looking for a way to change his life...",
  communityRating: 4.8,
  runtime: 139,
};

const explanation = deterministicExplanation(mockMovie, ["Identity"], ["Plot twists"]);
assert.strictEqual(explanation.isAiGenerated, false);
assert.strictEqual(explanation.providerName, "deterministic");
assert.ok(explanation.whyItMatches.includes("Drama"), "Mentions genre");
assert.ok(explanation.whyItMatches.includes("Identity"), "Mentions matched theme");
console.log("✓ deterministicExplanation provides rich, grounded explanation without fabricating AI generation.");

// 4. Test Unified AI Service Fallback Simulation
console.log("\n4. Testing UnifiedAIService Provider Fallback...");

class FailingMockProvider {
  name = "gemini";
  isConfigured() { return true; }
  async parseNaturalLanguage() { throw new Error("API network failure"); }
  async generateExplanation() { throw new Error("API rate limit"); }
}

class SuccessMockProvider {
  name = "groq";
  isConfigured() { return true; }
  async parseNaturalLanguage() {
    return {
      interpretedMediaType: "movie",
      primaryGenreIds: [18],
      themes: ["Isolation"],
      storytellingPreferences: ["Slow burn"],
      explanation: "Mock Groq analysis",
      isAiGenerated: true,
      providerName: "groq",
    };
  }
  async generateExplanation() {
    return {
      whyItMatches: "Mock Groq explanation",
      isAiGenerated: true,
      providerName: "groq",
    };
  }
}

const serviceWithFallback = new UnifiedAIService(new FailingMockProvider(), new SuccessMockProvider());
const fallbackResult = await serviceWithFallback.parseQuery("cyberpunk anime", "movie");
assert.strictEqual(fallbackResult.providerName, "groq", "Successfully fell back to secondary provider Groq");
assert.strictEqual(fallbackResult.isAiGenerated, true);

const unconfiguredService = new UnifiedAIService(
  { isConfigured: () => false },
  { isConfigured: () => false }
);
const unconfiguredResult = await unconfiguredService.parseQuery("classic 90s thriller", "movie");
assert.strictEqual(unconfiguredResult.providerName, "deterministic", "Successfully fell back to deterministic parser");
assert.strictEqual(unconfiguredResult.isAiGenerated, false);
console.log("✓ UnifiedAIService properly falls back through primary -> secondary -> deterministic.");

const originalFetch = globalThis.fetch;
const originalTimeout = AbortSignal.timeout;
const providerCalls = [];
const groqResponse = () => Response.json({
  choices: [{ message: { content: JSON.stringify({ genreNames: ["Thriller"], languageCode: "ko" }) } }],
});
const liveShape = new UnifiedAIService(new GeminiProvider("fixture-key"), new GroqProvider("fixture-key"));

try {
  globalThis.fetch = async (url) => {
    const host = new URL(url).hostname;
    providerCalls.push(host);
    return host.includes("googleapis.com") ? new Response(null, { status: 401 }) : groqResponse();
  };
  assert.equal((await liveShape.parseQuery("Korean thriller", "movie")).providerName, "groq");
  assert.equal(providerCalls.length, 2, "A permanent provider rejection must not retry");

  AbortSignal.timeout = () => originalTimeout(25);
  globalThis.fetch = async (url, { signal }) => {
    if (!new URL(url).hostname.includes("googleapis.com")) return groqResponse();
    return new Response(new ReadableStream({
      start(controller) {
        signal.addEventListener("abort", () => controller.error(signal.reason), { once: true });
      },
    }));
  };
  const keepNodeAlive = setTimeout(() => {}, 1000);
  try {
    assert.equal((await liveShape.parseQuery("Korean thriller", "movie")).providerName, "groq");
  } finally {
    clearTimeout(keepNodeAlive);
  }

  globalThis.fetch = async () => new Response(null, { status: 403 });
  assert.equal((await liveShape.parseQuery("Korean thriller", "movie")).providerName, "deterministic");
  console.log("Provider HTTP rejection, stalled response body, and deterministic fallback passed.");
} finally {
  globalThis.fetch = originalFetch;
  AbortSignal.timeout = originalTimeout;
}

// 5. Check Live Provider Availability (without fabricating)
console.log("\n5. Checking Live AI Credentials...");
const gemini = new GeminiProvider();
const groq = new GroqProvider();
console.log(`- Gemini configured: ${gemini.isConfigured() ? "YES" : "NO"}`);
console.log(`- Groq configured:   ${groq.isConfigured() ? "YES" : "NO"}`);

if (gemini.isConfigured()) {
  console.log("Testing live Gemini integration...");
  const liveRes = await gemini.parseNaturalLanguage("neo-noir detective mystery", "movie");
  if (liveRes) {
    console.log(`✓ Live Gemini query parsed: "${liveRes.explanation}" (Genres: ${liveRes.primaryGenreIds.join(", ")})`);
  } else {
    console.log("Note: Live Gemini call returned null (quota/network limitation). Fallback ensured.");
  }
}

if (groq.isConfigured()) {
  console.log("Testing live Groq integration...");
  const liveRes = await groq.parseNaturalLanguage("dystopian sci-fi thriller", "movie");
  if (liveRes) {
    console.log(`✓ Live Groq query parsed: "${liveRes.explanation}" (Genres: ${liveRes.primaryGenreIds.join(", ")})`);
  } else {
    console.log("Note: Live Groq call returned null (quota/network limitation). Fallback ensured.");
  }
}

console.log("\n=== ALL AI PROVIDER TESTS PASSED SUCCESSFULLY ===");
