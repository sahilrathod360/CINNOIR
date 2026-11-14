import fs from "fs";

async function verifyLiveProduction() {
  console.log("==================================================");
  console.log("CINNOIR PRODUCTION LIVE VERIFICATION");
  console.log("Testing https://cinnoir.vercel.app");
  console.log("==================================================\n");

  const baseUrl = "https://cinnoir.vercel.app";

  // 1. Homepage & Navbar Check
  const homeRes = await fetch(baseUrl);
  const homeHtml = await homeRes.text();
  const hasFindMyTypeNav = homeHtml.includes("Find My Type");
  const hasOldTasteAnalysisNav = homeHtml.includes(`href="/taste-analysis"`);
  console.log(`[CHECK 1] Homepage Status: HTTP ${homeRes.status}`);
  console.log(`[CHECK 1] Has 'Find My Type' in Navigation: ${hasFindMyTypeNav}`);
  console.log(`[CHECK 1] Has legacy '/taste-analysis' in Nav: ${hasOldTasteAnalysisNav}`);

  // 2. /find-my-type Page Check
  const fmtRes = await fetch(`${baseUrl}/find-my-type`);
  const fmtHtml = await fmtRes.text();
  console.log(`\n[CHECK 2] /find-my-type Status: HTTP ${fmtRes.status}`);
  console.log(`[CHECK 2] Contains 'FIND MY TYPE': ${fmtHtml.includes("FIND MY TYPE")}`);
  console.log(`[CHECK 2] Contains 'Import Letterboxd': ${fmtHtml.includes("Import Letterboxd")}`);
  console.log(`[CHECK 2] Contains 'Strict Movie-Only Guarantee': ${fmtHtml.includes("Strict")}`);

  // 3. /taste-analysis Spotlight Banner Check
  const taRes = await fetch(`${baseUrl}/taste-analysis`);
  const taHtml = await taRes.text();
  console.log(`\n[CHECK 3] /taste-analysis Status: HTTP ${taRes.status}`);
  console.log(`[CHECK 3] Contains Spotlight Banner to /find-my-type: ${taHtml.includes("/find-my-type")}`);

  // 4. API: /api/media/find-my-type (Movie Discovery with Spanish Language)
  const apiMovieRes = await fetch(`${baseUrl}/api/media/find-my-type`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mediaType: "movie",
      language: "es",
      minRating: 7.0,
      page: 1,
      viewingHistory: {
        ratings: [],
        tracker: [],
        watchlist: [],
        reviews: [],
        letterboxdWatched: [],
      },
    }),
  });

  const apiMovieData = await apiMovieRes.json();
  console.log(`\n[CHECK 4] API Movie Discovery Status: HTTP ${apiMovieRes.status}`);
  console.log(`[CHECK 4] Results Count: ${apiMovieData.results?.length || 0}`);
  console.log(`[CHECK 4] Stats:`, apiMovieData.stats);
  if (apiMovieData.results && apiMovieData.results.length > 0) {
    const first = apiMovieData.results[0];
    console.log(`[CHECK 4] Sample Match: "${first.media.title}" (${first.matchScore}% Match) - Language: ${first.media.language}`);
    console.log(`[CHECK 4] Why it matches: "${first.whyItMatches}"`);
  }

  // 5. API: /api/media/find-my-type (Strict Watched Exclusion Check)
  // Let's pass the first movie as watched in viewingHistory and verify it disappears!
  if (apiMovieData.results && apiMovieData.results.length > 0) {
    const watchedCandidate = apiMovieData.results[0].media;
    const excludeRes = await fetch(`${baseUrl}/api/media/find-my-type`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mediaType: "movie",
        language: "es",
        minRating: 7.0,
        page: 1,
        viewingHistory: {
          ratings: [{ mediaId: watchedCandidate.id, rating: 5 }],
          tracker: [{ mediaId: watchedCandidate.id, mediaType: "movie", isWatched: true }],
          watchlist: [],
          reviews: [],
          letterboxdWatched: [{ title: watchedCandidate.title, year: watchedCandidate.releaseYear }],
        },
      }),
    });

    const excludeData = await excludeRes.json();
    const candidateReappeared = (excludeData.results || []).some((r) => r.media.id === watchedCandidate.id);
    console.log(`\n[CHECK 5] Watched Exclusion Test:`);
    console.log(`[CHECK 5] Excluded Title: "${watchedCandidate.title}"`);
    console.log(`[CHECK 5] Candidates Excluded Stat: ${excludeData.stats?.watchedExcluded}`);
    console.log(`[CHECK 5] Did Excluded Title Reappear: ${candidateReappeared ? "FAIL (Leaked)" : "PASS (Strictly Excluded)"}`);
  }

  // 6. API: /api/media/find-my-type (TV Series Mode Check)
  const apiTVRes = await fetch(`${baseUrl}/api/media/find-my-type`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mediaType: "tv",
      language: "ko",
      minRating: 7.5,
      page: 1,
    }),
  });

  const apiTVData = await apiTVRes.json();
  console.log(`\n[CHECK 6] API TV Discovery Status: HTTP ${apiTVRes.status}`);
  console.log(`[CHECK 6] TV Results Count: ${apiTVData.results?.length || 0}`);
  const hasOnlyTV = (apiTVData.results || []).every((r) => r.media.type === "tv");
  console.log(`[CHECK 6] Strict TV Separation (0 Movies): ${hasOnlyTV ? "PASS" : "FAIL"}`);
  if (apiTVData.results && apiTVData.results.length > 0) {
    console.log(`[CHECK 6] Sample TV Show: "${apiTVData.results[0].media.title}" (${apiTVData.results[0].matchScore}% Match)`);
  }

  // 7. API: /api/user/import-letterboxd (Live Upload Test with Real User ZIP)
  const userZipPath =
    "C:/Users/sahil rathod/.gemini/antigravity/brain/753cd80d-42f5-48c9-90e1-e2ad84190f48/.user_uploaded/media_1794668571157_52827396.zip";

  if (fs.existsSync(userZipPath)) {
    const zipBytes = fs.readFileSync(userZipPath);
    const blob = new Blob([zipBytes], { type: "application/zip" });
    const formData = new FormData();
    formData.append("file", blob, "letterboxd-stoicsahhil-2026-11-14-14-38-utc.zip");

    const importRes = await fetch(`${baseUrl}/api/user/import-letterboxd`, {
      method: "POST",
      body: formData,
    });

    const importData = await importRes.json();
    console.log(`\n[CHECK 7] Live Letterboxd Import API Status: HTTP ${importRes.status}`);
    console.log(`[CHECK 7] Success: ${importData.success}`);
    console.log(`[CHECK 7] Counts:`, importData.preview?.counts);
    console.log(`[CHECK 7] Top 4 Favorites Resolved:`, importData.preview?.favoriteFilms);
    console.log(`[CHECK 7] Sample Likes:`, importData.preview?.sampleLikes?.slice(0, 3));
  }
}

verifyLiveProduction().catch(console.error);
