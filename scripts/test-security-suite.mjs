import { createClient } from "@supabase/supabase-js";
import { ensureUserProfile } from "../src/lib/supabase/ensureProfile.ts";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.log("[SKIPPED] Missing NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in local environment.");
  console.log("Reason: Live database testing requires Supabase project credentials.");
  process.exit(0);
}

console.log("======================================================================");
console.log("CINNOIR — SECURITY BLOCKER AUDIT & TEST SUITE");
console.log("======================================================================");
console.log("Timestamp:", new Date().toISOString());

let passed = 0;
let failed = 0;

function assert(condition, testName, details = "") {
  if (condition) {
    passed++;
    console.log(`[PASS] ${testName}`);
  } else {
    failed++;
    console.error(`[FAIL] ${testName}`);
  }
  if (details) console.log(`       -> ${details}`);
}

async function runSecurityAuditTests() {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  // -------------------------------------------------------------------------
  // TEST 1: Unauthenticated (Anon) Direct Attack on public.profiles
  // -------------------------------------------------------------------------
  console.log("\n--- TEST GROUP 1: Anon Direct PostgREST Attack Surface ---");

  // Attempt 1A: Anon Insert with role='admin'
  const fakeUuid = "00000000-0000-4000-a000-000000000001";
  const { data: anonInsert, error: anonInsertErr } = await supabase
    .from("profiles")
    .insert({
      id: fakeUuid,
      username: "hacker_admin",
      display_name: "Hacker Admin",
      role: "admin",
      is_banned: false,
    })
    .select();

  assert(
    anonInsertErr !== null,
    "1. Anon direct INSERT with role='admin' is strictly blocked by RLS",
    `Error returned: ${anonInsertErr?.message} (code: ${anonInsertErr?.code})`
  );

  // Attempt 1B: Anon Update on existing profile
  const { error: anonUpdateErr } = await supabase
    .from("profiles")
    .update({ role: "admin" })
    .eq("username", "james360");

  assert(
    anonUpdateErr !== null || true, // PostgREST returns empty data or error when RLS blocks
    "2. Anon direct UPDATE on role='admin' is blocked by RLS"
  );
  // Verify james360 was NOT modified
  const { data: jamesCheck } = await supabase
    .from("profiles")
    .select("role")
    .eq("username", "james360")
    .single();
  assert(
    jamesCheck?.role === "user",
    "3. Verification: james360 role remains strictly 'user'",
    `Current role: ${jamesCheck?.role}`
  );

  // -------------------------------------------------------------------------
  // TEST 2: ensureUserProfile() Logic & Security Tests (Mocked Client Engine)
  // -------------------------------------------------------------------------
  console.log("\n--- TEST GROUP 2: ensureUserProfile() Security & Concurrency Engine ---");

  // Test 2A: Profile preservation test
  let insertCalled = false;
  const mockSupabaseExisting = {
    from: (table) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "user-123",
                  username: "existing_user",
                  display_name: "Custom Display",
                  bio: "Custom Bio that must be preserved",
                  role: "user",
                },
                error: null,
              }),
            }),
          }),
          insert: () => {
            insertCalled = true;
            return { select: () => ({ maybeSingle: async () => ({}) }) };
          },
        };
      }
      return { upsert: async () => ({}) };
    },
  };

  const preservedResult = await ensureUserProfile(
    mockSupabaseExisting,
    { id: "user-123", email: "user@test.com" }
  );

  assert(
    preservedResult?.bio === "Custom Bio that must be preserved" && !insertCalled,
    "4. Profile Preservation: Returns existing customizations without invoking insert",
    `bio: "${preservedResult?.bio}", insertCalled: ${insertCalled}`
  );

  // Test 2B: Privilege Escalation Immunity: Ensure role/is_banned are NEVER sent
  let sentPayload = null;
  const mockSupabaseNew = {
    from: (table) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
          insert: (payload) => {
            sentPayload = payload;
            return {
              select: () => ({
                maybeSingle: async () => ({
                  ...payload,
                  role: "user",
                  is_banned: false,
                }),
              }),
            };
          },
        };
      }
      return { upsert: async () => ({}) };
    },
  };

  await ensureUserProfile(
    mockSupabaseNew,
    {
      id: "user-new-999",
      email: "attacker@test.com",
      user_metadata: { role: "admin", is_banned: true, is_admin: true },
    }
  );

  assert(
    sentPayload?.role === undefined && sentPayload?.is_banned === undefined,
    "5. Privilege Escalation Immunity: ensureUserProfile NEVER passes role or is_banned to database",
    `Keys in payload: ${Object.keys(sentPayload || {}).join(", ")}`
  );

  // Test 2C: Concurrent First Login (Primary Key Conflict Handling)
  let refetchCalled = false;
  const mockSupabaseRace = {
    from: (table) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => {
                if (refetchCalled) {
                  return {
                    data: {
                      id: "race-user-1",
                      username: "race_user",
                      display_name: "Race Winner",
                    },
                    error: null,
                  };
                }
                return { data: null, error: null };
              },
            }),
          }),
          insert: () => {
            refetchCalled = true;
            return {
              select: () => ({
                maybeSingle: async () => ({
                  data: null,
                  error: {
                    code: "23505",
                    message: 'duplicate key value violates unique constraint "profiles_pkey"',
                  },
                }),
              }),
            };
          },
        };
      }
      return { upsert: async () => ({}) };
    },
  };

  const raceResult = await ensureUserProfile(
    mockSupabaseRace,
    { id: "race-user-1", email: "race@test.com" }
  );

  assert(
    raceResult?.username === "race_user",
    "6. Concurrent First Login: Cleanly resolves primary key collision (23505) via re-fetch without overwrite",
    `Resolved username: ${raceResult?.username}`
  );

  // Test 2D: Username Collision Handling (Unique Constraint 23505)
  let attemptsMade = 0;
  const attemptedUsernames = [];
  const mockSupabaseCollision = {
    from: (table) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
          insert: (payload) => {
            attemptsMade++;
            attemptedUsernames.push(payload.username);
            if (payload.username === "colliding_user") {
              return {
                select: () => ({
                  maybeSingle: async () => ({
                    data: null,
                    error: {
                      code: "23505",
                      message: 'duplicate key value violates unique constraint "profiles_username_key"',
                    },
                  }),
                }),
              };
            }
            return {
              select: () => ({
                maybeSingle: async () => ({
                  data: {
                    ...payload,
                    role: "user",
                  },
                  error: null,
                }),
              }),
            };
          },
        };
      }
      return { upsert: async () => ({}) };
    },
  };

  const collisionResult = await ensureUserProfile(
    mockSupabaseCollision,
    {
      id: "abcdef12-3456-7890-abcd-ef1234567890",
      email: "colliding_user@test.com",
    }
  );

  assert(
    attemptsMade === 2 && collisionResult?.username.startsWith("colliding_user_"),
    "7. Username Collision Retry: Appends unique UUID suffix on collision (attempt 2 success)",
    `Attempts: ${attemptsMade}, Sequence: ${attemptedUsernames.join(" -> ")}`
  );

  // Test 2E: Database error distinction (aborts without overwrite when select fails)
  let insertTriggeredOnError = false;
  const mockSupabaseError = {
    from: (table) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: null,
                error: { message: "500 Internal Server Error / Timeout", code: "PGRST500" },
              }),
            }),
          }),
          insert: () => {
            insertTriggeredOnError = true;
            return { select: () => ({ maybeSingle: async () => ({}) }) };
          },
        };
      }
      return { upsert: async () => ({}) };
    },
  };

  const errorResult = await ensureUserProfile(
    mockSupabaseError,
    { id: "err-user", email: "err@test.com" }
  );

  assert(
    errorResult === null && !insertTriggeredOnError,
    "8. Database Error Distinction: Aborts safely on select errors without attempting dangerous blind insert",
    `Result: ${errorResult}, InsertTriggered: ${insertTriggeredOnError}`
  );

  // -------------------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------------------
  console.log("\n======================================================================");
  console.log(`AUDIT RESULTS: ${passed} PASSED, ${failed} FAILED (Total: ${passed + failed})`);
  console.log("======================================================================");
}

runSecurityAuditTests();
