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
const cacheNames = ["cinnoir-static-v3", "cinnoir-static-v4", "other-cache"];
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
assert.deepEqual(deleted, ["cinnoir-static-v3"]);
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


const trackerPageSource = readFileSync(
  new URL("../src/app/noirtracker/page.tsx", import.meta.url),
  "utf8"
);
const trackerStoreSource = readFileSync(
  new URL("../src/store/useCinnoirStore.ts", import.meta.url),
  "utf8"
);
const trackerHydrationEffect = trackerPageSource.slice(
  trackerPageSource.indexOf("const { data: trackerSwr"),
  trackerPageSource.indexOf("const handleTrackItem")
);
assert.match(trackerHydrationEffect, /hydrateTracker\(trackerSwr\)/);
assert.doesNotMatch(
  trackerHydrationEffect,
  /trackShow\(|trackMovie\(|markSeasonWatched\(|toggleMovieReminder\(|setMovieWatched\(/
);
assert.match(trackerPageSource, /seasonRatingsSwr\?\.ratings/);
assert.doesNotMatch(trackerPageSource, /seasonRatingsSwr\?\.seasonRatings/);
assert.match(trackerStoreSource, /hydrateTracker: \(payload\) =>/);
assert.match(trackerStoreSource, /Number\.isSafeInteger\(episode\.season_number\)/);
assert.doesNotMatch(
  trackerStoreSource.slice(
    trackerStoreSource.indexOf("hydrateTracker: (payload) =>"),
    trackerStoreSource.indexOf("trackShow: (mediaId, status")
  ),
  /season_number \|\| 1|episode_number \|\| 1/
);
console.log("NOIRTRACKER hydrates server reads without replaying mutations or inventing episode identities.");
