import { NextRequest, NextResponse } from "next/server";
import { MediaDataService, fetchFromTMDB } from "@/services/tmdb";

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
    const filterType = (searchParams.get("type") as "all" | "movie" | "tv" | "person") || "all";
    const results = await MediaDataService.search(query, filterType);
    return NextResponse.json({
      source: "tmdb_live",
      results,
    });
  }

  if (endpoint === "discover") {
    const type = (searchParams.get("type") as "movie" | "tv") || "movie";
    const genreId = searchParams.get("genreId") ? parseInt(searchParams.get("genreId")!, 10) : undefined;
    const sortBy = searchParams.get("sortBy") || "popularity.desc";
    const language = searchParams.get("language") || undefined;
    const originCountry = searchParams.get("originCountry") || undefined;
    const year = searchParams.get("year") ? parseInt(searchParams.get("year")!, 10) : undefined;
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
      sortBy,
      language,
      originCountry,
      year,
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

  if (endpoint === "upcoming-episodes") {
    const results = await MediaDataService.getUpcomingTVEpisodes();
    return NextResponse.json({
      source: "tmdb_live",
      results,
    });
  }

  if (endpoint.startsWith("tv-details/")) {
    const id = endpoint.replace("tv-details/", "");
    const details = await MediaDataService.getTVDetails(id);
    if (details?.show) {
      return NextResponse.json({ source: "tmdb_live", show: details.show, related: details.related });
    }
    return NextResponse.json({ source: "error", message: "TV show not found" }, { status: 404 });
  }

  if (endpoint.startsWith("movie-details/")) {
    const id = endpoint.replace("movie-details/", "");
    const details = await MediaDataService.getMovieDetails(id);
    if (details?.movie) {
      return NextResponse.json({ source: "tmdb_live", movie: details.movie, related: details.related });
    }
    return NextResponse.json({ source: "error", message: "Movie not found" }, { status: 404 });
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
