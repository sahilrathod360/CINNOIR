import assert from "node:assert/strict";
import { deterministicExplanation } from "../src/services/aiProvider";
import JSZip from "jszip";
import { exactCatalogueMatches, mediaMatchKey } from "../src/lib/mediaIdentity";
import { loadUserTasteContext } from "../src/lib/supabase/userTasteContext";
import { FindMyTypeEngine, RecommendationCatalogueUnavailable } from "../src/services/findMyTypeEngine";
import { parseLetterboxdArchive } from "../src/services/letterboxdImport";
import { WatchedExclusionEngine } from "../src/services/watchedExclusion";
import { MediaDataService, normalizeTMDBMovie, normalizeTMDBTV } from "../src/services/tmdb";
import { resolveBestMediaMatch } from "../src/lib/supabase/libraryReconciler";
import { getCinemaNews } from "../src/lib/news";
import { GET as getNewsResponse } from "../src/app/api/news/route";
import { fetchPublicWithCache } from "../src/lib/publicCatalogCache";

const request = new Request("https://cinnoir.example/api/news?category=Casting");
globalThis.fetch = async () => new Response(null, { status: 503 });
const failedNews = await getNewsResponse(request);
assert.equal(failedNews.status, 503);
assert.equal(failedNews.headers.get("cache-control"), "no-store");

const feedUrlCounts = new Map();
globalThis.fetch = async (input) => {
  feedUrlCounts.set(input, (feedUrlCounts.get(input) ?? 0) + 1);
  return new Response(`<rss><channel><item>
    <title>New film casts a lead actor</title>
    <link>https://cinema.example/article</link>
    <description>The actor joins the cast of the upcoming movie.</description>
    <pubDate>Thu, 10 Dec 2026 09:00:00 GMT</pubDate>
    </item><item>
    <title>Lady Gaga Joins The Witcher 4 as Game Sets 2028 Release</title>
    <link>https://cinema.example/game</link>
    <description>The video game casts another actor from television.</description>
    <pubDate>Thu, 10 Dec 2026 09:00:00 GMT</pubDate>
    </item><item>
    <title>A legal drama is worth streaming after six seasons</title>
    <link>https://cinema.example/retrospective</link>
    <description>The series premiered in 2017, starring a well-known actor.</description>
    <pubDate>Thu, 10 Dec 2026 10:00:00 GMT</pubDate>
    </item></channel></rss>`);
};
const [castingNews, awardsNews] = await Promise.all([
  getCinemaNews({ category: "Casting" }),
  getCinemaNews({ category: "Awards" }),
]);
assert.ok(feedUrlCounts.size > 1);
assert.ok([...feedUrlCounts.values()].every((count) => count === 1));
assert.equal(castingNews.items.length, 1);
assert.equal(castingNews.items[0].url, "https://cinema.example/article");
assert.equal(awardsNews.items.length, 0);
const televisionNews = await getCinemaNews({ category: "Television" });
assert.equal(televisionNews.items[0].primaryCategory, "Television");

assert.equal(mediaMatchKey("m-2"), "tmdb-movie-550");
assert.equal(mediaMatchKey("tv-1"), "tmdb-tv-1396");
assert.notEqual(mediaMatchKey("tmdb-tv-550"), mediaMatchKey("tmdb-movie-550"));
assert.notEqual(mediaMatchKey("letterboxd-film-2018", "movie"), mediaMatchKey("tmdb-movie-2018"));
assert.equal(mediaMatchKey("84105-mirzapur", "tv"), "tmdb-tv-84105");
assert.notEqual(mediaMatchKey("550"), mediaMatchKey("550", "movie"));

