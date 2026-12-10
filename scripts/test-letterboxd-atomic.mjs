import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  LetterboxdImportError,
  prepareLetterboxdReplacementDataset,
} from "../src/services/letterboxdReplacement";

function makeManualRow(overrides = {}) {
  return {
    id: "manual-1",
    media_id: "tmdb-movie-155",
    tmdb_id: 155,
    media_type: "movie",
    title: "The Dark Knight",
    release_year: 2008,
    poster_path: "/qJ2tW6WMUDux911r6m7haRef0WH.jpg",
    backdrop_path: null,
    genres: ["Action", "Crime", "Drama"],
    overview: "Batman raises the stakes...",
    is_watched: true,
    is_liked: true,
    is_favorite: true,
    in_watchlist: false,
    rating: 5,
    watched_date: "2026-01-10",
    rewatch: false,
    review_text: "Masterpiece.",
    letterboxd_uri: null,
    import_source: "manual",
    ...overrides,
  };
}

function makePreviousLetterboxdRow(overrides = {}) {
  return {
    id: "lb-prev-1",
    media_id: "tmdb-movie-27205",
    tmdb_id: 27205,
    media_type: "movie",
    title: "Inception",
    release_year: 2010,
    poster_path: "/inception.jpg",
    backdrop_path: null,
    genres: ["Science Fiction", "Action"],
    overview: "Dream heist",
    is_watched: true,
    is_liked: false,
    is_favorite: false,
    in_watchlist: false,
    rating: 4.5,
    watched_date: "2025-12-01",
    rewatch: false,
    review_text: null,
    letterboxd_uri: "https://letterboxd.com/film/inception/",
    import_source: "letterboxd",
    ...overrides,
  };
}

const sampleArchive = {
  watched: [{ name: "Parasite", year: 2019, uri: "https://letterboxd.com/film/parasite-2019/" }],
  ratings: [{ name: "Parasite", year: 2019, rating: 4.5, uri: "https://letterboxd.com/film/parasite-2019/" }],
  diary: [],
  reviews: [{ name: "Parasite", year: 2019, rating: 4.5, review: "Sharp social thriller.", uri: "https://letterboxd.com/film/parasite-2019/" }],
  likedFilms: [{ name: "Parasite", year: 2019, uri: "https://letterboxd.com/film/parasite-2019/" }],
  watchlist: [{ name: "Cure", year: 1997, uri: "https://letterboxd.com/film/cure/" }],
  favoriteFilms: [{ name: "Parasite", year: 2019, uri: "https://letterboxd.com/film/parasite-2019/" }],
  totalUniqueWatchedFilms: 1,
};

const mockMatcher = async (title, year) => {
  if (title === "Parasite" && year === 2019) {
    return {
      status: "matched",
      best: {
        tmdbId: 496243,
        mediaType: "movie",
        title: "Parasite",
        releaseYear: 2019,
        posterPath: "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg",
        backdropPath: "/TU9NIjwzjoKPwQHoHshkFcQUCG.jpg",
        genres: ["Comedy", "Thriller", "Drama"],
        overview: "All unemployed...",
      },
    };
  }
  if (title === "Cure" && year === 1997) {
    return {
      status: "matched",
      best: {
        tmdbId: 36095,
        mediaType: "movie",
        title: "Cure",
        releaseYear: 1997,
        posterPath: "/cure.jpg",
        backdropPath: null,
        genres: ["Crime", "Thriller", "Mystery"],
        overview: "Detective Takabe...",
      },
    };
  }
  if (title === "Mirzapur") {
    return {
      status: "matched",
      best: {
        tmdbId: 84105,
        mediaType: "tv",
        title: "Mirzapur",
        releaseYear: 2018,
        posterPath: "/mirzapur.jpg",
        backdropPath: null,
        genres: ["Crime", "Drama"],
        overview: "A shocking incident...",
      },
    };
  }
  if (title === "Ambiguous Film") {
    return { status: "ambiguous", candidates: [] };
  }
  return { status: "unresolved" };
};

