import { NextRequest, NextResponse } from "next/server";
import { MediaDataService, fetchFromTMDB } from "@/services/tmdb";
import { WatchmodeService } from "@/services/watchmode";
import { TVmazeService } from "@/services/tvmaze";
import { ExternalProviders } from "@/services/externalProviders";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/api-headers";

async function loadCatalogueHistory(expectedAccount?: string | null) {
  const [{ createClient }, { loadUserTasteContext }] = await Promise.all([
    import("@/lib/supabase/server"),
    import("@/lib/supabase/userTasteContext"),
  ]);
  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") throw error;
  if (expectedAccount != null && user?.id !== expectedAccount) return { accountChanged: true } as const;
  if (!user) return { accountChanged: false } as const;
  const context = await loadUserTasteContext(client, user.id, {
    requireViewingHistory: true,
    enrichMetadataLimit: 0,
  });
  return { accountChanged: false, exclusion: context.exclusionEngine } as const;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  const { path } = await params;
  const endpoint = path.join("/");
  const searchParams = req.nextUrl.searchParams;

  // Handle dedicated endpoints
  if (endpoint === "search") {
    const query = searchParams.get("query") || "";
    const filterType =
      (searchParams.get("type") as "all" | "movie" | "tv" | "person" | "episode") || "all";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const searchRes = await MediaDataService.universalSearch(query, filterType, page);
    return NextResponse.json({
      source: "tmdb_live",
      ...searchRes,
    });
  }

  if (path[0] === "person" && path[1]) {
    const person = await MediaDataService.getPersonDetails(path[1]);
    if (!person) {
      return NextResponse.json({ error: "Person not found" }, { status: 404 });
    }
    return NextResponse.json({ source: "tmdb_live", person });
  }

  if (path[0] === "tmdb" && path[1] === "tv" && path[2] && path[3] === "season" && path[4]) {
    const tvId = Number(path[2]);
    const seasonNum = Number(path[4]);
    if (!Number.isSafeInteger(tvId) || tvId <= 0 || !Number.isSafeInteger(seasonNum) || seasonNum < 0) {
      return NextResponse.json({ error: "Invalid season parameters" }, { status: 400 });
    }
    const season = await MediaDataService.getTVSeason(tvId, seasonNum);
    if (!season) {
      return NextResponse.json({ error: "Season not found" }, { status: 404 });
    }
    return NextResponse.json({ source: "tmdb_live", season });
  }

  if (endpoint === "discover") {
    const type = (searchParams.get("type") as "movie" | "tv") || "movie";
    const genreId = searchParams.get("genreId") ? parseInt(searchParams.get("genreId")!, 10) : undefined;
    const genreIdsParam = searchParams.get("genreIds") || "";
    const genreIds = genreIdsParam
      .split(",")
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n > 0);
    const sortBy = searchParams.get("sortBy") || "popularity.desc";
    const language = searchParams.get("language") || undefined;
    const originCountry = searchParams.get("originCountry") || undefined;
    const year = searchParams.get("year") ? parseInt(searchParams.get("year")!, 10) : undefined;
    const yearMin = searchParams.get("yearMin") ? parseInt(searchParams.get("yearMin")!, 10) : undefined;
    const yearMax = searchParams.get("yearMax") ? parseInt(searchParams.get("yearMax")!, 10) : undefined;
    const minRating = searchParams.get("minRating")
      ? parseFloat(searchParams.get("minRating")!)
      : undefined;
    const maxRating = searchParams.get("maxRating")
      ? parseFloat(searchParams.get("maxRating")!)
      : undefined;
    const maxRuntime = searchParams.get("maxRuntime")
      ? parseInt(searchParams.get("maxRuntime")!, 10)
      : undefined;
    const page = searchParams.get("page") ? parseInt(searchParams.get("page")!, 10) : 1;

    const results = await MediaDataService.discover({
      type,
      genreId,
      genreIds: genreIds.length > 0 ? genreIds : undefined,
      sortBy,
      language,
      originCountry,
      year,
      yearMin,
      yearMax,
      minRating,
      maxRating,
      maxRuntime,
      page,
    });

    return NextResponse.json({
      source: "tmdb_live",
      ...results,
    });
  }

  if (endpoint === "trending") {
    const type = searchParams.get("type") || "movie";
    const results =
      type === "tv"
        ? await MediaDataService.getTrendingTV(20)
        : await MediaDataService.getTrendingMovies(20);
    return NextResponse.json({
      source: "tmdb_live",
      results,
    });
  }

  if (endpoint === "category") {
    const category = searchParams.get("category") || "all";
    const type = (searchParams.get("type") as "movie" | "tv" | "all") || "all";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const results = await MediaDataService.getDiscoverCategory(category, type, page, {
      genreId: searchParams.get("genreId") ? parseInt(searchParams.get("genreId")!, 10) : undefined,
      sortBy: searchParams.get("sortBy") || undefined,
      language: searchParams.get("language") || undefined,
      originCountry: searchParams.get("originCountry") || undefined,
      minRating: searchParams.get("minRating") ? parseFloat(searchParams.get("minRating")!) : undefined,
      maxRuntime: searchParams.get("maxRuntime") ? parseInt(searchParams.get("maxRuntime")!, 10) : undefined,
    });
    return NextResponse.json({ source: "tmdb_live", ...results });
  }

  if (endpoint === "mood") {
    const moodKey = searchParams.get("mood") || "mind-bending";
    const type = (searchParams.get("type") as "all" | "movie" | "tv") || "all";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const excludeParam = searchParams.get("exclude") || "";
    const excludeWatched = searchParams.get("excludeWatched") !== "false";
    const excludedIds = new Set(excludeParam.split(",").filter(Boolean));

    try {
      const history = excludeWatched ? await loadCatalogueHistory(searchParams.get("accountId")) : undefined;
      if (history?.accountChanged) {
        return NextResponse.json({ error: "Your session changed. Please retry." }, { status: 409, headers: PRIVATE_NO_STORE_HEADERS });
      }
      const results = await MediaDataService.getMoodTitles(moodKey, type, page, excludedIds, history?.exclusion);
      return NextResponse.json({
        source: "tmdb_live",
        mood: moodKey,
        ...results,
      }, excludeWatched ? { headers: PRIVATE_NO_STORE_HEADERS } : undefined);
    } catch {
      return NextResponse.json({ error: "Viewing history is temporarily unavailable." }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });
    }
  }

  if (endpoint === "this-or-that") {
    const type = (searchParams.get("type") as "all" | "movie" | "tv") || "all";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));

    const matchups = await MediaDataService.getThisOrThatMatchups(type, page);
    return NextResponse.json({
      source: "tmdb_live",
      matchups,
    });
  }

  if (endpoint === "recommendations") {
    const genresParam = searchParams.get("genres") || "Thriller,Drama,Mystery";
    const themesParam = searchParams.get("themes") || "Identity,Morality";
    const avoidedParam = searchParams.get("avoided") || "";
    const excludeParam = searchParams.get("exclude") || "";

    const topGenres = genresParam.split(",").map((s) => s.trim()).filter(Boolean);
    const preferredThemes = themesParam.split(",").map((s) => s.trim()).filter(Boolean);
    const avoidedGenres = avoidedParam.split(",").map((s) => s.trim()).filter(Boolean);
    const excludedIds = new Set(excludeParam.split(",").map((s) => s.trim()).filter(Boolean));

    try {
      const history = await loadCatalogueHistory();
      const recs = await MediaDataService.getPersonalizedRecommendations(
        topGenres,
        preferredThemes,
        avoidedGenres,
        excludedIds,
        history.exclusion,
      );

      return NextResponse.json({
        source: "tmdb_live",
        recommendations: recs,
      }, { headers: PRIVATE_NO_STORE_HEADERS });
    } catch {
      return NextResponse.json({ error: "Viewing history is temporarily unavailable." }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });
    }
  }

  if (endpoint === "upcoming-episodes") {
    const results = await MediaDataService.getUpcomingTVEpisodes();
    return NextResponse.json({
      source: "tmdb_live",
      results,
    });
  }

  if (endpoint.startsWith("tv-details/")) {
    const id = endpoint.replace("tv-details/", "");
    const full = searchParams.get("full") === "true";
    const details = await MediaDataService.getTVDetails(id, full);
    if (details?.show) {
      return NextResponse.json({ source: "tmdb_live", show: details.show, related: details.related });
    }
    return NextResponse.json({ source: "error", message: "TV show not found" }, { status: 404 });
  }

  if (endpoint.startsWith("tv-season/")) {
    const parts = endpoint.replace("tv-season/", "").split("/");
    const tvId = parseInt(parts[0], 10);
    const seasonNum = parseInt(parts[1], 10) || 1;
    if (isNaN(tvId)) {
      return NextResponse.json({ source: "error", message: "Invalid TV show ID" }, { status: 400 });
    }
    const season = await MediaDataService.getTVSeason(tvId, seasonNum);
    if (season) {
      return NextResponse.json({ source: "tmdb_live", season });
    }
    return NextResponse.json({ source: "error", message: "Season not found" }, { status: 404 });
  }

  if (endpoint.startsWith("movie-details/")) {
    const id = endpoint.replace("movie-details/", "");
    const details = await MediaDataService.getMovieDetails(id);
    if (details?.movie) {
      return NextResponse.json({ source: "tmdb_live", movie: details.movie, related: details.related });
    }
    return NextResponse.json({ source: "error", message: "Movie not found" }, { status: 404 });
  }

  // Watchmode Verified Streaming Availability
  if (endpoint.startsWith("watch-providers/")) {
    const id = endpoint.replace("watch-providers/", "");
    const tmdbId = parseInt(id, 10);
    const type = searchParams.get("type") === "tv" ? "tv" : "movie";
    const imdbId = searchParams.get("imdbId") || undefined;
    const region = (searchParams.get("region") || "IN").toUpperCase();

    if (isNaN(tmdbId)) {
      return NextResponse.json({ source: "error", message: "Invalid media ID" }, { status: 400 });
    }

    try {
      // 1. Query Watchmode for legitimate streaming providers and deeplinks
      const watchmodeResult = await WatchmodeService.getStreamingAvailability({
        type,
        tmdbId,
        imdbId,
        region,
      });

      if (watchmodeResult.hasAvailability) {
        return NextResponse.json({
          source: "watchmode",
          ...watchmodeResult,
        });
      }

      // 2. Supplementary fallback to TMDB watch providers if Watchmode has no listings for this specific title
      const tmdbProviders = await fetchFromTMDB<{
        results?: Record<
          string,
          {
            link?: string;
            flatrate?: Array<{ provider_id: number; provider_name: string; logo_path?: string }>;
            rent?: Array<{ provider_id: number; provider_name: string; logo_path?: string }>;
            buy?: Array<{ provider_id: number; provider_name: string; logo_path?: string }>;
          }
        >;
      }>(`/${type}/${tmdbId}/watch/providers`);

      const regionalData = tmdbProviders?.results?.[region];

      if (regionalData) {
        const stream = (regionalData.flatrate || []).map((p) => ({
          sourceId: p.provider_id,
          name: p.provider_name,
          type: "sub" as const,
          region,
          webUrl: regionalData.link || null,
          logoUrl: p.logo_path ? `https://image.tmdb.org/t/p/w92${p.logo_path}` : undefined,
          format: "HD",
        }));
        const rent = (regionalData.rent || []).map((p) => ({
          sourceId: p.provider_id,
          name: p.provider_name,
          type: "rent" as const,
          region,
          webUrl: regionalData.link || null,
          logoUrl: p.logo_path ? `https://image.tmdb.org/t/p/w92${p.logo_path}` : undefined,
          format: "HD",
        }));
        const buy = (regionalData.buy || []).map((p) => ({
          sourceId: p.provider_id,
          name: p.provider_name,
          type: "buy" as const,
          region,
          webUrl: regionalData.link || null,
          logoUrl: p.logo_path ? `https://image.tmdb.org/t/p/w92${p.logo_path}` : undefined,
          format: "HD",
        }));

        return NextResponse.json({
          source: "tmdb_fallback",
          region,
          countryName: region === "IN" ? "India" : region,
          stream,
          rent,
          buy,
          free: [],
          hasAvailability: stream.length > 0 || rent.length > 0 || buy.length > 0,
          attribution: {
            provider: "TMDB / JustWatch",
            notice: "Streaming availability retrieved via fallback catalog",
            url: "https://www.themoviedb.org",
          },
        });
      }

      // 3. Return clean empty state if neither returned availability
      return NextResponse.json({
        source: "watchmode",
        ...watchmodeResult,
      });
    } catch (err) {
      console.warn("[API /watch-providers] Failed to fetch provider data:", err);
      return NextResponse.json({
        source: "watchmode",
        region,
        countryName: region === "IN" ? "India" : region,
        stream: [],
        rent: [],
        buy: [],
        free: [],
        hasAvailability: false,
        attribution: {
          provider: "Watchmode",
          notice: "Streaming availability powered by Watchmode",
          url: "https://watchmode.com",
        },
      });
    }
  }

  // TVmaze Supplementary TV Schedule & Metadata
  if (endpoint.startsWith("tv-schedule/")) {
    const id = endpoint.replace("tv-schedule/", "");
    const imdbId = searchParams.get("imdbId") || undefined;
    const tvdbId = searchParams.get("tvdbId") ? parseInt(searchParams.get("tvdbId")!, 10) : undefined;
    const title = searchParams.get("title") || undefined;
    const year = searchParams.get("year") ? parseInt(searchParams.get("year")!, 10) : undefined;

    const tmdbId = /^\d+$/.test(id) ? parseInt(id, 10) : undefined;
    const { showInfo } = await ExternalProviders.getTVSupplementary({
      tmdbId,
      imdbId,
      tvdbId,
      title,
      year,
    });

    if (showInfo) {
      return NextResponse.json({
        source: "tvmaze",
        showInfo,
      });
    }

    return NextResponse.json(
      { source: "tvmaze", message: "Supplementary TVmaze record not found for this show" },
      { status: 404 }
    );
  }

  // TVmaze Supplementary Season Episodes
  if (endpoint.startsWith("tv-episodes/")) {
    const id = endpoint.replace("tv-episodes/", "");
    const imdbId = searchParams.get("imdbId") || undefined;
    const tvdbId = searchParams.get("tvdbId") ? parseInt(searchParams.get("tvdbId")!, 10) : undefined;
    const title = searchParams.get("title") || undefined;
    const seasonNumber = parseInt(searchParams.get("season") || "1", 10);

    const episodes = await TVmazeService.getSeasonEpisodes({
      imdbId,
      tvdbId,
      title,
      seasonNumber,
    });

    return NextResponse.json({
      source: "tvmaze",
      episodes,
    });
  }

  // Generic TMDB proxy fallback
  const queryObj: Record<string, string> = {};
  searchParams.forEach((val, key) => {
    queryObj[key] = val;
  });

  const tmdbData = await fetchFromTMDB(`/${endpoint}`, queryObj);

  if (tmdbData) {
    return NextResponse.json({
      source: "tmdb_live",
      data: tmdbData,
    });
  }

  return NextResponse.json(
    {
      source: "error",
      message: "Resource not found or TMDB request failed",
    },
    { status: 404 }
  );
}