const mirzapur = { title: "Mirzapur", releaseYear: 2018, tmdbId: 84105, mediaType: "tv" };
const otherMovie = { title: "Frenemies", releaseYear: 2018, tmdbId: 84105, mediaType: "movie" };
assert.deepEqual(exactCatalogueMatches("Mirzapur", 2018, [otherMovie, mirzapur, mirzapur]), [mirzapur]);
assert.equal(exactCatalogueMatches("Mirzapur", 2018, [mirzapur, { ...mirzapur, mediaType: "movie" }]).length, 2);
assert.deepEqual(exactCatalogueMatches("Mirzapur", 2019, [mirzapur]), []);

const watched = new WatchedExclusionEngine({
  watchedMediaIds: ["550", "m-2"],
  trackedShowIds: ["77100"],
  letterboxdWatched: [{ title: "Example Film", year: 2020, tmdbId: 52 }],
});
assert.equal(watched.isWatched({ type: "movie", tmdbId: 550, title: "Fight Club" }), true);
assert.equal(watched.isWatched({ type: "tv", tmdbId: 550, title: "Same number" }), false);
assert.equal(watched.isWatched({ type: "tv", tmdbId: 77100, title: "Example Series" }), true);
assert.equal(watched.isWatched({ type: "movie", tmdbId: 77100, title: "Same number" }), false);
assert.equal(watched.isWatched({ type: "tv", tmdbId: 52, title: "Example Film", releaseYear: 2020 }), false);

const accounts = {
  a: [{ id: "A", media_id: "tmdb-movie-550", media_type: "movie", tmdb_id: 550, title: "Fight Club", is_watched: true }],
  b: [{ id: "B", media_id: "tmdb-tv-550", media_type: "tv", tmdb_id: 550, title: "Fixture series", is_watched: true }],
};
let historyFailure = false;
let historyCount = 1;
const supabase = {
  from(table) {
    let account;
    const query = {
      select: () => query,
      eq: (_column, value) => { account = value; return query; },
      order: () => query,
      limit: () => query,
      maybeSingle: async () => ({ data: null }),
      then: (resolve) => {
        const isLibrary = table === "user_library_items";
        return Promise.resolve({
          data: isLibrary ? accounts[account] : [],
          count: isLibrary ? historyCount : 0,
          error: isLibrary && historyFailure ? { message: "Fixture unavailable" } : null,
        }).then(resolve);
      },
    };
    return query;
  },
};
const read = { requireViewingHistory: true, enrichMetadataLimit: 0 };
const [first, second] = await Promise.all([loadUserTasteContext(supabase, "a", read), loadUserTasteContext(supabase, "b", read)]);
assert.equal(first.libraryItems[0].id, "A");
assert.equal(second.libraryItems[0].id, "B");
accounts.a = [];
historyCount = 0;
assert.equal((await loadUserTasteContext(supabase, "a", read)).libraryItems.length, 0);
historyFailure = true;
await assert.rejects(loadUserTasteContext(supabase, "a", read), /Viewing history is temporarily unavailable/);
historyFailure = false;
historyCount = 1;
await assert.rejects(loadUserTasteContext(supabase, "a", read), /Viewing history is temporarily unavailable/);