// In-memory transactional DB simulator mimicking PostgreSQL RPC rollback semantics
function createTransactionalDbSimulator(initialRows = []) {
  let state = {
    library: [...initialRows],
    watchlist: initialRows.filter((r) => r.in_watchlist).map((r) => ({ media_id: r.media_id, import_source: r.import_source })),
    ratings: initialRows.filter((r) => r.rating).map((r) => ({ media_id: r.media_id, rating: r.rating, import_source: r.import_source })),
    reviews: initialRows.filter((r) => r.review_text).map((r) => ({ media_id: r.media_id, review_text: r.review_text, import_source: r.import_source })),
  };

  return {
    getState: () => structuredClone(state),
    runAtomicRpc(payload, options = { failMidTransaction: false }) {
      const snapshot = structuredClone(state);
      try {
        const hasPrev = state.library.some((r) => r.import_source === "letterboxd");
        if (hasPrev && !payload.p_replace_existing) {
          throw new Error("REPLACEMENT_REQUIRED");
        }
        if (payload.p_replace_existing && hasPrev) {
          state.reviews = state.reviews.filter((r) => r.import_source !== "letterboxd");
          state.ratings = state.ratings.filter((r) => r.import_source !== "letterboxd");
          state.watchlist = state.watchlist.filter((r) => r.import_source !== "letterboxd");
          state.library = state.library.filter((r) => r.import_source !== "letterboxd");
        }
        if (options.failMidTransaction) {
          throw new Error("Simulated PostgreSQL constraint failure mid-transaction");
        }
        for (const item of payload.p_library_items) {
          if (!state.library.some((r) => r.media_id === item.media_id)) {
            state.library.push({ ...item, import_source: "letterboxd" });
          }
        }
        for (const w of payload.p_watchlist_items) {
          if (!state.watchlist.some((r) => r.media_id === w.media_id)) {
            state.watchlist.push({ ...w, import_source: "letterboxd" });
          }
        }
        for (const rt of payload.p_rating_items) {
          if (!state.ratings.some((r) => r.media_id === rt.media_id)) {
            state.ratings.push({ ...rt, import_source: "letterboxd" });
          }
        }
        for (const rv of payload.p_review_items) {
          if (!state.reviews.some((r) => r.media_id === rv.media_id)) {
            state.reviews.push({ ...rv, import_source: "letterboxd" });
          }
        }
        return {
          replaced_existing: Boolean(payload.p_replace_existing && hasPrev),
          library_stored: payload.p_library_items.length,
          watchlist_stored: payload.p_watchlist_items.length,
          ratings_stored: payload.p_rating_items.length,
          reviews_stored: payload.p_review_items.length,
        };
      } catch (err) {
        // PostgreSQL automatic transaction rollback
        state = snapshot;
        throw err;
      }
    },
  };
}

