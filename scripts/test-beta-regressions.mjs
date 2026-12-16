import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { loadUserTasteContext } from "../src/lib/supabase/userTasteContext";

const results = {
  profiles: { favorite_movie_ids: ["tmdb-movie-550"], favorite_tv_ids: ["tmdb-tv-550"] },
  user_ratings: [{ media_id: "tmdb-movie-550", rating: 4 }],
};
const supabase = {
  from(table) {
    const data = results[table] ?? [];
    const query = {
      select: () => query,
      eq: () => query,
      order: () => query,
      limit: () => query,
      maybeSingle: async () => ({ data }),
      then: (resolve) => Promise.resolve({ data }).then(resolve),
    };
    return query;
  },
};
const taste = await loadUserTasteContext(supabase, "fixture", { enrichMetadataLimit: 0, bypassCache: true });
const movie = taste.libraryItems.find((item) => item.mediaId === "tmdb-movie-550");
const tv = taste.libraryItems.find((item) => item.mediaId === "tmdb-tv-550");
assert.equal(movie.rating, 4);
assert.equal(movie.isFavorite, true);
assert.equal(movie.isWatched, true);
assert.equal(tv.rating, undefined);
assert.equal(tv.isFavorite, true);
assert.equal(tv.isWatched, false);
assert.equal(taste.exclusionEngine.isWatched({ tmdbId: 550, type: "tv", title: "Same number" }), false);
console.log("Favourite-only titles remain eligible and actual ratings are preserved.");

const handlers = new Map();
const deleted = [];
let claimed = false;
let completed;
const cacheNames = ["cinnoir-static-v3", "cinnoir-static-v4", "cinnoir-static-v5", "cinnoir-static-v6", "other-cache"];
runInNewContext(readFileSync(new URL("../public/sw.js", import.meta.url), "utf8"), {
  URL,
  Response,
  fetch: async () => { throw new Error("Offline"); },
  caches: {
    keys: async () => cacheNames,
    delete: async (name) => { deleted.push(name); },
  },
  self: {
    location: { origin: "https://example.test" },
    clients: { claim: async () => { claimed = true; } },
    addEventListener: (name, handler) => handlers.set(name, handler),
  },
});
handlers.get("activate")({ waitUntil: (promise) => { completed = promise; } });
await completed;
assert.deepEqual(deleted, ["cinnoir-static-v3", "cinnoir-static-v4", "cinnoir-static-v5"]);
assert.equal(claimed, true);

function navigate(path) {
  let response;
  handlers.get("fetch")({
    request: { url: `https://example.test${path}`, method: "GET", mode: "navigate" },
    respondWith: (promise) => { response = promise; },
  });
  return response;
}
assert.equal(navigate("/profile"), undefined);
assert.equal(navigate("/api/auth/user"), undefined);
const offline = await navigate("/discover");
assert.equal(offline.status, 503);
assert.match(await offline.text(), /Retry Connection/);
console.log("Worker activation preserves unrelated caches and public navigation has an offline fallback.");

const { useCinnoirStore } = await import("../src/store/useCinnoirStore");
const originalFetch = globalThis.fetch;
let activeAccount = "qa-a";
let emptyTracker = false;
const trackerCalls = [];
let resolveFirstRatings;
const firstRatings = new Promise((resolve) => { resolveFirstRatings = resolve; });
try {
  globalThis.fetch = async (path, options) => {
    if (path === "/api/user/tracker") {
      trackerCalls.push(options?.method ?? "GET");
      const media_id = "tmdb-tv-77";
      return Response.json({
        trackedShows: emptyTracker ? [] : [{ media_id, status: "watching" }],
        trackedMovies: emptyTracker ? [] : [{ media_id: "tmdb-movie-77", reminder_enabled: false }],
        trackedEpisodes: [{ media_id, season_number: 2, episode_number: 4 },
          { media_id, season_number: 2, episode_number: 4 }, { media_id }],
      });
    }
    if (path === "/api/auth/user") {
      return Response.json(activeAccount ? { user: { id: activeAccount } } : { user: null });
    }
    if (path === "/api/user/ratings") {
      if (activeAccount === "qa-a") return firstRatings;
      return Response.json({ ratings: [{ media_id: "tmdb-tv-77", rating: 4 }] });
    }
    return Response.json({});
  };

  await useCinnoirStore.getState().checkAuth(true);
  activeAccount = "qa-b";
  await useCinnoirStore.getState().checkAuth(true);
  resolveFirstRatings(Response.json({ ratings: [{ media_id: "tmdb-movie-77", rating: 5 }] }));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(useCinnoirStore.getState().currentUser?.id, "qa-b");
  assert.deepEqual(Object.keys(useCinnoirStore.getState().userRatings), ["tmdb-tv-77"]);
  assert.deepEqual(useCinnoirStore.getState().trackedShows["tmdb-tv-77"].watchedEpisodeIds, ["s2-e4"]);
  assert.equal(useCinnoirStore.getState().trackedMovies["tmdb-movie-77"].reminderEnabled, false);
  emptyTracker = true;
  await useCinnoirStore.getState().checkAuth(true);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(useCinnoirStore.getState().trackedShows, {});
  assert.deepEqual(useCinnoirStore.getState().trackedMovies, {});
  assert.ok(trackerCalls.every(method => method === "GET"));

  activeAccount = null;
  await useCinnoirStore.getState().checkAuth(true);
  assert.equal(useCinnoirStore.getState().currentUser, null);
  assert.deepEqual(useCinnoirStore.getState().userRatings, {});
  assert.deepEqual(useCinnoirStore.getState().notifications, []);
  console.log("A late ratings response cannot overwrite the next account, and an expired session clears private state.");
} finally {
  globalThis.fetch = originalFetch;
}
