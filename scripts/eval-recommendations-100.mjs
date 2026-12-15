import assert from "node:assert/strict";
import nextEnv from "@next/env";
import { FindMyTypeEngine } from "../src/services/findMyTypeEngine";

nextEnv.loadEnvConfig(process.cwd());

const PROFILES = {
  psych_thriller: {
    name: "Psychological Thriller",
    taste: {
      primaryGenres: ["Thriller", "Mystery"],
      secondaryGenres: ["Drama", "Crime"],
      avoidedGenres: ["Family", "Animation", "Comedy"],
      favoriteThemes: ["Psychological tension", "Moral ambiguity"],
      preferredStorytellingTraits: ["Unreliable narrator"],
      avoidedTropes: [],
      preferredCountries: ["US", "KR"],
      preferredLanguages: ["en", "ko"],
      evidenceTitles: ["Prisoners", "Zodiac"],
      evidenceStrength: "strong",
      tasteAnchors: [{ id: "tmdb-movie-146233", tmdbId: 146233, title: "Prisoners", type: "movie" }],
    },
    watched: ["tmdb-movie-146233", "tmdb-movie-1949"],
  },
  romance: {
    name: "Romance",
    taste: {
      primaryGenres: ["Romance", "Drama"],
      secondaryGenres: [],
      avoidedGenres: ["Horror"],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      preferredCountries: ["FR", "US"],
      preferredLanguages: ["fr", "en"],
      evidenceTitles: ["Before Sunrise", "Portrait of a Lady on Fire"],
      evidenceStrength: "strong",
      tasteAnchors: [{ id: "tmdb-movie-76", tmdbId: 76, title: "Before Sunrise", type: "movie" }],
    },
    watched: ["tmdb-movie-76"],
  },
  korean_cinema: {
    name: "Korean Cinema",
    taste: {
      primaryGenres: ["Thriller", "Crime", "Drama"],
      secondaryGenres: [],
      avoidedGenres: [],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      preferredCountries: ["KR"],
      preferredLanguages: ["ko"],
      evidenceTitles: ["Parasite", "Memories of Murder"],
      evidenceStrength: "strong",
      tasteAnchors: [{ id: "tmdb-movie-496243", tmdbId: 496243, title: "Parasite", type: "movie" }],
    },
    watched: ["tmdb-movie-496243", "tmdb-movie-11423"],
  },
  mainstream_action: {
    name: "Mainstream Action",
    taste: {
      primaryGenres: ["Action", "Adventure"],
      secondaryGenres: ["Science Fiction"],
      avoidedGenres: [],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      preferredCountries: ["US"],
      preferredLanguages: ["en"],
      evidenceTitles: ["Mad Max: Fury Road", "John Wick"],
      evidenceStrength: "strong",
      tasteAnchors: [{ id: "tmdb-movie-76341", tmdbId: 76341, title: "Mad Max: Fury Road", type: "movie" }],
    },
    watched: ["tmdb-movie-76341", "tmdb-movie-245891"],
  },
  indie_cinema: {
    name: "Independent Cinema",
    taste: {
      primaryGenres: ["Drama"],
      secondaryGenres: ["Mystery"],
      avoidedGenres: [],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      preferredCountries: ["US", "GB", "FR"],
      preferredLanguages: ["en", "fr"],
      evidenceTitles: ["Moonlight", "Aftersun"],
      evidenceStrength: "moderate",
      tasteAnchors: [{ id: "tmdb-movie-376867", tmdbId: 376867, title: "Moonlight", type: "movie" }],
    },
    watched: ["tmdb-movie-376867"],
  },
  horror: {
    name: "Horror",
    taste: {
      primaryGenres: ["Horror", "Mystery"],
      secondaryGenres: ["Thriller"],
      avoidedGenres: ["Comedy", "Family"],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      preferredCountries: ["US"],
      preferredLanguages: ["en"],
      evidenceTitles: ["Hereditary", "The Witch"],
      evidenceStrength: "strong",
      tasteAnchors: [{ id: "tmdb-movie-493922", tmdbId: 493922, title: "Hereditary", type: "movie" }],
    },
    watched: ["tmdb-movie-493922"],
  },
  anime: {
    name: "Anime",
    taste: {
      primaryGenres: ["Animation", "Fantasy"],
      secondaryGenres: ["Adventure", "Drama"],
      avoidedGenres: [],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      preferredCountries: ["JP"],
      preferredLanguages: ["ja"],
      evidenceTitles: ["Spirited Away", "Your Name."],
      evidenceStrength: "strong",
      tasteAnchors: [{ id: "tmdb-movie-129", tmdbId: 129, title: "Spirited Away", type: "movie" }],
    },
    watched: ["tmdb-movie-129", "tmdb-movie-372058"],
  },
  documentary: {
    name: "Documentary",
    taste: {
      primaryGenres: ["Documentary"],
      secondaryGenres: ["History"],
      avoidedGenres: [],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      preferredCountries: ["US", "GB"],
      preferredLanguages: ["en"],
      evidenceTitles: ["Free Solo"],
      evidenceStrength: "moderate",
      tasteAnchors: [{ id: "tmdb-movie-515042", tmdbId: 515042, title: "Free Solo", type: "movie" }],
    },
    watched: ["tmdb-movie-515042"],
  },
  tv_series: {
    name: "TV Series",
    taste: {
      primaryGenres: ["Drama", "Crime"],
      secondaryGenres: ["Mystery"],
      avoidedGenres: [],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      preferredCountries: ["US", "GB"],
      preferredLanguages: ["en"],
      evidenceTitles: ["Breaking Bad", "True Detective"],
      evidenceStrength: "strong",
      tasteAnchors: [{ id: "tmdb-tv-1396", tmdbId: 1396, title: "Breaking Bad", type: "tv" }],
    },
    watched: ["tmdb-tv-1396", "tmdb-tv-46648"],
  },
  family: {
    name: "Family",
    taste: {
      primaryGenres: ["Family", "Animation"],
      secondaryGenres: ["Adventure", "Comedy"],
      avoidedGenres: ["Horror"],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      preferredCountries: ["US"],
      preferredLanguages: ["en"],
      evidenceTitles: ["Toy Story", "Inside Out"],
      evidenceStrength: "strong",
      tasteAnchors: [{ id: "tmdb-movie-862", tmdbId: 862, title: "Toy Story", type: "movie" }],
    },
    watched: ["tmdb-movie-862"],
  },
  cold_start: {
    name: "Cold Start",
    taste: {
      primaryGenres: [],
      secondaryGenres: [],
      avoidedGenres: [],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      evidenceStrength: "insufficient",
    },
    watched: [],
  },
  large_history: {
    name: "Large History",
    taste: {
      primaryGenres: ["Crime", "Thriller", "Drama"],
      secondaryGenres: ["Mystery"],
      avoidedGenres: ["Romance"],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      preferredCountries: ["US"],
      preferredLanguages: ["en"],
      evidenceTitles: ["Se7en", "The Godfather", "GoodFellas"],
      evidenceStrength: "strong",
      tasteAnchors: [{ id: "tmdb-movie-807", tmdbId: 807, title: "Se7en", type: "movie" }],
    },
    watched: [
      "tmdb-movie-807", "tmdb-movie-238", "tmdb-movie-240", "tmdb-movie-769", "tmdb-movie-278",
      "tmdb-movie-497", "tmdb-movie-680", "tmdb-movie-550", "tmdb-movie-155", "tmdb-movie-27205",
      "tmdb-movie-1124", "tmdb-movie-1949", "tmdb-movie-1422", "tmdb-movie-10681", "tmdb-movie-146233",
    ],
  },
  strong_negative: {
    name: "Strong Negative",
    taste: {
      primaryGenres: ["Thriller", "Crime"],
      secondaryGenres: ["Drama"],
      avoidedGenres: ["Horror", "Comedy", "Animation", "Family"],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      preferredCountries: ["US"],
      preferredLanguages: ["en"],
      evidenceTitles: ["Zodiac"],
      evidenceStrength: "strong",
      tasteAnchors: [{ id: "tmdb-movie-1949", tmdbId: 1949, title: "Zodiac", type: "movie" }],
    },
    watched: ["tmdb-movie-1949"],
  },
  conflicting: {
    name: "Conflicting Preferences",
    taste: {
      primaryGenres: ["Horror", "Comedy", "Romance"],
      secondaryGenres: ["Action"],
      avoidedGenres: [],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      preferredCountries: ["US"],
      preferredLanguages: ["en"],
      evidenceTitles: ["Get Out", "Before Sunrise"],
      evidenceStrength: "moderate",
      tasteAnchors: [{ id: "tmdb-movie-419430", tmdbId: 419430, title: "Get Out", type: "movie" }],
    },
    watched: ["tmdb-movie-419430"],
  },
};

