import assert from "node:assert/strict";
import {
  THIS_OR_THAT_CATEGORIES,
  normalizeCategory,
  itemMatchesCategory,
  buildValidatedMatchups,
} from "../src/lib/thisOrThatPairing";
import { MediaDataService } from "../src/services/tmdb";
import { requireLiveTmdb } from "./live-tmdb-preflight.mjs";

function testCategoryRules() {
  console.log("1. Testing category normalization and matching rules...");
  assert.equal(normalizeCategory("Action"), "Action");
  assert.equal(normalizeCategory("science fiction"), "Science Fiction");
  assert.equal(normalizeCategory("unknown"), "All");
  assert.ok(THIS_OR_THAT_CATEGORIES.includes("Psychological"));
  assert.ok(THIS_OR_THAT_CATEGORIES.includes("Revenge"));
  assert.ok(THIS_OR_THAT_CATEGORIES.includes("Survival"));

  const jailer = {
    id: "tmdb-movie-9991",
    title: "Jailer 2",
    type: "movie",
    posterUrl: "https://image.tmdb.org/t/p/w500/jailer.jpg",
    genres: ["Action", "Thriller"],
    synopsis: "An action thriller.",
  };
  const ninetySix = {
    id: "tmdb-movie-9992",
    title: "96",
    type: "movie",
    posterUrl: "https://image.tmdb.org/t/p/w500/96.jpg",
    genres: ["Romance", "Drama"],
    synopsis: "Two high school sweethearts reunite after 22 years.",
  };
  const vikram = {
    id: "tmdb-movie-9993",
    title: "Vikram",
    type: "movie",
    posterUrl: "https://image.tmdb.org/t/p/w500/vikram.jpg",
    genres: ["Action", "Crime"],
    synopsis: "A special investigator takes on a syndicate.",
  };
  const bb = {
    id: "tmdb-tv-1396",
    title: "Breaking Bad",
    type: "tv",
    posterUrl: "https://image.tmdb.org/t/p/w500/bb.jpg",
    genres: ["Drama", "Crime"],
    synopsis: "A chemistry teacher turns to manufacturing.",
  };

  assert.equal(itemMatchesCategory(jailer, "Action"), true);
  assert.equal(itemMatchesCategory(ninetySix, "Action"), false);
  assert.equal(itemMatchesCategory(ninetySix, "Romance"), true);

  // Ensure Jailer 2 and 96 NEVER pair under Action
  const actionPool = [jailer, ninetySix, vikram, bb];
  const actionMatchups = buildValidatedMatchups(actionPool, "Action", new Set(), 10);
  assert.equal(actionMatchups.length, 1);
  const pairIds = [actionMatchups[0].itemA.id, actionMatchups[0].itemB.id].sort();
  assert.deepEqual(pairIds, ["tmdb-movie-9991", "tmdb-movie-9993"]);
  assert.equal(actionMatchups[0].itemA.type, "movie");
  assert.equal(actionMatchups[0].itemB.type, "movie");
  console.log("   PASS: Jailer 2 vs 96 prevented; strict same-type enforced.");
}

async function testLive100Matchups() {
  console.log("2. Generating and auditing >= 100 live This or That matchups...");
  const testCategories = [
    "All",
    "Action",
    "Comedy",
    "Romance",
    "Horror",
    "Thriller",
    "Drama",
    "Science Fiction",
    "Crime",
  ];
  const seenPairs = new Set();
  let totalGenerated = 0;
  let typeCollisions = 0;
  let identicalPairs = 0;
  let categoryViolations = 0;
  let repeats = 0;

  for (const mediaType of ["movie", "tv"]) {
    for (const cat of testCategories) {
      for (let page = 1; page <= 2; page++) {
        const matchups = await MediaDataService.getThisOrThatMatchups(mediaType, page, cat);
        for (const m of matchups) {
          totalGenerated++;
          if (m.itemA.type !== mediaType || m.itemB.type !== mediaType || m.itemA.type !== m.itemB.type) {
            typeCollisions++;
          }
          if (m.itemA.id === m.itemB.id) {
            identicalPairs++;
          }
          if (cat !== "All") {
            if (!itemMatchesCategory(m.itemA, cat) || !itemMatchesCategory(m.itemB, cat)) {
              categoryViolations++;
            }
          }
          const pk = `${cat}::${[m.itemA.id, m.itemB.id].sort().join("::")}`;
          if (seenPairs.has(pk)) {
            repeats++;
          }
          seenPairs.add(pk);
        }
      }
    }
  }

  console.log(
    `   Audited ${totalGenerated} matchups: typeCollisions=${typeCollisions}, identicalPairs=${identicalPairs}, categoryViolations=${categoryViolations}, crossPageRepeats=${repeats}`
  );
  assert.ok(totalGenerated >= 100, `Expected >= 100 matchups, got ${totalGenerated}`);
  assert.equal(typeCollisions, 0, "Expected 0 movie/TV collisions");
  assert.equal(identicalPairs, 0, "Expected 0 identical pairs");
  assert.equal(categoryViolations, 0, "Expected 0 category violations");
  console.log("   PASS: 100+ matchups passed with 0 collisions, 0 identical pairs, 0 category violations.");
}

async function main() {
  testCategoryRules();
  if (!process.argv.includes("--live")) {
    console.log("Deterministic category checks passed. Use --live for the 100-matchup acceptance test.");
    return;
  }
  await requireLiveTmdb();
  await testLive100Matchups();
  console.log("ALL THIS OR THAT ACCURACY TESTS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
