import assert from "node:assert/strict";
import { createRequire } from "node:module";

// Load the real route with a process-local database fixture. Never access a hosted project.
const require = createRequire(import.meta.url);
const serverModule = require.resolve("../src/lib/supabase/server.ts");
const writes = [];
let failWrite = true;
const client = {
  auth: { getUser: async () => ({ data: { user: { id: "fixture" } } }) },
  from(table) {
    const query = {
      select: () => query,
      eq: () => query,
      maybeSingle: async () => ({ data: { id: "fixture" } }),
      insert: async row => {
        assert.equal(table, "this_or_that_choices");
        writes.push(row);
        return { error: failWrite ? { message: "fixture failure" } : null };
      },
      then: resolve => Promise.resolve({ data: [] }).then(resolve),
    };
    return query;
  },
};
require.cache[serverModule] = { loaded: true, exports: { createClient: async () => client } };
const { POST } = require("../src/app/api/user/this-or-that/route.ts");
const args = { accountId: "fixture", itemAId: "tmdb-movie-278", itemBId: "tmdb-movie-550", chosenItemId: "tmdb-movie-550", mediaType: "movie" };
async function submit(changes) {
  const response = await POST(new Request("https://cinnoir.invalid/vote", {
    method: "POST", body: JSON.stringify({ ...args, ...changes }),
  }));
  return response.status;
}
assert.equal(await submit({ accountId: "another" }), 409);
assert.equal(await submit({ mediaType: "tv" }), 400);
assert.equal(await submit({ itemAId: "m-2" }), 400);
assert.equal(await submit({ chosenItemId: "unknown" }), 400);
assert.equal(await submit({ outcome: "skip" }), 200);
assert.equal(writes.length, 0);
assert.equal(await submit({}), 503);
failWrite = false;
assert.equal(await submit({}), 200);
assert.equal(await submit({ outcome: "like_both", chosenItemId: "both" }), 200);
assert.equal(writes.length, 3);
assert.ok(writes.every(row => row.user_id === "fixture"));
console.log("Comparison save fixtures passed");