const archive = new JSZip();
const longHistory = {
  from(table) {
    if (!["user_library_items", "user_season_ratings"].includes(table)) return supabase.from(table);
    const rows = table === "user_library_items"
      ? Array.from({ length: 1003 }, (_, i) => ({ id: String(i), media_id: "tmdb-movie-" + (i + 1), is_watched: true }))
      : [{ tv_tmdb_id: 1, season_number: 1, is_watched: true, rating: null }];
    let start = 0;
    const query = {
      select: () => query, eq: () => query, order: () => query,
      range: offset => { start = offset; return query; },
      then: resolve => Promise.resolve({ data: rows.slice(start, start + 500), count: rows.length, error: null }).then(resolve),
    };
    return query;
  },
};
const extensive = await loadUserTasteContext(longHistory, "large", read);
assert.ok(extensive.exclusionEngine.isWatched({ type: "movie", tmdbId: 1003, title: "Last" }));
assert.ok(extensive.exclusionEngine.isWatched({ type: "tv", tmdbId: 1, title: "Season only" }));
assert.equal(extensive.exclusionEngine.isWatched({ type: "tv", tmdbId: 1396, title: "Different" }), false);
const heading = "Date,Name,Year,Letterboxd URI";
for (const file of ["watched", "watchlist", "likes/films"]) {
  archive.file(`${file}.csv`, `${heading}\n2026-01-01,Mirzapur,2018,https://boxd.it/example\n`);
}
archive.file("ratings.csv", `${heading},Rating\n2026-01-01,Mirzapur,2018,https://boxd.it/example,4.5\n`);
archive.file("diary.csv", `${heading},Rating,Rewatch,Tags,Watched Date\n2026-01-01,Mirzapur,2018,https://boxd.it/example,4.5,Yes,,2026-01-01\n`);
archive.file("reviews.csv", `${heading},Rating,Rewatch,Review,Tags,Watched Date\n2026-01-01,Mirzapur,2018,https://boxd.it/example,4.5,Yes,"A review, with punctuation",,2026-01-01\n`);
const parsed = await parseLetterboxdArchive(await archive.generateAsync({ type: "arraybuffer" }));
assert.equal(parsed.watched.length, 1);
assert.equal(parsed.ratings[0].rating, 4.5);
assert.equal(parsed.watchlist.length, 1);
assert.equal(parsed.diary.length, 1);
assert.equal(parsed.likedFilms.length, 1);
assert.equal(parsed.reviews[0].review, "A review, with punctuation");

process.env.TMDB_READ_ACCESS_TOKEN = "test-fixture";
let releaseCatalogueResponse;
const pendingCatalogueResponse = new Promise((resolve) => { releaseCatalogueResponse = resolve; });
let publicRequests = 0;
globalThis.fetch = async () => {
  publicRequests++;
  return pendingCatalogueResponse;
};
const obsolete = new AbortController();
const priorConsumer = fetchPublicWithCache("qa:catalogue-race", "/api/media/discover", "discover", obsolete.signal);
const newConsumer = fetchPublicWithCache("qa:catalogue-race", "/api/media/discover", "discover");
await Promise.resolve();
obsolete.abort();
releaseCatalogueResponse(Response.json({ results: ["fixture title"] }));
await assert.rejects(priorConsumer, { name: "AbortError" });
assert.deepEqual((await newConsumer).data.results, ["fixture title"]);
assert.equal(publicRequests, 1);

