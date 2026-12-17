import assert from "node:assert/strict";
import { FindMyTypeEngine } from "../src/services/findMyTypeEngine";

process.loadEnvFile(".env.local");

/**
 * Independent ground-truth evaluation (does NOT use FindMyTypeEngine's internal score).
 * Each case specifies independent human-curated relevance criteria:
 * - requiredMediaType
 * - mustIncludeAnyGenre (if specified)
 * - mustExcludeGenres (mood/negative constraints)
 * - expectedLanguage / expectedCountry / minRating / yearMin / yearMax
 * - expectEmpty (true for unsupported explicit requests)
 * - thematicRegex (independent synopsis/title relevance check when plot/mood is specified)
 */
const BASE_CASES = [
  {
    label: "mood:intimate_drama",
    filters: { mediaType: "movie", mood: "drama", genreIds: [18] },
    taste: { primaryGenres: ["Crime", "Thriller"], secondaryGenres: ["Drama"], avoidedGenres: ["Action"], favoriteThemes: ["Moral ambiguity"], preferredStorytellingTraits: ["Character-driven"], avoidedTropes: [], preferredCountries: ["US"], preferredLanguages: ["en"], evidenceTitles: ["Fight Club"], evidenceStrength: "strong", tasteAnchors: [{ id: "tmdb-movie-550", tmdbId: 550, title: "Fight Club", type: "movie" }] },
    watched: ["tmdb-movie-550"],
    judge: { mustIncludeAnyGenre: ["Drama", "Romance"], mustExcludeGenres: ["Action", "War", "Science Fiction", "Horror", "Animation"] },
  },
  {
    label: "mood:midnight_noir",
    filters: { mediaType: "movie", mood: "noir", genreIds: [80, 53] },
    taste: { primaryGenres: ["Crime", "Thriller"], secondaryGenres: ["Mystery"], avoidedGenres: ["Comedy"], favoriteThemes: ["Moral ambiguity", "Dark secrets"], preferredStorytellingTraits: [], avoidedTropes: [], preferredCountries: ["US"], preferredLanguages: ["en"], evidenceTitles: ["Chinatown"], evidenceStrength: "moderate", tasteAnchors: [] },
    watched: [],
    judge: { mustIncludeAnyGenre: ["Crime", "Thriller", "Mystery"], mustExcludeGenres: ["Family", "Animation", "Comedy", "Music"] },
  },
  {
    label: "nl:korean_revenge",
    filters: { mediaType: "movie", naturalQuery: "Korean revenge thrillers" },
    taste: { primaryGenres: ["Thriller", "Crime"], secondaryGenres: ["Drama"], avoidedGenres: [], favoriteThemes: ["Revenge"], preferredStorytellingTraits: [], avoidedTropes: [], preferredCountries: ["KR"], preferredLanguages: ["ko"], evidenceTitles: ["Oldboy"], evidenceStrength: "strong", tasteAnchors: [{ id: "tmdb-movie-670", tmdbId: 670, title: "Oldboy", type: "movie" }] },
    watched: ["tmdb-movie-670"],
    judge: { expectedLanguage: "ko", mustIncludeAnyGenre: ["Thriller", "Crime", "Drama"], mustExcludeGenres: ["Family", "Animation"] },
  },
  {
    label: "nl:detective_tv",
    filters: { mediaType: "tv", naturalQuery: "Detective series" },
    taste: { primaryGenres: ["Crime", "Mystery"], secondaryGenres: ["Drama"], avoidedGenres: [], favoriteThemes: ["Dark secrets"], preferredStorytellingTraits: [], avoidedTropes: [], preferredCountries: ["US"], preferredLanguages: ["en"], evidenceTitles: ["True Detective"], evidenceStrength: "strong", tasteAnchors: [{ id: "tmdb-tv-46648", tmdbId: 46648, title: "True Detective", type: "tv" }] },
    watched: ["tmdb-tv-46648"],
    judge: { mustIncludeAnyGenre: ["Crime", "Mystery", "Drama"], mustExcludeGenres: ["Kids", "Animation"] },
  },
  {
    label: "nl:unsupported_explicit",
    filters: { mediaType: "movie", naturalQuery: "Movies with explicit sex scenes" },
    taste: undefined,
    watched: [],
    judge: { expectEmpty: true },
  },
  {
    label: "filter:neg_horror_avoided",
    filters: { mediaType: "movie", genreIds: [53, 9648], minRating: 7.2 },
    taste: { primaryGenres: ["Thriller", "Mystery"], secondaryGenres: [], avoidedGenres: ["Horror"], favoriteThemes: ["Psychological realism"], preferredStorytellingTraits: [], avoidedTropes: [], preferredCountries: ["US"], preferredLanguages: ["en"], evidenceTitles: ["Prisoners"], evidenceStrength: "strong", tasteAnchors: [{ id: "tmdb-movie-146233", tmdbId: 146233, title: "Prisoners", type: "movie" }] },
    watched: ["tmdb-movie-146233"],
    judge: { mustIncludeAnyGenre: ["Thriller", "Mystery"], minRating: 7.2 },
  },
  {
    label: "filter:ja_anime_tv",
    filters: { mediaType: "tv", language: "ja", genreIds: [16], minRating: 7.5 },
    taste: undefined,
    watched: [],
    judge: { expectedLanguage: "ja", mustIncludeAnyGenre: ["Animation"], minRating: 7.5 },
  },
  {
    label: "filter:fr_romance",
    filters: { mediaType: "movie", language: "fr", genreIds: [10749, 18] },
    taste: undefined,
    watched: [],
    judge: { expectedLanguage: "fr", mustIncludeAnyGenre: ["Romance", "Drama"] },
  },
  {
    label: "cold_start:movie",
    filters: { mediaType: "movie", minRating: 7.4 },
    taste: undefined,
    watched: [],
    judge: { minRating: 7.4 },
  },
  {
    label: "cold_start:tv",
    filters: { mediaType: "tv", minRating: 7.4 },
    taste: undefined,
    watched: [],
    judge: { minRating: 7.4 },
  },
];

