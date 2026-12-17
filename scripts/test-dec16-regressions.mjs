import assert from "node:assert/strict";
import { dedupeCanonicalFavoriteIds } from "../src/lib/mediaIdentity";
import { FindMyTypeEngine } from "../src/services/findMyTypeEngine";

process.loadEnvFile(".env.local");

async function main() {
  console.log("=== CINNOIR DEC 16 PERMANENT REGRESSION SUITE ===");

  // 1. Canonical favourite deduplication (max 4, no duplicate Oldboy, remakes preserved)
  const catalog = {
    "tmdb-movie-670": { title: "Oldboy", releaseYear: 2003, tmdbId: 670, type: "movie" },
    "tmdb-movie-87516": { title: "Oldboy", releaseYear: 2013, tmdbId: 87516, type: "movie" },
    "tmdb-movie-496243": { title: "Parasite", releaseYear: 2019, tmdbId: 496243, type: "movie" },
    "tmdb-movie-111": { title: "Scarface", releaseYear: 1983, tmdbId: 111, type: "movie" },
  };
  const deduped = dedupeCanonicalFavoriteIds(
    ["letterboxd-fight-club-1999", "letterboxd-oldboy-2003", "tmdb-movie-670", "tmdb-movie-496243", "tmdb-movie-111"],
    catalog,
    "movie",
    4
  );
  assert.equal(deduped.length, 4, `Expected 4 favourites, got ${deduped.length}`);
  assert.equal(deduped.filter((x) => x.includes("oldboy") || x === "tmdb-movie-670").length, 1, "Duplicate Oldboy remained");

  const withRemake = dedupeCanonicalFavoriteIds(["tmdb-movie-670", "tmdb-movie-87516"], catalog, "movie", 4);
  assert.equal(withRemake.length, 2, "Distinct 2003 vs 2013 remakes were merged");
  console.log("PASS 1: Canonical favourite deduplication & remake isolation.");

  // 2. Intimate Drama semantic mood excludes Action/War/Sci-Fi/Horror
  const dramaRes = await FindMyTypeEngine.execute(
    { mediaType: "movie", mood: "drama", genreIds: [18] },
    { watchedMediaIds: [] },
    {
      primaryGenres: ["Crime", "Thriller"],
      secondaryGenres: ["Drama"],
      avoidedGenres: [],
      favoriteThemes: ["Moral ambiguity"],
      preferredStorytellingTraits: ["Character-driven"],
      avoidedTropes: [],
      preferredCountries: ["US"],
      preferredLanguages: ["en"],
      evidenceTitles: ["Fight Club"],
      evidenceStrength: "strong",
      tasteAnchors: [{ id: "tmdb-movie-550", tmdbId: 550, title: "Fight Club", type: "movie" }],
    }
  );
  for (const r of dramaRes.results) {
    for (const forbidden of ["Action", "Adventure", "War", "Science Fiction", "Fantasy", "Horror", "Animation"]) {
      assert.ok(!r.media.genres.includes(forbidden), `Intimate Drama leaked ${forbidden}: ${r.media.title}`);
    }
    assert.ok(!/Favourite\s+#\d+/i.test(r.whyItMatches), `Placeholder ID leaked: ${r.whyItMatches}`);
  }
  console.log(`PASS 2: Intimate Drama returned ${dramaRes.results.length} titles with 0 Action/War/Sci-Fi leaks.`);

  // 3. Unsupported explicit query returns honest 0 results (never unrelated fallback)
  const unsupportedRes = await FindMyTypeEngine.execute(
    { mediaType: "movie", naturalQuery: "Movies with explicit sex scenes" },
    { watchedMediaIds: [] },
    undefined
  );
  assert.equal(unsupportedRes.results.length, 0, "Unsupported explicit query returned fallback titles");
  console.log("PASS 3: Unsupported explicit query returned 0 results.");

  // 4. Midnight Noir mood excludes Family/Animation/Comedy
  const noirRes = await FindMyTypeEngine.execute(
    { mediaType: "movie", mood: "noir", genreIds: [80, 53] },
    { watchedMediaIds: [] },
    undefined
  );
  for (const r of noirRes.results) {
    for (const forbidden of ["Family", "Animation", "Music", "Comedy"]) {
      assert.ok(!r.media.genres.includes(forbidden), `Midnight Noir leaked ${forbidden}: ${r.media.title}`);
    }
  }
  console.log(`PASS 4: Midnight Noir returned ${noirRes.results.length} titles with 0 Family/Comedy/Animation leaks.`);

  console.log("ALL DEC 16 PERMANENT REGRESSIONS PASSED.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