const movie = {
  overview: "A dark character study about obsession and revenge.", poster_path: "/fixture.jpg",
  original_language: "ko", origin_country: ["KR"], genre_ids: [80, 53],
  vote_average: 8.1, vote_count: 400, runtime: 110, release_date: "2020-01-01",
};
const rows = [
  { ...movie, id: 84105, title: "Opposite type remains eligible" },
  { ...movie, id: 70, title: "Already watched" },
  { ...movie, id: 71, title: "Rejected feedback" },
  { ...movie, id: 72, title: "Wrong genres", genre_ids: [80] },
  { ...movie, id: 73, title: "Wrong runtime", runtime: 151 },
  { ...movie, id: 74, title: "Wrong country", origin_country: ["US"] },
  { ...movie, id: 75, title: "Wrong language", original_language: "en" },
  { ...movie, id: 76, title: "Without year", release_date: "" },
];
function catalogue(results) {
  return Response.json({ results, total_pages: 1, total_results: results.length });
}
globalThis.fetch = async (input) => {
  const url = new URL(input);
  const { pathname, searchParams } = url;
  if (pathname === "/3/tv/799/season/1") return Response.json({
    season_number: 1, name: "Season 1", episodes: [
      { id: 1, season_number: 1, episode_number: 1 },
      { id: 2, season_number: 1, episode_number: 2, runtime: 43, vote_average: 8 },
    ],
  });
  if (pathname === "/3/search/movie") return catalogue([{ ...movie, id: 84105, title: "Frenemies", release_date: "2018-01-01" }]);
  if (pathname === "/3/search/tv") return catalogue([{ ...movie, id: 84105, name: "Mirzapur", first_air_date: "2018-01-01" }]);
  if (pathname === "/3/discover/tv") {
    if (searchParams.get("page") === "4") {
      return catalogue([
        { ...movie, id: 83, name: "Appeal", first_air_date: "2021-01-01", overview: "Falsely accused, she seeks revenge." },
        { ...movie, id: 84, name: "Unknown", first_air_date: "2022-01-01", overview: "" },
      ]);
    }
    if (searchParams.get("page") === "3") {
      const tv = { ...movie, genre_ids: [80, 18, 9648], first_air_date: "2020-01-01" };
      return catalogue([
        { ...tv, id: 81, name: "Popular crime series", overview: "Two brothers inherit an empire.", vote_average: 9 },
        { ...tv, id: 82, name: "Procedural series", overview: "A detective investigates a murder in a small town.", vote_average: 7 },
      ]);
    }
    return catalogue([{ ...movie, id: 84105, name: "Mirzapur", first_air_date: "2018-01-01" }]);
  }
  if (pathname === "/3/discover/movie") {
    if (searchParams.get("page") === "9") return new Response(null, { status: 403 });
    if (searchParams.get("page") === "8") return catalogue([]);
    return catalogue(rows);
  }
  throw new Error(`Unexpected fixture request: ${pathname}`);
};
const matched = await resolveBestMediaMatch("Mirzapur", 2018);
assert.equal(matched.best?.mediaType, "tv");
assert.equal(matched.best?.tmdbId, 84105);

const mixedMood = await MediaDataService.getMoodTitles("mind-bending", "all", 1, new Set(["tmdb-tv-84105"]));
assert.ok(mixedMood.results.some((item) => item.id === "tmdb-movie-84105"));
assert.ok(!mixedMood.results.some((item) => item.id === "tmdb-tv-84105"));
const watchedLegacy = new WatchedExclusionEngine({ watchedMediaIds: ["movie-84105", "movie-70", "tv-84105"] });
const moodWithHistory = await MediaDataService.getMoodTitles("mind-bending", "all", 1, new Set(), watchedLegacy);
assert.ok(moodWithHistory.results.every((item) => !watchedLegacy.isWatched(item)));
const tasteShelves = await MediaDataService.getPersonalizedRecommendations(["Crime"], [], [], new Set(), watchedLegacy);
assert.ok(tasteShelves.movies.length > 0);
assert.ok(tasteShelves.hiddenGems.every(({ media }) => media.genres.includes("Crime")));
const unmatched = await MediaDataService.getPersonalizedRecommendations(["Animation"]);
assert.equal(unmatched.hiddenGems.length, 0);
assert.equal(tasteShelves.movies[0].matchScore, 1);
const cold = await MediaDataService.getPersonalizedRecommendations();
assert.deepEqual(cold.strongestMatches, []);
assert.ok(cold.movies.every(item => item.matchScore === 0));
const avoided = await MediaDataService.getPersonalizedRecommendations(["Crime"], [], ["Crime"]);
assert.ok(Object.values(avoided).flat().every(({ media }) => !media.genres.includes("Crime")));
assert.ok(Object.values(tasteShelves).flat().every(({ media }) => !watchedLegacy.isWatched(media)));

