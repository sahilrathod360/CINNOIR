import assert from "node:assert/strict";
import { resolveCanonicalMediaIdentity, inferMediaTypeFromId } from "../src/lib/mediaIdentity";
import { WatchedExclusionEngine } from "../src/services/watchedExclusion";

console.log("=== CINNOIR CANONICAL MEDIA IDENTITY & COLLISION TESTS ===");

// 1. TV shows with numeric TMDB IDs that collide with Movies
const tvCases = [
  { id: "tmdb-tv-84105", tmdbId: 84105, name: "Mirzapur" },
  { id: "tmdb-tv-99494", tmdbId: 99494, name: "Flower of Evil (collides with Movie Hideaways)" },
  { id: "tmdb-tv-1396", tmdbId: 1396, name: "Breaking Bad" },
  { id: "tmdb-tv-93405", tmdbId: 93405, name: "Squid Game" },
  { id: "tmdb-tv-136283", tmdbId: 136283, name: "Moving" },
  { id: "tmdb-tv-66732", tmdbId: 66732, name: "Stranger Things" },
];

for (const tc of tvCases) {
  // Even if caller mistakenly passes explicitType="movie" or omits it, tmdb-tv- prefix MUST win
  const inferred = inferMediaTypeFromId(tc.id);
  assert.equal(inferred, "tv", `${tc.name}: expected inferred 'tv'`);
  const resolvedDefault = resolveCanonicalMediaIdentity(tc.id);
  assert.equal(resolvedDefault.mediaType, "tv", `${tc.name}: must resolve as 'tv'`);
  assert.equal(resolvedDefault.tmdbId, tc.tmdbId, `${tc.name}: tmdbId mismatch`);
  assert.equal(resolvedDefault.canonicalKey, tc.id, `${tc.name}: canonicalKey mismatch`);
}
console.log("✓ All 6 TV canonical identity tests passed (tmdb-tv-* never defaults to movie)");

// 2. Movie canonical identity
const movResolved = resolveCanonicalMediaIdentity("tmdb-movie-550");
assert.equal(movResolved.mediaType, "movie");
assert.equal(movResolved.tmdbId, 550);
assert.equal(movResolved.canonicalKey, "tmdb-movie-550");
console.log("✓ Movie canonical identity test passed");

// 3. Numeric ID collision isolation in WatchedExclusionEngine
const engine = new WatchedExclusionEngine({
  watchedMediaIds: ["tmdb-tv-99494", "tmdb-tv-84105", "tmdb-movie-550"],
});

// TV #99494 (Flower of Evil) IS watched; Movie #99494 (Hideaways) is NOT watched
assert.equal(
  engine.isWatched({ id: "tmdb-tv-99494", tmdbId: 99494, type: "tv", title: "Flower of Evil" }),
  true,
  "TV 99494 should be watched"
);
assert.equal(
  engine.isWatched({ id: "tmdb-movie-99494", tmdbId: 99494, type: "movie", title: "Hideaways" }),
  false,
  "Movie 99494 (Hideaways) MUST NOT be marked watched when only TV 99494 is watched"
);

// TV #84105 (Mirzapur) IS watched; Movie #84105 (Frenemies) is NOT watched
assert.equal(
  engine.isWatched({ id: "tmdb-tv-84105", tmdbId: 84105, type: "tv", title: "Mirzapur" }),
  true,
  "TV 84105 should be watched"
);
assert.equal(
  engine.isWatched({ id: "tmdb-movie-84105", tmdbId: 84105, type: "movie", title: "Frenemies" }),
  false,
  "Movie 84105 (Frenemies) MUST NOT be marked watched when only TV 84105 is watched"
);

// Movie #550 (Fight Club) IS watched; TV #550 is NOT watched
assert.equal(
  engine.isWatched({ id: "tmdb-movie-550", tmdbId: 550, type: "movie", title: "Fight Club" }),
  true,
  "Movie 550 should be watched"
);
assert.equal(
  engine.isWatched({ id: "tmdb-tv-550", tmdbId: 550, type: "tv", title: "Unrelated TV 550" }),
  false,
  "TV 550 MUST NOT be marked watched when only Movie 550 is watched"
);

console.log("✓ Movie/TV numeric ID collision isolation passed");

const imported = new WatchedExclusionEngine({
  letterboxdWatched: [
    { mediaType: "tv", title: "Mirzapur", year: 2018, tmdbId: 84105 },
    { mediaType: "movie", title: "Crash", year: 1996 },
  ],
  watchedMediaIds: ["letterboxd-2020-unmatched-title", "t-550"],
});

assert.equal(imported.isWatched({ type: "tv", title: "Mirzapur", tmdbId: 84105 }), true);
assert.equal(imported.isWatched({ type: "movie", title: "Frenemies", tmdbId: 84105 }), false);
assert.equal(imported.isWatched({ type: "movie", title: "Crash", releaseYear: 2004 }), false);
assert.equal(imported.isWatched({ type: "movie", title: "Crash", releaseYear: 1997 }), true);
assert.equal(imported.isWatched({ type: "tv", title: "Crash", releaseYear: 1996 }), false);
assert.equal(imported.isWatched({ type: "movie", title: "Unrelated", tmdbId: 2020 }), false);
assert.equal(imported.isWatched({ type: "tv", title: "Unrelated", tmdbId: 550 }), true);
assert.equal(imported.isWatched({ type: "movie", title: "Fight Club", tmdbId: 550 }), false);

console.log("Typed structured history, remakes, and legacy identifiers passed.");
console.log("=== ALL CANONICAL MEDIA IDENTITY TESTS PASSED ===");
