import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { useCinnoirStore } from "../src/store/useCinnoirStore";
import {
  checkWatchedInSets,
  cleanAndFilterWatchlistRows,
} from "../src/lib/supabase/watchlistRules";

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
  console.log("=== CINNOIR WATCHLIST SIMPLIFICATION & INTEGRITY TESTS ===");

  // Reset store cleanly before unit tests
  useCinnoirStore.setState({
    currentUser: null,
    watchlist: {},
    userRatings: {},
    trackedMovies: {},
    trackedShows: {},
    reviews: [],
  });

  // 1. Add an unwatched movie
  await test("1. Add unwatched movie creates Watchlist entry only (no rating/review/watched/tracker)", async () => {
    const store = useCinnoirStore.getState();
    store.setWatchlistStatus("872585", "want_to_watch");
    const next = useCinnoirStore.getState();
    assert.equal(next.watchlist["872585"]?.status, "want_to_watch");
    assert.equal(next.userRatings["872585"], undefined);
    assert.equal(next.trackedMovies["872585"], undefined);
    assert.equal(next.reviews.length, 0);
  });

  // 2. Add an unwatched TV show
  await test("2. Add unwatched TV show creates Watchlist entry only (no rating/review/watched/tracker)", async () => {
    const store = useCinnoirStore.getState();
    store.setWatchlistStatus("76331", "want_to_watch");
    const next = useCinnoirStore.getState();
    assert.equal(next.watchlist["76331"]?.status, "want_to_watch");
    assert.equal(next.userRatings["76331"], undefined);
    assert.equal(next.trackedShows["76331"], undefined);
  });

  // 3. Remove a Watchlist entry
  await test("3. Remove Watchlist entry deletes only Watchlist association", async () => {
    const store = useCinnoirStore.getState();
    store.setWatchlistStatus("872585", null);
    assert.equal(useCinnoirStore.getState().watchlist["872585"], undefined);
    assert.equal(useCinnoirStore.getState().watchlist["76331"]?.status, "want_to_watch");
  });

  // 4. Mark a Watchlist movie as watched
  await test("4. Marking a Watchlist movie as watched removes it immediately & preserves watched record", async () => {
    const store = useCinnoirStore.getState();
    store.setWatchlistStatus("872585", "want_to_watch");
    assert.equal(useCinnoirStore.getState().watchlist["872585"]?.status, "want_to_watch");

    store.setMovieWatched("872585", true);
    const after = useCinnoirStore.getState();
    assert.equal(after.watchlist["872585"], undefined);
    assert.equal(after.trackedMovies["872585"]?.isWatched, true);
  });

  // 5. Mark a Watchlist TV show as watched
  await test("5. Marking a Watchlist TV show as watched removes it immediately & preserves tracker record", async () => {
    const store = useCinnoirStore.getState();
    store.trackShow("76331", "completed");
    store.setWatchlistStatus("76331", "watched");
    const after = useCinnoirStore.getState();
    assert.equal(after.watchlist["76331"], undefined);
    assert.equal(after.trackedShows["76331"]?.status, "completed");
  });

  // 6. Rating a Watchlist title removes it immediately
  await test("6. Rating a Watchlist title removes it from Watchlist and preserves rating", async () => {
    const store = useCinnoirStore.getState();
    store.setWatchlistStatus("157336", "want_to_watch");
    assert.equal(useCinnoirStore.getState().watchlist["157336"]?.status, "want_to_watch");

    store.setRating("157336", 5);
    const after = useCinnoirStore.getState();
    assert.equal(after.watchlist["157336"], undefined);
    assert.equal(after.userRatings["157336"]?.rating, 5);
  });

  // 7. Attempt to add already-watched movie
  await test("7. Attempt to add already-watched movie is blocked", async () => {
    const store = useCinnoirStore.getState();
    store.setWatchlistStatus("872585", "want_to_watch");
    assert.equal(useCinnoirStore.getState().watchlist["872585"], undefined);
    store.setWatchlistStatus("157336", "want_to_watch");
    assert.equal(useCinnoirStore.getState().watchlist["157336"], undefined);
  });

  // 8. Attempt to add already-watched TV show
  await test("8. Attempt to add already-watched TV show is blocked", async () => {
    const store = useCinnoirStore.getState();
    store.setWatchlistStatus("76331", "want_to_watch");
    assert.equal(useCinnoirStore.getState().watchlist["76331"], undefined);
  });

  // 9. Server-side watched identity check & safe cleanup
  await test("9. cleanAndFilterWatchlistRows removes ONLY watched entries and preserves valid future entries", async () => {
    const deletedIds = [];
    const libraryClearedIds = [];
    const mockSupabase = {
      from(table) {
        const state = { table, eqs: {}, inIds: null };
        const builder = {
          select() {
            return builder;
          },
          eq(col, val) {
            state.eqs[col] = val;
            return builder;
          },
          delete() {
            state.op = "delete";
            return builder;
          },
          update() {
            state.op = "update";
            return builder;
          },
          in(_col, ids) {
            if (state.table === "watchlist_items" && state.op === "delete") {
              deletedIds.push(...ids);
            }
            if (state.table === "user_library_items" && state.op === "update") {
              libraryClearedIds.push(...ids);
            }
            return Promise.resolve({ data: [], error: null });
          },
          then(resolve) {
            if (state.table === "user_library_items") {
              return resolve({
                data: [{ media_id: "tmdb-movie-100", tmdb_id: 100, is_watched: true, rating: null, watched_date: null }],
                error: null,
              });
            }
            if (state.table === "user_ratings") {
              return resolve({
                data: [{ media_id: "tmdb-movie-200", rating: 4 }],
                error: null,
              });
            }
            if (state.table === "cinema_journal_entries") {
              return resolve({
                data: [{ media_id: "tmdb-movie-300" }],
                error: null,
              });
            }
            if (state.table === "tracked_movies") {
              return resolve({ data: [], error: null });
            }
            if (state.table === "tracked_shows") {
              return resolve({ data: [], error: null });
            }
            return resolve({ data: [], error: null });
          },
        };
        return builder;
      },
    };

    const rows = [
      { media_id: "tmdb-movie-100", status: "want_to_watch", added_at: "2026-11-01T00:00:00Z" }, // watched in library
      { media_id: "tmdb-movie-200", status: "want_to_watch", added_at: "2026-11-02T00:00:00Z" }, // rated
      { media_id: "tmdb-movie-300", status: "want_to_watch", added_at: "2026-11-03T00:00:00Z" }, // journal
      { media_id: "tmdb-movie-400", status: "watched", added_at: "2026-11-04T00:00:00Z" },       // legacy watched status
      { media_id: "tmdb-movie-999", status: "want_to_watch", added_at: "2026-11-05T00:00:00Z" }, // valid future movie!
      { media_id: "tmdb-tv-888", status: "want_to_watch", added_at: "2026-11-06T00:00:00Z" },    // valid future TV!
    ];

    const valid = await cleanAndFilterWatchlistRows(mockSupabase, "user-1", rows);
    assert.deepEqual(
      valid.map((r) => r.media_id),
      ["tmdb-movie-999", "tmdb-tv-888"]
    );
    assert.deepEqual(deletedIds.sort(), [
      "tmdb-movie-100",
      "tmdb-movie-200",
      "tmdb-movie-300",
      "tmdb-movie-400",
    ]);
    assert.deepEqual(libraryClearedIds.sort(), [
      "tmdb-movie-100",
      "tmdb-movie-200",
      "tmdb-movie-300",
      "tmdb-movie-400",
    ]);

    const typedHistory = {
      reasons: new Map([["tmdb-movie-100", "Already in your watched history."]]),
    };
    assert.equal(checkWatchedInSets(typedHistory, "100", undefined, "movie").isWatched, true);
    assert.equal(checkWatchedInSets(typedHistory, "100", undefined, "tv").isWatched, false);
    assert.equal(checkWatchedInSets(typedHistory, "100").isWatched, false);
  });

  // 10. UI & Letterboxd source checks
  await test("10. Watchlist page UI & Letterboxd import compatibility checks", async () => {
    const pageSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/watchlist/page.tsx"),
      "utf8"
    );
    assert.ok(pageSrc.includes("Your watchlist is waiting."));
    assert.ok(pageSrc.includes("Save movies and TV shows you plan to watch next."));
    assert.ok(pageSrc.includes('href="/discover"'));
    assert.ok(!pageSrc.includes("Already Watched"));
    assert.ok(!pageSrc.includes('"dropped"'));

    const importSrc = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/user/import-letterboxd/route.ts"),
      "utf8"
    );
    assert.ok(!importSrc.includes('status: item.isWatched ? "watched" : "want_to_watch"'));
    assert.ok(importSrc.includes('status: "want_to_watch"'));
  });

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main();