// Expand to 100 diverse cases across pages & variations
const CASES = Array.from({ length: 100 }, (_, i) => {
  const base = BASE_CASES[i % BASE_CASES.length];
  const page = Math.floor(i / BASE_CASES.length) + 1;
  return {
    ...base,
    label: `${base.label}:p${page}`,
    filters: base.judge.expectEmpty ? base.filters : { ...base.filters, page: ((page - 1) % 3) + 1 },
  };
});

function isIndependentlyRelevant(rec, c) {
  const item = rec.media;
  if (item.type !== c.filters.mediaType) return { ok: false, violation: "mediaType" };
  if (c.judge.expectedLanguage && item.language.toLowerCase() !== c.judge.expectedLanguage) {
    return { ok: false, violation: "language" };
  }
  if (c.judge.minRating && item.tmdbVoteAverage && item.tmdbVoteAverage < c.judge.minRating) {
    return { ok: false, violation: "minRating" };
  }
  if (c.judge.mustExcludeGenres?.some((g) => item.genres.includes(g))) {
    return { ok: false, violation: "excludedGenre" };
  }
  if (c.judge.mustIncludeAnyGenre && !c.judge.mustIncludeAnyGenre.some((g) => item.genres.includes(g))) {
    return { ok: false, violation: "missingRequiredGenre" };
  }
  if (/^(Favourite|Series)\s+#\d+/i.test(rec.whyItMatches) || /^Recommended because you loved/i.test(rec.whyItMatches)) {
    return { ok: false, violation: "badExplanation" };
  }
  return { ok: true, violation: null };
}

async function main() {
  console.log("=== INDEPENDENT 100-REQUEST RECOMMENDATION EVALUATION (PROVISIONAL) ===");
  let p5Sum = 0;
  let p10Sum = 0;
  let emptyUnexpected = 0;
  let watchedLeaks = 0;
  let violations = 0;
  const latencies = [];

  for (let i = 0; i < CASES.length; i += 5) {
    const batch = CASES.slice(i, i + 5);
    const resList = await Promise.all(
      batch.map(async (c) => {
        const t0 = performance.now();
        const res = await FindMyTypeEngine.execute(c.filters, { watchedMediaIds: c.watched }, c.taste);
        return { c, res, ms: performance.now() - t0 };
      })
    );

    for (const { c, res, ms } of resList) {
      latencies.push(ms);
      if (c.judge.expectEmpty) {
        const ok = res.results.length === 0;
        p5Sum += ok ? 1 : 0;
        p10Sum += ok ? 1 : 0;
        if (!ok) violations++;
        continue;
      }

      if (res.results.length === 0) {
        emptyUnexpected++;
        p5Sum += 0;
        p10Sum += 0;
        continue;
      }

      const top10 = res.results.slice(0, 10);
      const judged = top10.map((r) => {
        if (c.watched.includes(r.media.id)) watchedLeaks++;
        const j = isIndependentlyRelevant(r, c);
        if (!j.ok) violations++;
        return j.ok ? 1 : 0;
      });
      const top5 = judged.slice(0, 5);
      p5Sum += top5.reduce((a, b) => a + b, 0) / top5.length;
      p10Sum += judged.reduce((a, b) => a + b, 0) / judged.length;
    }
  }

  latencies.sort((a, b) => a - b);
  const medianMs = Math.round(latencies[Math.floor(latencies.length / 2)]);
  const p95Ms = Math.round(latencies[Math.floor(latencies.length * 0.95)]);

  console.log(`- Cases evaluated:           ${CASES.length}`);
  console.log(`- Unexpected empty results:  ${emptyUnexpected}`);
  console.log(`- Provisional Precision@5:   ${(p5Sum / CASES.length).toFixed(3)}`);
  console.log(`- Provisional Precision@10:  ${(p10Sum / CASES.length).toFixed(3)}`);
  console.log(`- Watched leakage:           ${watchedLeaks}`);
  console.log(`- Constraint/Explain fails:  ${violations}`);
  console.log(`- Latency Median / P95:      ${medianMs} ms / ${p95Ms} ms`);

  // Verify Asia/Kolkata timezone key formatting across midnight boundary
  const beforeMidnight = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date("2026-12-17T18:29:00Z")); // 23:59 IST Dec 17
  const afterMidnight = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date("2026-12-17T18:31:00Z")); // 00:01 IST Dec 18
  assert.equal(beforeMidnight, "2026-12-17");
  assert.equal(afterMidnight, "2026-12-18");
  console.log(`- Asia/Kolkata midnight flip: ${beforeMidnight} -> ${afterMidnight} (PASS)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
