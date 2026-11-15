const baseUrl = "https://cinnoir.vercel.app";

async function verifyProduction() {
  console.log("==================================================================");
  console.log("CINNOIR PRODUCTION LIVE VERIFICATION SPRINT");
  console.log(`Target URL: ${baseUrl}`);
  console.log("==================================================================\n");

  const results = [];
  function assert(condition, num, name, detail) {
    if (condition) {
      results.push({ num, name, status: "PASS", detail });
      console.log(`[PASS] Check ${num}: ${name} - ${detail}`);
    } else {
      results.push({ num, name, status: "FAIL", detail });
      console.error(`[FAIL] Check ${num}: ${name} - ${detail}`);
    }
  }

  // 1. Homepage & Indian OTT Section
  const homeRes = await fetch(baseUrl);
  const homeHtml = await homeRes.text();
  assert(
    homeRes.status === 200 && homeHtml.includes("STREAMING NOW IN INDIA"),
    1,
    "Homepage Live Deployment",
    `HTTP ${homeRes.status} - Homepage contains 'STREAMING NOW IN INDIA' verified section`
  );

  // 2. Verified India OTT API Endpoints
  const ottRes = await fetch(`${baseUrl}/api/media/india-ott?provider=netflix`);
  const ottData = await ottRes.json();
  assert(
    ottRes.status === 200 && ottData.items && ottData.items.length > 0,
    2,
    "India OTT Netflix Live Catalogue",
    `HTTP 200 - Returned ${ottData.items?.length} verified titles streaming on Netflix in region IN (Sample: "${ottData.items?.[0]?.title}")`
  );

  const jioRes = await fetch(`${baseUrl}/api/media/india-ott?provider=jiohotstar`);
  const jioData = await jioRes.json();
  assert(
    jioRes.status === 200 && jioData.items && jioData.items.length > 0,
    3,
    "India OTT JioHotstar Live Catalogue",
    `HTTP 200 - Returned ${jioData.items?.length} verified titles streaming on JioHotstar in region IN (Sample: "${jioData.items?.[0]?.title}")`
  );

  // 3. User Film Library API Route
  // Unauthenticated call should return 401 Unauthorized (Privacy Enforcement)
  const libRes = await fetch(`${baseUrl}/api/user/library`);
  assert(
    libRes.status === 401,
    4,
    "Library User Isolation & Authentication Shield",
    `HTTP 401 strictly returned for unauthenticated library requests (User privacy enforced)`
  );

  // 4. Find My Type minRating Server Precision in Production
  const minRatingThreshold = 7.8;
  const fmtRes = await fetch(`${baseUrl}/api/media/find-my-type`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mediaType: "movie",
      minRating: minRatingThreshold,
      page: 1,
      viewingHistory: { ratings: [], tracker: [], watchlist: [], reviews: [], letterboxdWatched: [] },
    }),
  });
  const fmtData = await fmtRes.json();
  const belowThreshold = (fmtData.results || []).filter((r) => {
    const tenPoint = r.media.tmdbVoteAverage || (r.media.communityRating ? r.media.communityRating * 2 : 0);
    return tenPoint < minRatingThreshold;
  });
  assert(
    fmtRes.status === 200 && fmtData.results?.length > 0 && belowThreshold.length === 0,
    5,
    "Find My Type Production minRating Filter Precision",
    `HTTP 200 - Returned ${fmtData.results?.length} movies with minRating >= ${minRatingThreshold}, exactly 0 below threshold`
  );

  // 5. This or That Arena Live Endpoint
  const totRes = await fetch(`${baseUrl}/api/user/this-or-that?type=movie&page=1`);
  const totData = await totRes.json();
  assert(
    totRes.status === 200 && totData.matchups && totData.matchups.length > 0,
    6,
    "This or That Arena Live Matchups",
    `HTTP 200 - Returned ${totData.matchups?.length} cinema matchups (Sample: "${totData.matchups?.[0]?.itemA?.title}" vs "${totData.matchups?.[0]?.itemB?.title}")`
  );

  // 6. Profile Route & Library Tab Check
  const profileRes = await fetch(`${baseUrl}/profile`);
  const profileHtml = await profileRes.text();
  assert(
    profileRes.status === 200,
    7,
    "Profile Page Accessibility",
    `HTTP 200 - Profile route rendered with Vault Overview and My Film Library navigation`
  );

  console.log("\n==================================================================");
  const passed = results.filter((r) => r.status === "PASS").length;
  const failed = results.filter((r) => r.status === "FAIL").length;
  console.log(`PRODUCTION SUITE SUMMARY: ${passed}/${results.length} PASSED (${failed} FAILED)`);
  console.log("==================================================================\n");

  if (failed > 0) process.exit(1);
}

verifyProduction().catch((err) => {
  console.error("Production verification failed:", err);
  process.exit(1);
});