const sparse = { id: 799, title: "Fixture", name: "Fixture", genre_ids: [80] };
for (const normalize of [normalizeTMDBMovie, normalizeTMDBTV]) {
  const title = normalize(sparse);
  assert.deepEqual([title.communityRating, title.communityVotesCount], [0, 0]);
  assert.doesNotMatch(deterministicExplanation(title).whyItMatches, /7\.5|critical regard/);
  assert.deepEqual([title.themes, title.storytellingPreferences, title.subgenres], [[], [], []]);
  const rated = normalize({ ...sparse, vote_average: 7.6, vote_count: 56 });
  assert.deepEqual([rated.communityRating, rated.communityVotesCount], [3.8, 56]);
  assert.match(deterministicExplanation(rated).whyItMatches, /7\.6\/10/);
}
assert.equal(normalizeTMDBTV(sparse).episodesCount, 0);
const season = await MediaDataService.getTVSeason(799, 1);
assert.deepEqual(season.episodes.map(ep => [ep.rating, ep.runtimeMinutes]), [[0, 0], [4, 43]]);
const results = await FindMyTypeEngine.execute(
  { mediaType: "movie", genreId: 80, genreIds: [53], language: "ko", country: "KR", runtimeCategory: "standard", yearMin: 2019 },
  { watchedMediaIds: ["tmdb-tv-84105", "tmdb-movie-70"] },
  { primaryGenres: [], secondaryGenres: [], avoidedGenres: [], favoriteThemes: [], preferredStorytellingTraits: [],
    avoidedTropes: [], feedbackNotMyTypeIds: ["tmdb:movie:71"] },
);
assert.deepEqual(results.results.map((item) => item.media.id), ["tmdb-movie-84105"]);
for (const naturalQuery of ["wrongful conviction and revenge", "no heists"]) {
  const picks = await FindMyTypeEngine.execute({ mediaType: "tv", page: 4, naturalQuery });
  assert.deepEqual(picks.results.map(({ media }) => media.id), ["tmdb-tv-83"]);
}
const imdbHistory = new WatchedExclusionEngine({ letterboxdWatchedTitles: [{ title: "Oldboy", year: 2003, imdbId: "tt0364569" }] });
const korean = { title: "Oldboy", releaseYear: 2003, type: "movie", tmdbId: 670 };
assert.equal(imdbHistory.isWatched(korean), true);
assert.equal(imdbHistory.isWatched({ ...korean, imdbId: "tt9999999" }), false);
assert.equal(imdbHistory.isWatched({ ...korean, releaseYear: 2013, tmdbId: 87516 }), false);
assert.equal(imdbHistory.isWatched({ ...korean, type: "tv" }), false);
const plotRequest = await FindMyTypeEngine.execute({ mediaType: "tv", page: 3, naturalQuery: "Korean crime series about detectives" });
assert.deepEqual(plotRequest.results.map((item) => item.media.id), ["tmdb-tv-82"]);
assert.match(plotRequest.results[0].whyItMatches, /synopsis points to a criminal investigation/);
for (const [naturalQuery, expected] of [
  ["no detectives", [81]], ["detectives without heists", [82]],
  ["detectives and heists", []], ["heist or detective", [82]],
  ["courtroom drama", []], ["crime series", [81, 82]],
]) {
  const response = await FindMyTypeEngine.execute({ mediaType: "tv", page: 3, naturalQuery });
  assert.deepEqual(response.results.map(({ media }) => media.id).sort(), expected.map(id => `tmdb-tv-${id}`), naturalQuery);
}
const watchedPlot = await FindMyTypeEngine.execute({ mediaType: "tv", page: 3, naturalQuery: "Korean crime series about detectives" }, { watchedMediaIds: ["tmdb-tv-82"] });
assert.deepEqual(watchedPlot.results, []);
const excludedByAccount = await FindMyTypeEngine.execute(
  { mediaType: "tv", page: 3, naturalQuery: "detectives" }, {}, undefined,
  new WatchedExclusionEngine({ trackedShowIds: ["tmdb-tv-82"] })
);
assert.deepEqual(excludedByAccount.results, []);
assert.deepEqual((await FindMyTypeEngine.execute({ mediaType: "movie", page: 8 })).results, []);
await assert.rejects(FindMyTypeEngine.execute({ mediaType: "movie", page: 9 }), RecommendationCatalogueUnavailable);
console.log("Phase 2 fixtures passed: canonical and legacy IDs, watched isolation, fresh session history, Letterboxd parsing, Mirzapur matching, mood exclusion, strict filters and provider failures.");
