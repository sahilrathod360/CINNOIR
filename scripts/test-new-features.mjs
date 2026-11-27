import { MediaDataService } from "../src/services/tmdb";
import { getCinemaNews } from "../src/lib/news";
import { checkRateLimit } from "../src/lib/rateLimit";
import { aiService } from "../src/services/aiProvider";
import {
  DOOMSDAY_CATALOG_SEED,
  INDIA_RELEASE_ISO,
  getEnrichedDoomsdayCatalog,
} from "../src/lib/roadToDoomsday";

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
  console.log("=== CINNOIR COMPREHENSIVE FEATURE VERIFICATION ===");

  // 1. Universal Search: Movie, TV, People, Episodes
  const movieRes = await MediaDataService.universalSearch("Oppenheimer", "movie");
  assert(movieRes.results.length > 0, `Movie search 'Oppenheimer' returned ${movieRes.results.length} results`);

  const tvRes = await MediaDataService.universalSearch("Severance", "tv");
  assert(tvRes.results.length > 0, `TV search 'Severance' returned ${tvRes.results.length} results`);

  for (const name of ["Christopher Nolan", "Cillian Murphy", "Robert Pattinson"]) {
    const pRes = await MediaDataService.universalSearch(name, "person");
    assert(
      pRes.people.length > 0 && pRes.people.some((p) => p.name.toLowerCase().includes(name.split(" ")[0].toLowerCase())),
      `Person search '${name}' returned ${pRes.people.length} people`
    );
  }

  const epRes = await MediaDataService.universalSearch("Breaking Bad", "episode");
  assert(
    Array.isArray(epRes.episodes) && epRes.episodes.length > 0,
    `Episode search 'Breaking Bad' returned ${epRes.episodes?.length ?? 0} episodes`
  );

  // 2. Person Details: Christopher Nolan (id 525)
  const nolan = await MediaDataService.getPersonDetails(525);
  assert(Boolean(nolan && nolan.name === "Christopher Nolan"), `Person detail for 525 returned '${nolan?.name}'`);
  assert((nolan?.directingCredits?.length ?? 0) > 5, `Nolan has ${nolan?.directingCredits?.length} directing credits`);
  assert((nolan?.writingCredits?.length ?? 0) > 3, `Nolan has ${nolan?.writingCredits?.length} writing credits`);

  // 3. Cinema News: All 10 categories, 10 search queries, Trending ranking, Status separation
  const newsAll = await getCinemaNews({ category: "All News", limit: 40 });
  assert(newsAll.items.length >= 20, `All News returned ${newsAll.items.length} articles (total=${newsAll.total})`);
  assert(newsAll.sourcesActive.length >= 4, `Active feeds: ${newsAll.sourcesActive.join(", ")}`);

  const urlSet = new Set(newsAll.items.map((i) => i.url.split("?")[0].toLowerCase()));
  assert(urlSet.size === newsAll.items.length, "News articles deduplicated by URL");

  for (const cat of ["Trending", "Movies", "Television", "Casting", "Trailers", "Box Office", "Streaming", "Industry", "Awards"]) {
    const catRes = await getCinemaNews({ category: cat, limit: 15 });
    assert(catRes.items.length > 0, `News category '${cat}' returned ${catRes.items.length} relevant articles`);
    if (cat !== "Trending") {
      assert(
        catRes.items.every((i) => i.categories.includes(cat)),
        `Every article in '${cat}' belongs to '${cat}'`
      );
    }
  }

  // Test 10 distinct search queries against validated cinema/TV pool (no general noise)
  const newsQueries = ["Netflix", "Marvel", "Oscar", "Film", "Series", "Trailer", "Box Office", "Director", "Disney", "HBO"];
  let matchedQueries = 0;
  for (const q of newsQueries) {
    const qRes = await getCinemaNews({ category: "All News", query: q, limit: 5 });
    if (qRes.items.length > 0) matchedQueries++;
  }
  assert(matchedQueries >= 8, `News server-side search returned matches for ${matchedQueries}/10 queries`);

  const nonsenseSearch = await getCinemaNews({ category: "All News", query: "zzznonexistentcinema999", limit: 5 });
  assert(nonsenseSearch.items.length === 0, "News search returns 0 items cleanly for non-matching query");

  assert(
    newsAll.items.every((i) => ["Confirmed", "Reported", "Rumour", "Speculation"].includes(i.statusBadge)),
    "All news articles carry valid Confirmed/Reported/Rumour/Speculation statusBadge"
  );

  // 4. AI Multi-Turn Conversation & Korean Crime Thriller TMDB Retrieval
  const koDiscover = await MediaDataService.getDiscoverCategory("all", "movie", 1, {
    genreId: 80,
    language: "ko",
    minRating: 7.0,
  });
  assert((koDiscover?.results?.length ?? 0) > 0, `TMDB Korean Crime discover returned ${koDiscover?.results?.length} titles`);

  const convRes = await aiService.chat(
    "You are CINNOIR AI, a cinema curator.",
    [{ role: "user", content: "Who directed Parasite?" }],
    "What else should I watch by him?"
  );
  assert(
    Boolean(convRes && convRes.text.length > 20 && (convRes.providerName === "gemini" || convRes.providerName === "groq")),
    `AI multi-turn chat answered via ${convRes?.providerName}`
  );

  // 5. Road to Doomsday: Catalog, TMDB metadata, Priorities, India Timezone
  const mandatoryCount = DOOMSDAY_CATALOG_SEED.filter((i) => i.priority === "mandatory").length;
  const recommendedCount = DOOMSDAY_CATALOG_SEED.filter((i) => i.priority === "recommended").length;
  const optionalCount = DOOMSDAY_CATALOG_SEED.filter((i) => i.priority === "optional").length;
  assert(mandatoryCount === 21, `Road to Doomsday Mandatory count is ${mandatoryCount} (expected 21)`);
  assert(recommendedCount === 6, `Road to Doomsday Recommended count is ${recommendedCount} (expected 6)`);
  assert(optionalCount >= 6, `Road to Doomsday Optional count is ${optionalCount}`);
  assert(DOOMSDAY_CATALOG_SEED.some((i) => i.itemKey === "visionquest-s1"), "VisionQuest is included in Mandatory");
  assert(
    DOOMSDAY_CATALOG_SEED.some((i) => i.itemKey === "avengers-endgame-encore" && i.tmdbId === 299534),
    "Endgame Encore is linked to Endgame TMDB ID 299534"
  );
  assert(
    INDIA_RELEASE_ISO === "2026-12-17T00:00:00+05:30",
    "India release countdown uses 17 Dec 2026 Asia/Kolkata (+05:30)"
  );

  const enrichedDoomsday = await getEnrichedDoomsdayCatalog();
  assert(
    enrichedDoomsday.items.length === DOOMSDAY_CATALOG_SEED.length &&
      enrichedDoomsday.items.filter((i) => Boolean(i.posterUrl)).length >= 28,
    `Enriched Doomsday catalog has ${enrichedDoomsday.items.filter((i) => Boolean(i.posterUrl)).length}/${enrichedDoomsday.items.length} real TMDB posters`
  );
  assert(enrichedDoomsday.backdrops.length >= 2, `Doomsday slideshow has ${enrichedDoomsday.backdrops.length} real TMDB backdrops`);

  // 6. Rate limiter unit check
  const rlKey = `test-rl-${Date.now()}`;
  const r1 = checkRateLimit(rlKey, 2, 10000);
  const r2 = checkRateLimit(rlKey, 2, 10000);
  const r3 = checkRateLimit(rlKey, 2, 10000);
  assert(r1.allowed && r2.allowed && !r3.allowed, "Rate limiter allows 2 requests and blocks 3rd");

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error("Test runner crashed:", err);
  process.exit(1);
});
