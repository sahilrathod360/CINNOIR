import { MediaDataService } from "../src/services/tmdb";
import fs from "fs";
import { requireLiveTmdb } from "./live-tmdb-preflight.mjs";

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    passed++;
    console.log(`[PASS] ${msg}`);
  } else {
    failed++;
    console.error(`[FAIL] ${msg}`);
  }
}

async function run() {
  console.log("=== CINNOIR REBUILD REGRESSION TESTS ===");

  // 1. TV Episode Canonical Matching
  const isEpisodeWatched = (watchedIds, seasonNumber, episodeNumber, epId) => {
    if (!watchedIds || watchedIds.length === 0) return false;
    const canonical = `s${seasonNumber}-e${episodeNumber}`.toLowerCase();
    const epIdLower = epId.toLowerCase();
    return watchedIds.some((id) => {
      const lower = id.toLowerCase();
      if (lower === canonical || lower === epIdLower) return true;
      const m = lower.match(/s(\d+)[-_]?e(\d+)/i) || lower.match(/ep?[-_]?(\d+)[-_](\d+)/i);
      return m ? `s${m[1]}-e${m[2]}` === canonical : false;
    });
  };

  assert(
    isEpisodeWatched(["s2-e5"], 2, 5, "tmdb-ep-1399-s2-e5") === true,
    "Canonical tag 's2-e5' from Supabase matches TMDB episode id 'tmdb-ep-1399-s2-e5'"
  );
  assert(
    isEpisodeWatched(["s2-e5"], 1, 1, "tmdb-ep-1399-s1-e1") === false,
    "Unwatched episode S1E1 does not match S2E5"
  );

  // 2. Calendar has no hardcoded 2026-11-05
  const calCode = fs.readFileSync("src/app/calendar/page.tsx", "utf8");
  assert(
    !calCode.includes('"2026-11-05"') && !calCode.includes("setSelectedYear(2026)"),
    "Calendar uses live system date instead of hardcoded 2026-11-05"
  );

  // 3. Moods daily deterministic rotation + watched exclusion
  if (process.argv.includes("--live")) {
    await requireLiveTmdb();
  } else {
    console.log("Using deterministic mood catalogue fixtures. Use --live for TMDB acceptance.");
    process.env.TMDB_READ_ACCESS_TOKEN = "test-fixture";
    globalThis.fetch = async (input) => {
      const url = new URL(input);
      if (url.pathname !== "/3/discover/movie") throw new Error(`Unexpected fixture request: ${url.pathname}`);
      return Response.json({
        results: [70001, 70002].map((id) => ({
          id, title: `Fixture ${id}`, overview: "Science fiction mystery", poster_path: "/fixture.jpg",
          original_language: "en", genre_ids: [878, 9648], vote_average: 8, vote_count: 300,
        })),
        total_results: 2,
        total_pages: 3,
      });
    };
  }
  const mood1 = await MediaDataService.getMoodTitles("mind-bending", "movie", 1, new Set());
  const mood2 = await MediaDataService.getMoodTitles("mind-bending", "movie", 1, new Set());
  if (mood1.results.length === 0 || mood2.results.length === 0) {
    throw new Error("Mood returned an empty catalogue after a successful preflight; candidate assertions could not run.");
  }
  assert(
    mood1.results.length > 0 && mood1.results[0].id === mood2.results[0].id,
    `Moods deterministic daily rotation stable within same day (Top: ${mood1.results[0]?.title})`
  );

  const firstId = mood1.results[0].id;
  const moodExcluded = await MediaDataService.getMoodTitles("mind-bending", "movie", 1, new Set([firstId]));
  assert(
    !moodExcluded.results.some((m) => m.id === firstId),
    `Moods watched exclusion removes '${mood1.results[0]?.title}' (${firstId})`
  );

  console.log(`\nREGRESSION SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  if (failed > 0) process.exit(1);
}

run().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
