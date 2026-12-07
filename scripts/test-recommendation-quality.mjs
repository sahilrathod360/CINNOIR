import assert from "node:assert/strict";
import nextEnv from "@next/env";
import { FindMyTypeEngine } from "../src/services/findMyTypeEngine";

nextEnv.loadEnvConfig(process.cwd());

async function runEvaluation() {
  console.log("=== CINNOIR RECOMMENDATION QUALITY EVALUATION ===");

  const viewingHistory = {
    watchedMediaIds: ["tmdb-movie-27205", "tmdb-movie-155", "tmdb-tv-1396"],
    letterboxdWatched: [
      { title: "Parasite", year: 2019, tmdbId: 496243 },
      { title: "Memories of Murder", year: 2003, tmdbId: 11423 },
    ],
  };

  const strongTaste = {
    primaryGenres: ["Thriller", "Crime", "Mystery"],
    secondaryGenres: ["Drama"],
    avoidedGenres: ["Comedy", "Romance"],
    favoriteThemes: ["Moral ambiguity", "Psychological tension"],
    preferredStorytellingTraits: [],
    avoidedTropes: [],
    preferredCountries: ["KR", "US"],
    preferredLanguages: ["ko", "en"],
    favoriteDirectors: ["Bong Joon Ho", "Denis Villeneuve"],
    evidenceTitles: ["Parasite", "Memories of Murder", "Inception"],
    evidenceStrength: "strong",
  };

  // 1. Movie + Language + Min/Max Rating + Watched Exclusion
  const movieRes = await FindMyTypeEngine.execute(
    { mediaType: "movie", minRating: 7.0, maxRating: 8.8, language: "ko", genreId: 53 },
    viewingHistory,
    strongTaste
  );
  assert.equal(movieRes.mediaType, "movie");
  assert.ok(movieRes.results.length > 0, "Should return real Korean Thriller movies");
  const movieIds = new Set(movieRes.results.map((r) => r.media.id));
  assert.equal(movieIds.size, movieRes.results.length, "Zero duplicate movies");
  assert.ok(!movieIds.has("tmdb-movie-496243"), "Parasite must be excluded");
  assert.ok(!movieIds.has("tmdb-movie-11423"), "Memories of Murder must be excluded");
  assert.ok(
    movieRes.results.every((r) => r.media.type === "movie" && Boolean(r.media.posterUrl)),
    "All movie results must be movies with posters"
  );
  console.log(`✓ Movie + Language + Genre + Rating eval passed (${movieRes.results.length} results, ${movieRes.stats.watchedExcluded} watched excluded)`);

  // 2. Country Filter (India) + Drama Genre
  const indiaRes = await FindMyTypeEngine.execute(
    { mediaType: "movie", country: "IN", genreId: 18, minRating: 7.0 },
    viewingHistory,
    strongTaste
  );
  assert.ok(indiaRes.results.length > 0, "Should return real Indian Drama movies");
  console.log(`✓ Country (IN) + Genre (Drama) eval passed (${indiaRes.results.length} results)`);

  // 3. TV Mode Separation + Watched Exclusion
  const tvRes = await FindMyTypeEngine.execute(
    { mediaType: "tv", minRating: 7.5 },
    viewingHistory,
    strongTaste
  );
  assert.equal(tvRes.mediaType, "tv");
  assert.ok(tvRes.results.length > 0, "Should return real TV shows");
  const tvIds = new Set(tvRes.results.map((r) => r.media.id));
  assert.ok(!tvIds.has("tmdb-tv-1396"), "Breaking Bad must be excluded");
  assert.ok(tvRes.results.every((r) => r.media.type === "tv"), "All TV results must be TV shows");
  console.log(`✓ TV separation eval passed (${tvRes.results.length} results)`);

  // 4. Weak Evidence Honesty Check
  const weakRes = await FindMyTypeEngine.execute(
    { mediaType: "movie" },
    {},
    {
      primaryGenres: [],
      secondaryGenres: [],
      avoidedGenres: [],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      evidenceStrength: "insufficient",
    }
  );
  assert.ok(
    weakRes.results.every((r) => r.alignmentLabel !== "Strong Taste Match"),
    "Insufficient evidence must not inflate alignment labels"
  );
  console.log("✓ Weak evidence honesty check passed");
  console.log("=== ALL RECOMMENDATION QUALITY CHECKS PASSED ===");
}

runEvaluation().catch((err) => {
  console.error("Evaluation failed:", err);
  process.exit(1);
});