async function runTests() {
  console.log("=== CINNOIR ATOMIC LETTERBOXD IMPORT & ROLLBACK TESTS ===");

  // 1. Successful first import (with manual record already present)
  const db = createTransactionalDbSimulator([makeManualRow()]);
  const firstPrep = await prepareLetterboxdReplacementDataset({
    userId: "user-test-1",
    typedData: sampleArchive,
    existingLibraryRows: db.getState().library,
    replaceExisting: false,
    matcher: mockMatcher,
  });
  assert.equal(firstPrep.requiresReplacement, false);
  assert.equal(firstPrep.preservedManualCount, 1);
  assert.equal(firstPrep.resolvedCount, 2);
  assert.equal(firstPrep.rpcPayload.p_rating_items[0].rating, 4.5);
  assert.equal(firstPrep.rpcPayload.p_review_items[0].rating, 4.5);
  db.runAtomicRpc(firstPrep.rpcPayload);
  const afterFirst = db.getState();
  assert.equal(afterFirst.library.length, 3); // 1 manual + Parasite + Cure
  assert.ok(afterFirst.library.some((r) => r.media_id === "tmdb-movie-155" && r.import_source === "manual"));
  assert.ok(afterFirst.library.some((r) => r.media_id === "tmdb-movie-496243" && r.import_source === "letterboxd"));
  assert.ok(afterFirst.watchlist.some((r) => r.media_id === "tmdb-movie-36095" && r.import_source === "letterboxd"));
  console.log("� 1. Successful first import passed (manual data preserved)");

  // 2. Repeated identical import without replaceExisting -> 409 replacement guard
  const repeatGuard = await prepareLetterboxdReplacementDataset({
    userId: "user-test-1",
    typedData: sampleArchive,
    existingLibraryRows: db.getState().library,
    replaceExisting: false,
    matcher: mockMatcher,
  });
  assert.equal(repeatGuard.requiresReplacement, true);
  assert.equal(repeatGuard.existingCount, 2);
  console.log("� 2. Replacement guard triggers cleanly without touching DB");

  // 3. Database failure during replacement -> complete rollback preserving previous Letterboxd + manual rows
  const replaceArchive = {
    watched: [{ name: "Mirzapur", year: 2018 }],
    ratings: [{ name: "Mirzapur", year: 2018, rating: 4 }],
    diary: [],
    reviews: [],
    likedFilms: [],
    watchlist: [],
    favoriteFilms: [],
  };
  const replacePrep = await prepareLetterboxdReplacementDataset({
    userId: "user-test-1",
    typedData: replaceArchive,
    existingLibraryRows: db.getState().library,
    replaceExisting: true,
    matcher: mockMatcher,
  });
  assert.equal(replacePrep.requiresReplacement, false);
  const beforeFailedReplace = db.getState();
  assert.throws(
    () => db.runAtomicRpc(replacePrep.rpcPayload, { failMidTransaction: true }),
    /Simulated PostgreSQL constraint failure/
  );
  assert.deepEqual(db.getState(), beforeFailedReplace);
  console.log("� 3. Simulated mid-transaction DB failure rolled back completely (0 lost rows)");

  // 4. Successful replacement (preserves manual Dark Knight, replaces Parasite/Cure with Mirzapur TV)
  db.runAtomicRpc(replacePrep.rpcPayload);
  const afterReplace = db.getState();
  assert.equal(afterReplace.library.length, 2);
  assert.ok(afterReplace.library.some((r) => r.media_id === "tmdb-movie-155" && r.import_source === "manual"));
  assert.ok(afterReplace.library.some((r) => r.media_id === "tmdb-tv-84105" && r.media_type === "tv" && r.import_source === "letterboxd"));
  assert.ok(!afterReplace.library.some((r) => r.media_id === "tmdb-movie-496243"));
  console.log("� 4. Successful atomic replacement + movie/TV separation + manual preservation passed");

  // 5. Repeated identical replacement is idempotent
  const idempotentPrep = await prepareLetterboxdReplacementDataset({
    userId: "user-test-1",
    typedData: replaceArchive,
    existingLibraryRows: db.getState().library,
    replaceExisting: true,
    matcher: mockMatcher,
  });
  db.runAtomicRpc(idempotentPrep.rpcPayload);
  assert.equal(db.getState().library.length, 2);
  console.log("� 5. Repeated identical replacement is idempotent");

  // 6. Invalid / empty archive rejects BEFORE DB mutation
  await assert.rejects(
    () =>
      prepareLetterboxdReplacementDataset({
        userId: "user-test-1",
        typedData: { watched: [], ratings: [], diary: [], reviews: [], likedFilms: [], watchlist: [] },
        existingLibraryRows: db.getState().library,
        replaceExisting: true,
        matcher: mockMatcher,
      }),
    (err) => err instanceof LetterboxdImportError && err.code === "EMPTY_ARCHIVE"
  );
  console.log("� 6. Invalid/empty archive rejected cleanly before DB writes");

  // 7. Provider failure during resolution aborts BEFORE DB mutation
  await assert.rejects(
    () =>
      prepareLetterboxdReplacementDataset({
        userId: "user-test-1",
        typedData: sampleArchive,
        existingLibraryRows: db.getState().library,
        replaceExisting: true,
        matcher: async () => {
          throw new Error("TMDB 503");
        },
      }),
    (err) => err instanceof LetterboxdImportError && err.code === "PROVIDER_FAILURE"
  );
  console.log("� 7. Provider failure during resolution aborts cleanly before DB writes");

  // 8. Interrupted import (AbortSignal) aborts BEFORE DB mutation
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(
    () =>
      prepareLetterboxdReplacementDataset({
        userId: "user-test-1",
        typedData: sampleArchive,
        existingLibraryRows: db.getState().library,
        replaceExisting: true,
        matcher: mockMatcher,
        signal: controller.signal,
      }),
    (err) => err instanceof LetterboxdImportError && err.code === "IMPORT_ABORTED"
  );
  console.log("� 8. Interrupted import aborts cleanly before DB writes");

  // 9. Ambiguous & unresolved title reporting
  const ambigPrep = await prepareLetterboxdReplacementDataset({
    userId: "user-test-1",
    typedData: {
      watched: [{ name: "Ambiguous Film", year: 2020 }, { name: "Unknown Indie", year: 2021 }],
      ratings: [],
      diary: [],
      reviews: [],
      likedFilms: [],
      watchlist: [],
    },
    existingLibraryRows: [],
    replaceExisting: false,
    matcher: mockMatcher,
  });
  assert.deepEqual(ambigPrep.ambiguousTitles, ["Ambiguous Film (2020)"]);
  assert.deepEqual(ambigPrep.unresolvedTitles, ["Unknown Indie (2021)"]);
  console.log("� 9. Ambiguous and unresolved titles tracked accurately");

  // 10. Migration & route concurrency/security checks
  const migSql = fs.readFileSync(
    path.join(process.cwd(), "supabase/migrations/20261208000001_atomic_letterboxd_import.sql"),
    "utf8"
  );
  assert.ok(migSql.includes("pg_advisory_xact_lock"));
  assert.ok(migSql.includes("SECURITY INVOKER"));
  assert.ok(migSql.includes("import_source = 'letterboxd'"));
  console.log("� 10. Migration contains advisory lock, SECURITY INVOKER, and provenance checks");

  console.log("=== ALL 10 LETTERBOXD ATOMICITY & ROLLBACK TESTS PASSED ===");
}

runTests().catch((err) => {
  console.error("Letterboxd atomic test failed:", err);
  process.exit(1);
});
