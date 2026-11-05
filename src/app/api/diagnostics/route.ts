import { NextResponse } from "next/server";
import { MediaDataService } from "@/services/tmdb";

interface DiagnosticCheck {
  id: string;
  name: string;
  status: "pass" | "fail" | "warn";
  latencyMs: number;
  details: string;
  count?: number;
}

export async function GET() {
  const checks: DiagnosticCheck[] = [];
  const startTotal = Date.now();

  // 1. TMDB Environment Credentials Check
  const token = process.env.TMDB_READ_ACCESS_TOKEN;
  const apiKey = process.env.TMDB_API_KEY;
  const hasTmdbAuth = Boolean(token || apiKey);

  checks.push({
    id: "tmdb-credentials",
    name: "TMDB API Credentials",
    status: hasTmdbAuth ? "pass" : "fail",
    latencyMs: 0,
    details: hasTmdbAuth
      ? `Configured via ${token ? "TMDB_READ_ACCESS_TOKEN (Bearer)" : "TMDB_API_KEY"}`
      : "MISSING: Neither TMDB_READ_ACCESS_TOKEN nor TMDB_API_KEY is configured in server environment.",
  });

  // 2. TMDB Trending Movies
  const tMoviesStart = Date.now();
  try {
    const movies = await MediaDataService.getTrendingMovies(10);
    const hasValidPosters = movies.length > 0 && movies.every((m) => m.posterUrl?.startsWith("https://image.tmdb.org/"));
    checks.push({
      id: "tmdb-trending-movies",
      name: "TMDB Trending Movies (/trending/movie/week)",
      status: movies.length > 0 && hasValidPosters ? "pass" : "fail",
      latencyMs: Date.now() - tMoviesStart,
      count: movies.length,
      details:
        movies.length > 0
          ? `Fetched ${movies.length} live trending movies with verified TMDB CDN poster URLs.`
          : "Zero trending movies returned.",
    });
  } catch (err: unknown) {
    checks.push({
      id: "tmdb-trending-movies",
      name: "TMDB Trending Movies (/trending/movie/week)",
      status: "fail",
      latencyMs: Date.now() - tMoviesStart,
      details: err instanceof Error ? err.message : "Request failed",
    });
  }

  // 3. TMDB Trending TV Shows
  const tTVStart = Date.now();
  try {
    const shows = await MediaDataService.getTrendingTV(10);
    checks.push({
      id: "tmdb-trending-tv",
      name: "TMDB Trending TV (/trending/tv/week)",
      status: shows.length > 0 ? "pass" : "fail",
      latencyMs: Date.now() - tTVStart,
      count: shows.length,
      details: shows.length > 0 ? `Fetched ${shows.length} live trending TV shows.` : "Zero trending TV shows returned.",
    });
  } catch (err: unknown) {
    checks.push({
      id: "tmdb-trending-tv",
      name: "TMDB Trending TV (/trending/tv/week)",
      status: "fail",
      latencyMs: Date.now() - tTVStart,
      details: err instanceof Error ? err.message : "Request failed",
    });
  }

  // 4. TMDB Search Precision Check
  const searchStart = Date.now();
  try {
    const searchResults = await MediaDataService.search("Oppenheimer", "movie");
    const oppenheimer = searchResults.find((m) => m.title.toLowerCase().includes("oppenheimer"));
    checks.push({
      id: "tmdb-search",
      name: "TMDB Search Pipeline (/search/multi)",
      status: oppenheimer ? "pass" : "fail",
      latencyMs: Date.now() - searchStart,
      count: searchResults.length,
      details: oppenheimer
        ? `Found exact match '${oppenheimer.title}' (ID: ${oppenheimer.id}, Year: ${oppenheimer.releaseYear}).`
        : "Failed to find 'Oppenheimer' in search results.",
    });
  } catch (err: unknown) {
    checks.push({
      id: "tmdb-search",
      name: "TMDB Search Pipeline (/search/multi)",
      status: "fail",
      latencyMs: Date.now() - searchStart,
      details: err instanceof Error ? err.message : "Request failed",
    });
  }

  // 5. Avengers: Doomsday vs Pulp Fiction Poster Invariant Check
  const doomsdayStart = Date.now();
  try {
    const details = await MediaDataService.getMovieDetails("1003596");
    const isPulpFictionPoster = details?.movie.posterUrl?.includes("d5iIlFn5s0ImszYzBPb8JPIfbXD");
    const isDoomsday = details?.movie.title === "Avengers: Doomsday";
    const has2026Date = details?.movie.releaseYear === 2026 || details?.movie.releaseDate?.startsWith("2026");

    const passesInvariant = isDoomsday && !isPulpFictionPoster && has2026Date;
    checks.push({
      id: "avengers-doomsday-invariant",
      name: "Avengers: Doomsday TMDB Invariant & Poster Check",
      status: passesInvariant ? "pass" : "fail",
      latencyMs: Date.now() - doomsdayStart,
      details: passesInvariant
        ? `Verified title '${details?.movie.title}', date '${details?.movie.releaseDate}', poster '${details?.movie.posterUrl}' (NOT Pulp Fiction).`
        : `INVARIANT VIOLATION: isDoomsday=${isDoomsday}, isPulpFictionPoster=${isPulpFictionPoster}, releaseDate=${details?.movie.releaseDate}`,
    });
  } catch (err: unknown) {
    checks.push({
      id: "avengers-doomsday-invariant",
      name: "Avengers: Doomsday TMDB Invariant & Poster Check",
      status: "fail",
      latencyMs: Date.now() - doomsdayStart,
      details: err instanceof Error ? err.message : "Request failed",
    });
  }

  // 6. Moods Engine Verification (12 Archetypal Moods)
  const moodStart = Date.now();
  try {
    const moodRes = await MediaDataService.getMoodTitles("mind-bending", "all", 1);
    checks.push({
      id: "tmdb-mood-engine",
      name: "Mood Discovery Engine (/api/media/mood)",
      status: moodRes.results.length > 0 ? "pass" : "fail",
      latencyMs: Date.now() - moodStart,
      count: moodRes.results.length,
      details:
        moodRes.results.length > 0
          ? `Returned ${moodRes.results.length} titles for 'mind-bending' mood (Total pool: ${moodRes.totalResults}).`
          : "Zero titles returned for mood discovery.",
    });
  } catch (err: unknown) {
    checks.push({
      id: "tmdb-mood-engine",
      name: "Mood Discovery Engine (/api/media/mood)",
      status: "fail",
      latencyMs: Date.now() - moodStart,
      details: err instanceof Error ? err.message : "Request failed",
    });
  }

  // 7. This or That Matchup Calibration Engine
  const totStart = Date.now();
  try {
    const matchups = await MediaDataService.getThisOrThatMatchups("all", 1);
    const hasValidPairings =
      matchups.length > 0 &&
      matchups.every((m) => Boolean(m.itemA && m.itemB && m.itemA.posterUrl && m.itemB.posterUrl));

    checks.push({
      id: "this-or-that-engine",
      name: "This or That Contender Arena (/api/media/this-or-that)",
      status: hasValidPairings ? "pass" : "fail",
      latencyMs: Date.now() - totStart,
      count: matchups.length,
      details: hasValidPairings
        ? `Calibrated ${matchups.length} balanced head-to-head cinema pairings with valid posters.`
        : "Failed to generate valid contender matchups.",
    });
  } catch (err: unknown) {
    checks.push({
      id: "this-or-that-engine",
      name: "This or That Contender Arena (/api/media/this-or-that)",
      status: "fail",
      latencyMs: Date.now() - totStart,
      details: err instanceof Error ? err.message : "Request failed",
    });
  }

  // 8. Personalized Taste Recommendation Engine
  const recStart = Date.now();
  try {
    const recs = await MediaDataService.getPersonalizedRecommendations(
      ["Psychological Thriller", "Mystery"],
      ["Identity", "Morality"],
      [],
      new Set()
    );
    const hasRecommendations =
      recs.strongestMatches.length > 0 || recs.movies.length > 0 || recs.tvShows.length > 0;

    checks.push({
      id: "recommendations-engine",
      name: "Personalized Cinema Recommendation Engine",
      status: hasRecommendations ? "pass" : "fail",
      latencyMs: Date.now() - recStart,
      count: recs.strongestMatches.length + recs.movies.length + recs.tvShows.length,
      details: hasRecommendations
        ? `Generated personalized tiers: ${recs.strongestMatches.length} strongest matches, ${recs.movies.length} movies, ${recs.tvShows.length} TV series.`
        : "Zero recommendations generated.",
    });
  } catch (err: unknown) {
    checks.push({
      id: "recommendations-engine",
      name: "Personalized Cinema Recommendation Engine",
      status: "fail",
      latencyMs: Date.now() - recStart,
      details: err instanceof Error ? err.message : "Request failed",
    });
  }

  // 9. Supabase Auth & PostgreSQL Environment
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const hasSupabase = Boolean(supabaseUrl && supabaseAnon);

  checks.push({
    id: "supabase-connection",
    name: "Supabase Mumbai PostgreSQL & Auth",
    status: hasSupabase ? "pass" : "warn",
    latencyMs: 0,
    details: hasSupabase
      ? `Supabase URL configured: ${supabaseUrl?.replace(/(https:\/\/)([^.]+)(.*)/, "$1$2***$3")}`
      : "Supabase client credentials not set in current process environment.",
  });

  // 10. Watchmode Streaming Provider Integration
  const watchmodeKey = process.env.WATCHMODE_API_KEY;
  checks.push({
    id: "watchmode-credentials",
    name: "Watchmode Streaming Verification API",
    status: watchmodeKey ? "pass" : "warn",
    latencyMs: 0,
    details: watchmodeKey
      ? "Configured for OTT streaming availability and deep-linking."
      : "WATCHMODE_API_KEY not configured. Falling back to native TMDB watch provider feeds.",
  });

  const totalPassed = checks.filter((c) => c.status === "pass").length;
  const totalFailed = checks.filter((c) => c.status === "fail").length;
  const totalWarn = checks.filter((c) => c.status === "warn").length;

  return NextResponse.json({
    status: totalFailed === 0 ? "healthy" : "degraded",
    timestamp: new Date().toISOString(),
    totalDurationMs: Date.now() - startTotal,
    summary: {
      total: checks.length,
      passed: totalPassed,
      failed: totalFailed,
      warnings: totalWarn,
    },
    checks,
  });
}