function buildCases() {
  const cases = [];
  const profileKeys = Object.keys(PROFILES);

  // Generate 70 baseline + filter combinations across all 14 profiles (5 variants each)
  for (const key of profileKeys) {
    const isTV = key === "tv_series";
    const mediaType = isTV ? "tv" : "movie";
    cases.push({ profileKey: key, filters: { mediaType }, label: `${key}:default` });
    cases.push({ profileKey: key, filters: { mediaType, minRating: 7.4 }, label: `${key}:minRating7.4` });
    cases.push({ profileKey: key, filters: { mediaType, yearMin: 2010 }, label: `${key}:since2010` });
    cases.push({ profileKey: key, filters: { mediaType, hiddenGemsOnly: true }, label: `${key}:hiddenGems` });
    cases.push({ profileKey: key, filters: { mediaType, rewatchMode: true }, label: `${key}:rewatch` });
  }

  // Add 30 varied natural-language, genre-AND, country, language & negative requests -> Total = 100
  const extraCases = [
    { profileKey: "korean_cinema", filters: { mediaType: "movie", naturalQuery: "Korean revenge thrillers" }, label: "nl:korean_revenge" },
    { profileKey: "psych_thriller", filters: { mediaType: "movie", naturalQuery: "Movies similar to Oldboy but not necessarily Korean" }, label: "nl:similar_oldboy_any_lang" },
    { profileKey: "psych_thriller", filters: { mediaType: "movie", naturalQuery: "Psychological thrillers without supernatural horror" }, label: "nl:psych_no_supernatural" },
    { profileKey: "tv_series", filters: { mediaType: "tv", naturalQuery: "Detective series" }, label: "nl:detective_tv" },
    { profileKey: "mainstream_action", filters: { mediaType: "movie", naturalQuery: "Heist movies under 2 hours" }, label: "nl:heist_under_2h" },
    { profileKey: "romance", filters: { mediaType: "movie", genreIds: [10749, 18], language: "fr" }, label: "filter:fr_romance_drama" },
    { profileKey: "korean_cinema", filters: { mediaType: "movie", country: "KR", genreIds: [80, 53] }, label: "filter:kr_crime_thriller" },
    { profileKey: "anime", filters: { mediaType: "movie", language: "ja", genreIds: [16] }, label: "filter:ja_animation" },
    { profileKey: "documentary", filters: { mediaType: "movie", genreIds: [99], minRating: 7.0 }, label: "filter:doc_7plus" },
    { profileKey: "family", filters: { mediaType: "movie", genreIds: [10751, 16] }, label: "filter:family_animation" },
    { profileKey: "large_history", filters: { mediaType: "movie", genreIds: [80, 18] }, label: "filter:large_crime_drama" },
    { profileKey: "strong_negative", filters: { mediaType: "movie", genreIds: [53] }, label: "filter:neg_thriller" },
    { profileKey: "indie_cinema", filters: { mediaType: "movie", country: "IN", genreIds: [18], minRating: 7.0 }, label: "filter:in_drama" },
    { profileKey: "tv_series", filters: { mediaType: "tv", genreIds: [80, 18] }, label: "filter:tv_crime_drama" },
    { profileKey: "tv_series", filters: { mediaType: "tv", naturalQuery: "A series similar to Breaking Bad" }, label: "nl:similar_breaking_bad" },
    { profileKey: "horror", filters: { mediaType: "movie", genreIds: [27, 9648], yearMin: 2015 }, label: "filter:horror_mystery_2015" },
    { profileKey: "mainstream_action", filters: { mediaType: "movie", genreIds: [28, 878], minRating: 7.0 }, label: "filter:action_scifi" },
    { profileKey: "cold_start", filters: { mediaType: "movie", country: "JP", minRating: 7.2 }, label: "cold:jp_7.2" },
    { profileKey: "cold_start", filters: { mediaType: "tv", language: "ko", minRating: 7.5 }, label: "cold:ko_tv" },
    { profileKey: "conflicting", filters: { mediaType: "movie", genreIds: [35, 27] }, label: "filter:horror_comedy" },
    { profileKey: "psych_thriller", filters: { mediaType: "movie", genreIds: [53, 9648], maxRating: 8.5 }, label: "filter:psych_max8.5" },
    { profileKey: "romance", filters: { mediaType: "movie", yearMin: 1995, yearMax: 2010, genreIds: [10749] }, label: "filter:romance_95_10" },
    { profileKey: "korean_cinema", filters: { mediaType: "movie", language: "ko", minRating: 7.5 }, label: "filter:ko_7.5" },
    { profileKey: "indie_cinema", filters: { mediaType: "movie", language: "fr", minRating: 7.2 }, label: "filter:fr_7.2" },
    { profileKey: "anime", filters: { mediaType: "tv", language: "ja", genreIds: [16] }, label: "filter:ja_tv_anime" },
    { profileKey: "documentary", filters: { mediaType: "tv", genreIds: [99] }, label: "filter:tv_doc" },
    { profileKey: "family", filters: { mediaType: "movie", runtimeCategory: "short", genreIds: [16] }, label: "filter:short_anim" },
    { profileKey: "large_history", filters: { mediaType: "movie", page: 2 }, label: "page2:large_history" },
    { profileKey: "strong_negative", filters: { mediaType: "movie", naturalQuery: "Crime movies without comedy" }, label: "nl:crime_no_comedy" },
    { profileKey: "conflicting", filters: { mediaType: "tv", genreIds: [18] }, label: "conflicting:tv_drama" },
  ];

  return [...cases, ...extraCases];
}

