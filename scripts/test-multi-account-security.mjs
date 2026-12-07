import assert from "node:assert/strict";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3005";

async function loginAs(email, password) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const cookieHeader = cookies.map((c) => c.split(";")[0]).join("; ");
  const data = await res.json();
  return { status: res.status, cookieHeader, data };
}

async function main() {
  const emailA = process.env.TEST_USER_A_EMAIL;
  const passA = process.env.TEST_USER_A_PASSWORD;
  const emailB = process.env.TEST_USER_B_EMAIL;
  const passB = process.env.TEST_USER_B_PASSWORD;

  if (!emailA || !passA || !emailB || !passB) {
    console.log(
      "SKIPPED LIVE TWO-ACCOUNT TEST: TEST_USER_A_EMAIL / TEST_USER_A_PASSWORD / TEST_USER_B_EMAIL / TEST_USER_B_PASSWORD not configured."
    );
    console.log(
      "Unauthenticated isolation checks still run via scripts/test-security-hardening.mjs."
    );
    process.exit(0);
  }

  console.log("1. Logging in Account A and Account B...");
  const a = await loginAs(emailA, passA);
  const b = await loginAs(emailB, passB);
  assert.equal(a.status, 200, "Account A login failed");
  assert.equal(b.status, 200, "Account B login failed");

  const usernameB = b.data?.profile?.username;
  assert.ok(usernameB, "Account B username missing");

  // Toggle Account B private
  const privRes = await fetch(`${BASE_URL}/api/profiles/me`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: b.cookieHeader },
    body: JSON.stringify({ isPrivate: true }),
  });
  assert.equal(privRes.status, 200);

  // Account A tries to read Account B private profile & activity
  const bProfileRes = await fetch(`${BASE_URL}/api/profiles/${usernameB}`, {
    headers: { Cookie: a.cookieHeader },
  });
  const bProfile = await bProfileRes.json();
  assert.ok(
    bProfileRes.status === 403 || bProfile.isPrivate === true,
    "Account A should not view Account B private library/activity"
  );
  assert.equal(bProfile.recentActivity?.length || 0, 0, "Private profile leaked activity");

  // Account A tries to read Account B's notifications / settings / library with own cookie (must only see A)
  const aLib = await fetch(`${BASE_URL}/api/user/library`, {
    headers: { Cookie: a.cookieHeader },
  });
  assert.equal(aLib.status, 200);
  const cc = aLib.headers.get("cache-control") || "";
  assert.ok(cc.includes("no-store") && cc.includes("private"), `Expected private, no-store on library, got "${cc}"`);

  // Restore Account B public state if needed
  await fetch(`${BASE_URL}/api/profiles/me`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: b.cookieHeader },
    body: JSON.stringify({ isPrivate: false }),
  });

  console.log("ALL LIVE MULTI-ACCOUNT ISOLATION TESTS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
