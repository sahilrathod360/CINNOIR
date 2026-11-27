import fs from "fs";
import path from "path";
import { getVerifiedAwards } from "../src/lib/awards";

let passed = 0;
let failed = 0;

function assert(cond, msg) {
  if (cond) {
    passed++;
    console.log(`[PASS] ${msg}`);
  } else {
    failed++;
    console.error(`[FAIL] ${msg}`);
  }
}

async function run() {
  console.log("=== CINNOIR SECTION 10: PWA, AWARDS, SETTINGS & INTEGRITY TESTS ===");

  // 1. PWA Manifest & Icon Assets
  const requiredAssets = [
    "public/manifest.webmanifest",
    "public/sw.js",
    "public/favicon.ico",
    "public/icons/icon-16.png",
    "public/icons/icon-32.png",
    "public/icons/icon-192.png",
    "public/icons/icon-512.png",
    "public/icons/icon-maskable-512.png",
    "public/icons/apple-touch-icon.png",
    "src/app/icon.png",
    "src/app/apple-icon.png",
  ];
  for (const rel of requiredAssets) {
    const full = path.join(process.cwd(), rel);
    assert(fs.existsSync(full) && fs.statSync(full).size > 100, `Asset exists and non-empty: ${rel}`);
  }

  const manifest = JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/manifest.webmanifest"), "utf8"));
  assert(manifest.name === "CINNOIR" && manifest.short_name === "CINNOIR", "Manifest name/short_name is CINNOIR");
  assert(manifest.display === "standalone", "Manifest display is standalone");
  assert(
    Array.isArray(manifest.icons) &&
      manifest.icons.some((i) => i.sizes === "192x192") &&
      manifest.icons.some((i) => i.sizes === "512x512" && i.purpose === "maskable"),
    "Manifest includes 192x192 and maskable 512x512 icons"
  );

  // 2. Wikidata Verified Awards (Movie, TV, Person, Missing)
  const oppenheimerAwards = await getVerifiedAwards("movie", "872585");
  assert(
    oppenheimerAwards.available && oppenheimerAwards.items.length > 0 && oppenheimerAwards.totalWins > 0,
    `Oppenheimer (872585) returned ${oppenheimerAwards.totalWins} wins, ${oppenheimerAwards.totalNominations} nominations from Wikidata`
  );

  const nolanAwards = await getVerifiedAwards("person", "525");
  assert(
    nolanAwards.available && nolanAwards.items.length > 0,
    `Christopher Nolan (525) returned ${nolanAwards.items.length} verified award records`
  );

  const successionAwards = await getVerifiedAwards("tv", "76331");
  assert(
    successionAwards.available && successionAwards.items.length > 0,
    `Succession TV (76331) returned ${successionAwards.items.length} verified award records`
  );

  const missingAwards = await getVerifiedAwards("movie", "999999999");
  assert(missingAwards.items.length === 0, "Unknown TMDB ID returns 0 awards honestly (no fabricated awards)");

  // 3. Verify This-or-That store action never mutates ratings/watchlist/library
  const storeSrc = fs.readFileSync(path.join(process.cwd(), "src/store/useCinnoirStore.ts"), "utf8");
  const totBlock = storeSrc.slice(
    storeSrc.indexOf("recordThisOrThatVote:"),
    storeSrc.indexOf("clearThisOrThatHistory:")
  );
  assert(
    !totBlock.includes("userRatings") && !totBlock.includes("watchlist") && !totBlock.includes("trackedMovies"),
    "recordThisOrThatVote does not mutate userRatings, watchlist, or trackedMovies"
  );

  // 4. Verify Letterboxd replacement guard & Account deletion migration exist
  const lbSrc = fs.readFileSync(path.join(process.cwd(), "src/app/api/user/import-letterboxd/route.ts"), "utf8");
  assert(
    lbSrc.includes("requiresReplacement") && lbSrc.includes("activeImportLocks"),
    "Letterboxd import enforces one-import-at-a-time replacement and concurrency lock"
  );
  assert(
    fs.existsSync(path.join(process.cwd(), "supabase/migrations/20261127000003_account_deletion_and_settings.sql")),
    "Account deletion & settings migration file exists"
  );

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Section 10 test crashed:", err);
  process.exit(1);
});
