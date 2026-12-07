import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:3005";

async function testClientBundleSecrets() {
  console.log("1. Scanning .next/static/chunks for secret key exposure...");
  const chunksDir = path.join(process.cwd(), ".next", "static", "chunks");
  assert.ok(fs.existsSync(chunksDir), ".next/static/chunks must exist (run npm run build first)");

  const forbiddenValues = [
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    process.env.GROQ_API_KEY,
    process.env.GEMINI_API_KEY,
    process.env.OMDB_API_KEY,
    process.env.WATCHMODE_API_KEY,
    process.env.TMDB_READ_ACCESS_TOKEN,
    process.env.TMDB_API_KEY,
  ].filter((v) => v && v.length >= 12);

  let scannedFiles = 0;
  let totalBytes = 0;
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name.endsWith(".js")) {
        scannedFiles++;
        const content = fs.readFileSync(full, "utf8");
        totalBytes += Buffer.byteLength(content, "utf8");
        for (const secret of forbiddenValues) {
          assert.ok(
            !content.includes(secret),
            `Secret value leaked in client bundle: ${entry.name}`
          );
        }
      }
    }
  };
  walk(chunksDir);
  console.log(
    `   PASS: Scanned ${scannedFiles} JS chunks (${(totalBytes / 1024).toFixed(1)} KB); 0 secrets exposed.`
  );
}

async function testUnauthenticatedAndHeaders() {
  console.log("2. Testing unauthenticated rejections, security headers, and cache-control...");
  const protectedGets = [
    "/api/user/library",
    "/api/user/profile-stats",
    "/api/user/settings",
  ];
  for (const route of protectedGets) {
    const res = await fetch(`${BASE_URL}${route}`, { redirect: "manual" });
    assert.equal(res.status, 401, `Expected 401 on unauthenticated GET ${route}, got ${res.status}`);
    const cc = res.headers.get("cache-control") || "";
    assert.ok(cc.includes("no-store"), `Expected no-store Cache-Control on ${route}, got "${cc}"`);
  }

  // Unauthenticated POST to import-letterboxd & account/delete must return 401
  const importRes = await fetch(`${BASE_URL}/api/user/import-letterboxd`, {
    method: "POST",
    body: JSON.stringify({}),
    headers: { "Content-Type": "application/json" },
  });
  assert.equal(importRes.status, 401, `Expected 401 on unauthenticated POST import-letterboxd`);

  const delRes = await fetch(`${BASE_URL}/api/account/delete`, {
    method: "POST",
    body: JSON.stringify({ confirmText: "DELETE", password: "wrong" }),
    headers: { "Content-Type": "application/json" },
  });
  assert.equal(delRes.status, 401, `Expected 401 on unauthenticated POST account/delete`);

  // Open redirect test on /api/auth/callback
  const cbRes = await fetch(`${BASE_URL}/api/auth/callback?next=//evil.com`, {
    redirect: "manual",
  });
  const location = cbRes.headers.get("location") || "";
  assert.ok(!location.includes("evil.com"), `Open redirect detected in callback: ${location}`);

  // Security headers on /
  const homeRes = await fetch(`${BASE_URL}/`);
  assert.equal(homeRes.status, 200);
  for (const h of [
    "content-security-policy",
    "strict-transport-security",
    "x-content-type-options",
    "referrer-policy",
    "permissions-policy",
  ]) {
    assert.ok(homeRes.headers.get(h), `Missing security header ${h}`);
  }

  // Public media cache headers
  const discRes = await fetch(`${BASE_URL}/api/media/discover?type=movie&page=1`);
  assert.equal(discRes.status, 200);
  const discCc = discRes.headers.get("cache-control") || "";
  assert.ok(discCc.includes("s-maxage="), `Expected public s-maxage on /api/media/discover, got "${discCc}"`);

  console.log("   PASS: All unauthenticated rejections, open-redirect checks, security headers, and cache rules passed.");
}

async function main() {
  await testClientBundleSecrets();
  await testUnauthenticatedAndHeaders();
  console.log("ALL SECURITY & HEADER HARDENING TESTS PASSED");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