function computeDcg(relevances) {
  return relevances.reduce((acc, rel, i) => acc + (Math.pow(2, rel) - 1) / Math.log2(i + 2), 0);
}

function scoreItemRelevance(rec, filters, taste) {
  const item = rec.media;
  // Mandatory constraint check
  if (item.type !== filters.mediaType) return { rel: 0, violation: "media_type_mismatch" };
  if (filters.minRating && item.tmdbVoteAverage && item.tmdbVoteAverage < filters.minRating) {
    return { rel: 0, violation: "min_rating_violation" };
  }
  if (filters.yearMin && (!item.releaseYear || item.releaseYear < filters.yearMin)) {
    return { rel: 0, violation: "year_min_violation" };
  }
  if (filters.yearMax && (!item.releaseYear || item.releaseYear > filters.yearMax)) {
    return { rel: 0, violation: "year_max_violation" };
  }
  if (filters.language && item.language.toLowerCase() !== filters.language.toLowerCase()) {
    return { rel: 0, violation: "language_violation" };
  }

  let rel = 1; // Eligible
  const primaryMatch = item.genres.some((g) => (taste.primaryGenres || []).includes(g));
  const anchorOrPlot = rec.provenance === "similar_anchor" || rec.whyItMatches.includes("synopsis points to");
  if (primaryMatch || anchorOrPlot) rel = 2;
  if (primaryMatch && anchorOrPlot) rel = 3;
  return { rel, violation: null };
}

