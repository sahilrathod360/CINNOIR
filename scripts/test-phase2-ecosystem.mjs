import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { CentralTasteEngine } from "../src/services/centralTasteEngine";
import { computeFriendCompatibility } from "../src/lib/supabase/compatibilityEngine";
import { WatchedExclusionEngine } from "../src/services/watchedExclusion";

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`[PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`[FAIL] ${name}:`, err instanceof Error ? err.message : err);
    failed++;
  }
}

async function main() {
  console.log("=== CINNOIR REFINEMENT: TASTE DNA, DOUBLE FEATURE, COLLECTIONS & REMOVALS ===");

  // 1. Taste DNA 2.0 structured sections & evidence gating
  await test("1. Taste DNA 2.0 gates insufficient evidence (< 5 signals) and builds evidence-backed sections with posters & user ratings", async () => {
    const sparse = CentralTasteEngine.computeTasteDNA2([
      {
        id: "1",
        userId: "u1",
        mediaId: "tmdb-movie-550",
        mediaType: "movie",
        title: "Fight Club",
        genres: ["Drama", "Thriller"],
        isWatched: true,
        isLiked: true,
        isFavorite: false,
        inWatchlist: false,
        rating: 4.5,
        rewatch: false,
        importSource: "manual",
      },
    ]);
    assert.equal(sparse.evidence.level, "insufficient");
    assert.equal(sparse.archetype.title, "Emerging Taste Profile");

    const richItems = Array.from({ length: 8 }).map((_, i) => ({
      id: String(i),
      userId: "u1",
      mediaId: `tmdb-movie-${100 + i}`,
      tmdbId: 100 + i,
      mediaType: i < 2 ? "tv" : "movie",
      title: `Title ${i}`,
      releaseYear: 2015 + i,
      posterPath: `https://image.tmdb.org/t/p/w500/poster${i}.jpg`,
      genres: i % 2 === 0 ? ["Thriller", "Crime"] : ["Drama", "Mystery"],
      country: i % 2 === 0 ? "South Korea" : "Japan",
      language: i % 2 === 0 ? "ko" : "ja",
      directors: ["Park Chan-wook"],
      actors: ["Song Kang-ho"],
      isWatched: true,
      isLiked: true,
      isFavorite: i < 2,
      inWatchlist: false,
      rating: i === 7 ? 2 : 4.5,
      watchedDate: `2026-10-0${i + 1}`,
      rewatch: false,
      reviewText: "Psychologically complex revenge story with moral ambiguity.",
      importSource: "manual",
    }));
    const rich = CentralTasteEngine.computeTasteDNA2(richItems, [
      { userId: "u1", itemAId: "1", itemBId: "2", chosenItemId: "1", mediaType: "movie" },
    ]);
    assert.equal(rich.evidence.level, "emerging");
    assert.ok(rich.structuredSections.length >= 6);
    const crimeSec = rich.structuredSections.find((s) => s.id === "crime-thriller-mystery");
    assert.ok(crimeSec);
    assert.ok(crimeSec.evidenceTitles.length >= 2);
    assert.ok(crimeSec.evidenceTitles[0].posterUrl?.includes("tmdb.org"));
    assert.equal(crimeSec.evidenceTitles[0].userRating, 4.5);
  });

  // 2. Double Feature watched exclusion
  await test("2. WatchedExclusionEngine excludes watched/rated/Letterboxd titles from Double Feature", async () => {
    const engine = new WatchedExclusionEngine({
      watchedMediaIds: ["tmdb-movie-872585"],
      ratedMediaIds: ["tmdb-tv-76331"],
      letterboxdWatchedTitles: [{ title: "Oldboy", year: 2003, tmdbId: 670 }],
    });
    assert.equal(
      engine.isWatched({ id: "872585", tmdbId: 872585, title: "Oppenheimer", type: "movie" }),
      true
    );
    assert.equal(
      engine.isWatched({ id: "670", tmdbId: 670, title: "Oldboy", type: "movie", releaseYear: 2003 }),
      true
    );
    assert.equal(
      engine.isWatched({ id: "157336", tmdbId: 157336, title: "Interstellar", type: "movie" }),
      false
    );
  });

  // 3. Friend Taste Compatibility
  await test("3. Friend Compatibility returns null score when < 3 shared ratings, and calculates real score when >= 3", async () => {
    const sparse = computeFriendCompatibility(
      [{ mediaId: "1", tmdbId: 1, title: "A", mediaType: "movie", rating: 5, genres: ["Drama"] }],
      [{ mediaId: "2", tmdbId: 2, title: "B", mediaType: "movie", rating: 4, genres: ["Drama"] }]
    );
    assert.equal(sparse.sufficientEvidence, false);
    assert.equal(sparse.compatibilityScore, null);
    assert.equal(sparse.statusMessage, "Not enough shared ratings yet.");

    const sufficient = computeFriendCompatibility(
      [
        { mediaId: "1", tmdbId: 1, title: "A", mediaType: "movie", rating: 5, isFavorite: true, genres: ["Drama", "Thriller"] },
        { mediaId: "2", tmdbId: 2, title: "B", mediaType: "movie", rating: 4, genres: ["Thriller"] },
        { mediaId: "3", tmdbId: 3, title: "C", mediaType: "movie", rating: 4.5, genres: ["Crime"] },
      ],
      [
        { mediaId: "1", tmdbId: 1, title: "A", mediaType: "movie", rating: 4.5, isFavorite: true, genres: ["Drama", "Thriller"] },
        { mediaId: "2", tmdbId: 2, title: "B", mediaType: "movie", rating: 4, genres: ["Thriller"] },
        { mediaId: "3", tmdbId: 3, title: "C", mediaType: "movie", rating: 2, genres: ["Comedy"] },
      ]
    );
    assert.equal(sufficient.sufficientEvidence, true);
    assert.ok(typeof sufficient.compatibilityScore === "number" && sufficient.compatibilityScore > 0);
  });

  // 4. Collections search query fix, duplicate guard, and isolation
  await test("4. Collections detail uses /api/media/search?query= and API blocks duplicates with 409 without touching Watchlist", async () => {
    const colDetailSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/collections/[id]/page.tsx"),
      "utf8"
    );
    assert.ok(colDetailSrc.includes("/api/media/search?query="));
    assert.ok(!colDetailSrc.includes("/api/media/search?q="));
    assert.ok(colDetailSrc.includes("Movies"));
    assert.ok(colDetailSrc.includes("TV Shows"));

    const colApiSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/collections/[id]/route.ts"),
      "utf8"
    );
    assert.ok(colApiSrc.includes("duplicate: true"));
    assert.ok(colApiSrc.includes("status: 409"));
    assert.ok(!colApiSrc.includes("watchlist_items"));
  });

  // 5. Removed features cleanly absent from Navbar & routes
  await test("5. Removed features (Digest, Missions, Passport, Blind Spot, Double Feature) are absent from Navbar and disk", async () => {
    const navSrc = fs.readFileSync(
      path.join(process.cwd(), "src/components/layout/Navbar.tsx"),
      "utf8"
    );
    assert.ok(!navSrc.includes("/blind-spot"));
    assert.ok(!navSrc.includes("/passport"));
    assert.ok(!navSrc.includes("/missions"));
    assert.ok(!navSrc.includes("/digest"));
    assert.ok(!navSrc.includes("/double-feature"));

    assert.equal(fs.existsSync(path.join(process.cwd(), "src/app/blind-spot")), false);
    assert.equal(fs.existsSync(path.join(process.cwd(), "src/app/passport")), false);
    assert.equal(fs.existsSync(path.join(process.cwd(), "src/app/missions")), false);
    assert.equal(fs.existsSync(path.join(process.cwd(), "src/app/digest")), false);
    assert.equal(fs.existsSync(path.join(process.cwd(), "src/app/double-feature")), false);
  });

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main();
