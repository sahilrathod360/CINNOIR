import assert from "node:assert/strict";
import nextEnv from "@next/env";
import { FindMyTypeEngine } from "../src/services/findMyTypeEngine";
import { requireLiveTmdb } from "./live-tmdb-preflight.mjs";

nextEnv.loadEnvConfig(process.cwd());

async function runEvaluation() {
  await requireLiveTmdb();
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

  // 5. Multi-Profile Accuracy Matrix (Crime, Romance, Comedy, Action, Horror, TV-Focused) with Anchor Citations
  const profileCases = [
    {
      name: "Crime & Neo-Noir",
      mediaType: "movie",
      taste: {
        primaryGenres: ["Crime", "Drama"],
        secondaryGenres: ["Thriller"],
        avoidedGenres: ["Animation", "Family"],
        favoriteThemes: [],
        preferredStorytellingTraits: [],
        avoidedTropes: [],
        preferredCountries: ["US"],
        preferredLanguages: ["en"],
        evidenceTitles: ["Se7en", "Zodiac"],
        evidenceStrength: "strong",
        tasteAnchors: [{ id: "tmdb-movie-807", tmdbId: 807, title: "Se7en", type: "movie", rating: 5.0 }],
      },
      watched: ["tmdb-movie-807", "tmdb-movie-1949"],
      expectedGenreTerms: ["Crime", "Drama", "Thriller", "Mystery"],
    },
    {
      name: "Romance & Intimate Drama",
      mediaType: "movie",
      taste: {
        primaryGenres: ["Romance", "Drama"],
        secondaryGenres: [],
        avoidedGenres: ["Horror"],
        favoriteThemes: [],
        preferredStorytellingTraits: [],
        avoidedTropes: [],
        preferredCountries: ["FR", "US"],
        preferredLanguages: ["fr", "en"],
        evidenceTitles: ["Before Sunrise", "Portrait of a Lady on Fire"],
        evidenceStrength: "strong",
        tasteAnchors: [{ id: "tmdb-movie-76", tmdbId: 76, title: "Before Sunrise", type: "movie", rating: 5.0 }],
      },
      watched: ["tmdb-movie-76"],
      expectedGenreTerms: ["Romance", "Drama"],
    },
    {
      name: "Comedy",
      mediaType: "movie",
      taste: {
        primaryGenres: ["Comedy"],
        secondaryGenres: ["Drama"],
        avoidedGenres: ["Horror"],
        favoriteThemes: [],
        preferredStorytellingTraits: [],
        avoidedTropes: [],
        preferredCountries: ["US", "GB"],
        preferredLanguages: ["en"],
        evidenceTitles: ["The Grand Budapest Hotel"],
        evidenceStrength: "moderate",
        tasteAnchors: [{ id: "tmdb-movie-120467", tmdbId: 120467, title: "The Grand Budapest Hotel", type: "movie", rating: 4.5 }],
      },
      watched: ["tmdb-movie-120467"],
      expectedGenreTerms: ["Comedy", "Drama"],
    },
    {
      name: "Action & Sci-Fi",
      mediaType: "movie",
      taste: {
        primaryGenres: ["Action", "Science Fiction"],
        secondaryGenres: ["Adventure"],
        avoidedGenres: [],
        favoriteThemes: [],
        preferredStorytellingTraits: [],
        avoidedTropes: [],
        preferredCountries: ["US"],
        preferredLanguages: ["en"],
        evidenceTitles: ["Mad Max: Fury Road"],
        evidenceStrength: "strong",
        tasteAnchors: [{ id: "tmdb-movie-76341", tmdbId: 76341, title: "Mad Max: Fury Road", type: "movie", rating: 5.0 }],
      },
      watched: ["tmdb-movie-76341"],
      expectedGenreTerms: ["Action", "Science Fiction", "Adventure", "Thriller"],
    },
    {
      name: "Atmospheric Horror",
      mediaType: "movie",
      taste: {
        primaryGenres: ["Horror", "Mystery"],
        secondaryGenres: ["Thriller"],
        avoidedGenres: ["Comedy"],
        favoriteThemes: [],
        preferredStorytellingTraits: [],
        avoidedTropes: [],
        preferredCountries: ["US"],
        preferredLanguages: ["en"],
        evidenceTitles: ["Hereditary"],
        evidenceStrength: "strong",
        tasteAnchors: [{ id: "tmdb-movie-493922", tmdbId: 493922, title: "Hereditary", type: "movie", rating: 5.0 }],
      },
      watched: ["tmdb-movie-493922"],
      expectedGenreTerms: ["Horror", "Mystery", "Thriller", "Drama"],
    },
    {
      name: "TV-Focused Prestige Drama",
      mediaType: "tv",
      taste: {
        primaryGenres: ["Drama", "Crime"],
        secondaryGenres: ["Mystery"],
        avoidedGenres: [],
        favoriteThemes: [],
        preferredStorytellingTraits: [],
        avoidedTropes: [],
        preferredCountries: ["US", "GB"],
        preferredLanguages: ["en"],
        evidenceTitles: ["Breaking Bad", "True Detective"],
        evidenceStrength: "strong",
        tasteAnchors: [{ id: "tmdb-tv-1396", tmdbId: 1396, title: "Breaking Bad", type: "tv", rating: 5.0 }],
      },
      watched: ["tmdb-tv-1396", "tmdb-tv-46648"],
      expectedGenreTerms: ["Drama", "Crime", "Mystery"],
    },
  ];

  for (const p of profileCases) {
    const res = await FindMyTypeEngine.execute(
      { mediaType: p.mediaType },
      { watchedMediaIds: p.watched },
      p.taste
    );
    assert.equal(res.mediaType, p.mediaType, `${p.name}: mediaType mismatch`);
    assert.ok(res.results.length >= 10, `${p.name}: expected ten recommendations; got ${res.results.length}`);
    const ids = res.results.map((r) => r.media.id);
    assert.equal(new Set(ids).size, ids.length, `${p.name}: duplicate recommendations`);
    for (const w of p.watched) {
      assert.ok(!ids.includes(w), `${p.name}: watched item ${w} leaked into recommendations`);
    }
    assert.ok(
      res.results.every((r) => r.media.type === p.mediaType),
      `${p.name}: movie/TV collision detected`
    );
    const hasAnchorCite = res.results.some((r) =>
      (r.whyItMatches || "").includes("Recommended because you loved")
    );
    assert.ok(hasAnchorCite, `${p.name}: expected at least one anchor title citation`);
    const hasGenreMatch = res.results.some((r) =>
      (r.media.genres || []).some((g) => p.expectedGenreTerms.includes(g)) ||
      (r.whyItMatches || "").split(/\s+/).some((w) => p.expectedGenreTerms.some((g) => w.includes(g)))
    );
    assert.ok(hasGenreMatch, `${p.name}: expected genre alignment`);
    console.table(res.results.slice(0, 10).map((r, index) => ({
      rank: index + 1,
      title: r.media.title,
      reason: r.whyItMatches,
      evidence: r.evidenceBasis.join(", "),
    })));
    console.log(`✓ ${p.name} profile eval passed (${res.results.length} results, anchor citations present, 0 watched leakage)`);
  }

  console.log("=== ALL RECOMMENDATION QUALITY CHECKS PASSED ===");
}

runEvaluation().catch((err) => {
  console.error("Evaluation failed:", err);
  process.exit(1);
});
