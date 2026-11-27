import { MediaDataService } from "../src/services/tmdb";
import { getCinemaNews } from "../src/lib/news";
import { checkRateLimit } from "../src/lib/rateLimit";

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
  console.log("=== CINNOIR NEW FEATURES VERIFICATION ===");

  // 1. Universal Search: Movie
  const movieRes = await MediaDataService.universalSearch("Oppenheimer", "movie");
  assert(movieRes.results.length > 0, `Movie search 'Oppenheimer' returned ${movieRes.results.length} results`);

  // 2. Universal Search: TV
  const tvRes = await MediaDataService.universalSearch("Severance", "tv");
  assert(tvRes.results.length > 0, `TV search 'Severance' returned ${tvRes.results.length} results`);

  // 3. Universal Search: People (Christopher Nolan, Cillian Murphy, Robert Pattinson)
  for (const name of ["Christopher Nolan", "Cillian Murphy", "Robert Pattinson"]) {
    const pRes = await MediaDataService.universalSearch(name, "person");
    assert(
      pRes.people.length > 0 && pRes.people.some((p) => p.name.toLowerCase().includes(name.split(" ")[0].toLowerCase())),
      `Person search '${name}' returned ${pRes.people.length} people`
    );
  }

  // 4. Universal Search: Episodes
  const epRes = await MediaDataService.universalSearch("Breaking Bad", "episode");
  assert(
    Array.isArray(epRes.episodes) && epRes.episodes.length > 0,
    `Episode search 'Breaking Bad' returned ${epRes.episodes?.length ?? 0} episodes`
  );

  // 5. Person Details: Christopher Nolan (id 525)
  const nolan = await MediaDataService.getPersonDetails(525);
  assert(Boolean(nolan && nolan.name === "Christopher Nolan"), `Person detail for 525 returned '${nolan?.name}'`);
  assert((nolan?.directingCredits?.length ?? 0) > 5, `Nolan has ${nolan?.directingCredits?.length} directing credits`);
  assert((nolan?.writingCredits?.length ?? 0) > 3, `Nolan has ${nolan?.writingCredits?.length} writing credits`);

  // 6. Cinema News live RSS aggregator & deduplication
  const news = await getCinemaNews({ limit: 40 });
  assert(news.items.length >= 10, `News aggregator returned ${news.items.length} articles`);
  assert(news.sourcesActive.length >= 3, `News active sources: ${news.sourcesActive.join(", ")}`);
  const urlSet = new Set(news.items.map((i) => i.url.split("?")[0].toLowerCase()));
  assert(urlSet.size === news.items.length, "News articles are deduplicated by URL");
  assert(
    news.items.every((i) => i.statusBadge === "Confirmed" || i.statusBadge === "Developing / Reported"),
    "All news articles have valid statusBadge"
  );

  // 7. Rate limiter unit check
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
