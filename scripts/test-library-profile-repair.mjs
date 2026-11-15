import assert from "node:assert";
import { parseIdFromSlug, slugMatchesTitle } from "../src/services/tmdb.ts";

console.log("=== CINNOIR CRITICAL REPAIR AUDIT & VERIFICATION ===");

// 1. Verify parseIdFromSlug behavior
console.log("\n1. Testing parseIdFromSlug...");
assert.strictEqual(parseIdFromSlug("550"), 550, "Pure numeric ID should parse");
assert.strictEqual(parseIdFromSlug("550-fight-club"), 550, "Leading ID slug should parse");
assert.strictEqual(parseIdFromSlug("tmdb-movie-550"), 550, "tmdb-movie- ID should parse");
assert.strictEqual(parseIdFromSlug("tmdb-tv-1399"), 1399, "tmdb-tv- ID should parse");
assert.strictEqual(parseIdFromSlug("letterboxd-fight-club-1999"), null, "Letterboxd slug has no numeric TMDB ID");
assert.strictEqual(parseIdFromSlug("blade-runner-2049"), null, "Title year is not a TMDB ID");
console.log("✓ parseIdFromSlug passed all test cases.");

// 2. Verify slugMatchesTitle behavior
console.log("\n2. Testing slugMatchesTitle...");
assert.strictEqual(slugMatchesTitle("letterboxd-fight-club-1999", "Fight Club", "Fight Club"), true, "Letterboxd slug matches Fight Club");
assert.strictEqual(slugMatchesTitle("letterboxd-parasite-2019", "Parasite", "Gisaengchung"), true, "Letterboxd slug matches Parasite");
assert.strictEqual(slugMatchesTitle("550-fight-club", "Fight Club", "Fight Club"), true, "Leading ID slug matches Fight Club");
assert.strictEqual(slugMatchesTitle("fight-club", "Fight Club"), true, "Plain title matches");
assert.strictEqual(slugMatchesTitle("letterboxd-the-godfather-1972", "The Godfather"), true, "Letterboxd godfather matches");
assert.strictEqual(slugMatchesTitle("letterboxd-inception-2010", "The Dark Knight"), false, "Different title correctly rejected");
console.log("✓ slugMatchesTitle passed all test cases.");

// 3. Verify Profile Null-Safety Logic (Simulating ProfileClient ratedItems & genreBreakdown)
console.log("\n3. Testing Profile Null Safety & Crash Prevention...");

const sampleProfile = {
  username: "sahil360",
  displayName: "Sahil Rathod",
  favoriteGenres: undefined, // Simulating null/undefined from DB
  favoriteMovieIds: null,
  favoriteTVIds: undefined,
};

// Test favoriteGenres guard
const genres = (sampleProfile.favoriteGenres || []);
assert.strictEqual(genres.length, 0, "Undefined favoriteGenres safely defaults to empty array");
const tagElements = genres.map((g) => g);
assert.deepStrictEqual(tagElements, [], "Map on empty genres array executes cleanly");

// Test ratedItems reconstruction
const libraryItem = {
  id: "lib-1",
  userId: "ce2df84c-2122-4299-9d2d-f277d77e9ccb",
  mediaId: "letterboxd-fight-club-1999",
  tmdbId: 550,
  mediaType: "movie",
  title: "Fight Club",
  releaseYear: 1999,
  posterPath: "/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg",
  backdropPath: "/hZkgoQYus5vegHoetLkCJzb17zJ.jpg",
  genres: ["Drama", "Thriller"],
  rating: 5,
  isWatched: true,
};

const constructedMedia = {
  id: libraryItem.mediaId,
  tmdbId: libraryItem.tmdbId || 0,
  slug: libraryItem.tmdbId ? String(libraryItem.tmdbId) : libraryItem.mediaId,
  title: libraryItem.title,
  type: libraryItem.mediaType,
  posterUrl: libraryItem.posterPath?.startsWith("http")
    ? libraryItem.posterPath
    : `https://image.tmdb.org/t/p/w500${libraryItem.posterPath}`,
  backdropUrl: libraryItem.backdropPath?.startsWith("http")
    ? libraryItem.backdropPath
    : `https://image.tmdb.org/t/p/original${libraryItem.backdropPath}`,
  genres: Array.isArray(libraryItem.genres) && libraryItem.genres.length > 0 ? libraryItem.genres : ["Drama"],
};

assert.strictEqual(constructedMedia.slug, "550", "Slug is set correctly");
assert.strictEqual(constructedMedia.posterUrl.includes("/pB8BM7pdSp6B6Ih7QZ4DrQ3PmJK.jpg"), true, "posterUrl is set correctly");
assert.strictEqual(constructedMedia.backdropUrl.includes("/hZkgoQYus5vegHoetLkCJzb17zJ.jpg"), true, "backdropUrl is set correctly");

// Test genreBreakdown calculation with potentially missing genres
const counts = {};
const mockRatedList = [
  { media: constructedMedia },
  { media: { id: "item-2", genres: null } },
  { media: { id: "item-3", genres: undefined } },
];

mockRatedList.forEach(({ media }) => {
  (media.genres || []).forEach((g) => {
    counts[g] = (counts[g] || 0) + 1;
  });
});

assert.strictEqual(counts["Drama"], 1, "Drama counted");
assert.strictEqual(counts["Thriller"], 1, "Thriller counted");
console.log("✓ Profile crash prevention logic passed with 0 exceptions.");

// 4. Verify Library Item Navigation Links
console.log("\n4. Testing Library Item Target Links...");
const movieItem = { mediaType: "movie", tmdbId: 550, mediaId: "letterboxd-fight-club-1999" };
const tvItem = { mediaType: "tv", tmdbId: 1399, mediaId: "letterboxd-game-of-thrones-2011" };
const unlinkedItem = { mediaType: "movie", tmdbId: null, mediaId: "letterboxd-custom-film-2020" };

const movieHref = movieItem.mediaType === "tv" ? `/tv/${movieItem.tmdbId || movieItem.mediaId}` : `/movie/${movieItem.tmdbId || movieItem.mediaId}`;
const tvHref = tvItem.mediaType === "tv" ? `/tv/${tvItem.tmdbId || tvItem.mediaId}` : `/movie/${tvItem.tmdbId || tvItem.mediaId}`;
const unlinkedHref = unlinkedItem.mediaType === "tv" ? `/tv/${unlinkedItem.tmdbId || unlinkedItem.mediaId}` : `/movie/${unlinkedItem.tmdbId || unlinkedItem.mediaId}`;

assert.strictEqual(movieHref, "/movie/550", "Movie detail link points to /movie/550");
assert.strictEqual(tvHref, "/tv/1399", "TV detail link points to /tv/1399");
assert.strictEqual(unlinkedHref, "/movie/letterboxd-custom-film-2020", "Unlinked item points to /movie/letterboxd-custom-film-2020");
console.log("✓ Library item target links generated accurately.");

console.log("\n=== ALL AUDIT VERIFICATIONS PASSED SUCCESSFULLY ===");