async function runEval() {
  const cases = buildCases();
  console.log(`=== CINNOIR 100-REQUEST RECOMMENDATION EVALUATION (${cases.length} cases) ===`);

  const latencies = [];
  const uniqueCatalogueIds = new Set();
  let totalConstraintViolations = 0;
  let totalWatchedLeakage = 0;
  let totalDuplicates = 0;
  let totalIdentityErrors = 0;
  let p5Sum = 0;
  let p10Sum = 0;
  let ndcg10Sum = 0;
  let diversitySum = 0;
  let nonEmptyCount = 0;

  const BATCH_SIZE = 5;
  for (let i = 0; i < cases.length; i += BATCH_SIZE) {
    const batch = cases.slice(i, i + BATCH_SIZE);
    const batchRes = await Promise.all(
      batch.map(async (c) => {
        const prof = PROFILES[c.profileKey];
        const t0 = performance.now();
        const res = await FindMyTypeEngine.execute(
          c.filters,
          { watchedMediaIds: prof.watched },
          prof.taste
        );
        const ms = performance.now() - t0;
        return { c, prof, res, ms };
      })
    );

    for (const { c, prof, res, ms } of batchRes) {
      latencies.push(ms);
      const results = res.results;
      if (results.length > 0) nonEmptyCount++;

      // Duplicates
      const ids = results.map((r) => r.media.id);
      if (new Set(ids).size !== ids.length) totalDuplicates++;

      // Watched leakage (outside rewatchMode)
      if (!c.filters.rewatchMode) {
        for (const id of ids) {
          if (prof.watched.includes(id)) totalWatchedLeakage++;
        }
      }

      // Identity & constraint violations + graded relevance
      const top10 = results.slice(0, 10);
      const rels = [];
      const genreSet = new Set();
      for (const rec of top10) {
        uniqueCatalogueIds.add(rec.media.id);
        rec.media.genres.forEach((g) => genreSet.add(g));
        if (rec.media.type !== c.filters.mediaType) totalIdentityErrors++;
        const { rel, violation } = scoreItemRelevance(rec, c.filters, prof.taste);
        if (violation) {
          totalConstraintViolations++;
          console.warn(`Constraint violation [${c.label}]: ${violation} on ${rec.media.title}`);
        }
        rels.push(rel);
      }

      const top5Rels = rels.slice(0, 5);
      p5Sum += top5Rels.length ? top5Rels.filter((r) => r >= 2).length / top5Rels.length : 1;
      p10Sum += rels.length ? rels.filter((r) => r >= 2).length / rels.length : 1;
      const dcg = computeDcg(rels);
      const idealDcg = computeDcg([...rels].sort((a, b) => b - a));
      ndcg10Sum += idealDcg > 0 ? dcg / idealDcg : 1;
      diversitySum += genreSet.size;
    }
  }

  latencies.sort((a, b) => a - b);
  const medianMs = Math.round(latencies[Math.floor(latencies.length / 2)]);
  const p95Ms = Math.round(latencies[Math.floor(latencies.length * 0.95)]);

  console.log(`\nResults across ${cases.length} live requests:`);
  console.log(`- Non-empty responses:       ${nonEmptyCount}/${cases.length}`);
  console.log(`- Precision@5 (rel>=2):      ${(p5Sum / cases.length).toFixed(3)}`);
  console.log(`- Precision@10 (rel>=2):     ${(p10Sum / cases.length).toFixed(3)}`);
  console.log(`- NDCG@10:                   ${(ndcg10Sum / cases.length).toFixed(3)}`);
  console.log(`- Watched-title leakage:     ${totalWatchedLeakage}`);
  console.log(`- Mandatory violations:      ${totalConstraintViolations}`);
  console.log(`- Duplicate result batches:  ${totalDuplicates}`);
  console.log(`- Movie/TV identity errors:  ${totalIdentityErrors}`);
  console.log(`- Mean genres per top-10:    ${(diversitySum / cases.length).toFixed(2)}`);
  console.log(`- Unique catalogue coverage: ${uniqueCatalogueIds.size} titles`);
  console.log(`- Latency Median / P95:      ${medianMs} ms / ${p95Ms} ms`);

  assert.equal(totalWatchedLeakage, 0, "Zero watched-title leakage required");
  assert.equal(totalConstraintViolations, 0, "Zero mandatory constraint violations required");
  assert.equal(totalDuplicates, 0, "Zero duplicates required");
  assert.equal(totalIdentityErrors, 0, "Zero movie/TV identity errors required");
  console.log("\n=== 100-REQUEST EVALUATION PASSED ALL HARD GATES ===");
}

runEval().catch((err) => {
  console.error("100-request evaluation failed:", err);
  process.exit(1);
});
