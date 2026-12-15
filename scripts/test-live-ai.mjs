import fs from "fs";
import path from "path";
import { GeminiProvider, GroqProvider } from "../src/services/aiProvider.ts";

console.log("=== CINNOIR LIVE AI INTEGRATION TEST ===");

// 1. Read keys from .env.local without exposing their values
const envPath = path.resolve(process.cwd(), ".env.local");
let geminiKey = process.env.GEMINI_API_KEY || "";
let groqKey = process.env.GROQ_API_KEY || "";

if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const [key, ...rest] = trimmed.split("=");
    const val = rest.join("=").trim().replace(/^["']|["']$/g, "");
    if (key.trim() === "GEMINI_API_KEY" && !geminiKey) geminiKey = val;
    if (key.trim() === "GROQ_API_KEY" && !groqKey) groqKey = val;
  }
}

console.log("Gemini Key Configured:", Boolean(geminiKey && geminiKey.length > 5));
console.log("Groq Key Configured:  ", Boolean(groqKey && groqKey.length > 5));

async function runLiveTests() {
  const geminiConfigured = geminiKey.length > 5;
  const groqConfigured = groqKey.length > 5;
  let geminiSuccess = false;
  let groqSuccess = false;

  // Test 1: Live Gemini
  if (geminiConfigured) {
    try {
      console.log("\n[TEST 1] Testing live Gemini API with gemini-3.5-flash-lite...");
      const gemini = new GeminiProvider(geminiKey);
      const res = await gemini.parseNaturalLanguage(
        "A dark psychological Korean thriller with massive plot twists",
        "movie"
      );
      if (res && res.isAiGenerated && res.providerName === "gemini") {
        console.log("✓ Gemini Live API returned valid parsed discovery intent:");
        console.log("  - Language detected:", res.languageCode);
        console.log("  - Primary genre IDs:", res.primaryGenreIds);
        console.log("  - Themes:", res.themes);
        console.log("  - Storytelling traits:", res.storytellingPreferences);
        console.log("  - Summary explanation:", res.explanation);
        geminiSuccess = true;
      } else {
        console.error("✗ Gemini did not return a valid response object.");
      }
    } catch (e) {
      console.error("✗ Gemini Live test failed with error:", e instanceof Error ? e.message : e);
    }
  } else {
    console.log("\n[TEST 1] Gemini Key not configured. Skipping live test.");
  }

  // Test 2: Live Groq
  if (groqConfigured) {
    try {
      console.log("\n[TEST 2] Testing live Groq API with openai/gpt-oss-20b...");
      const groq = new GroqProvider(groqKey);
      const res = await groq.parseNaturalLanguage(
        "atmospheric sci-fi slow burn with philosophical themes",
        "movie"
      );
      if (res && res.isAiGenerated && res.providerName === "groq") {
        console.log("✓ Groq Live API returned valid parsed discovery intent:");
        console.log("  - Primary genre IDs:", res.primaryGenreIds);
        console.log("  - Themes:", res.themes);
        console.log("  - Storytelling traits:", res.storytellingPreferences);
        console.log("  - Summary explanation:", res.explanation);
        groqSuccess = true;
      } else {
        console.error("✗ Groq did not return a valid response object.");
      }
    } catch (e) {
      console.error("✗ Groq Live test failed with error:", e instanceof Error ? e.message : e);
    }
  } else {
    console.log("\n[TEST 2] Groq Key not configured. Skipping live test.");
  }

  console.log("\n=== LIVE AI INTEGRATION SUMMARY ===");
  console.log("Gemini Status:", geminiSuccess ? "PASS" : geminiConfigured ? "FAIL" : "NOT VERIFIED (No key)");
  console.log("Groq Status:  ", groqSuccess ? "PASS" : groqConfigured ? "FAIL" : "NOT VERIFIED (No key)");
  if ((geminiConfigured && !geminiSuccess) || (groqConfigured && !groqSuccess)) {
    process.exitCode = 1;
  } else if (!geminiConfigured || !groqConfigured) {
    process.exitCode = 2;
  }
}

runLiveTests().catch((error) => {
  console.error(error instanceof Error ? error.message : "Unexpected live AI test error.");
  process.exitCode = 1;
});
