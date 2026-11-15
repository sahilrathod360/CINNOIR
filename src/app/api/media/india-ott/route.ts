import { NextRequest, NextResponse } from "next/server";
import { fetchFromTMDB, normalizeTMDBMovie, normalizeTMDBTV, TMDBMovieDTO, TMDBTVShowDTO } from "@/services/tmdb";
import { MediaItem } from "@/types";

const INDIA_OTT_PROVIDERS: Record<string, string> = {
  all: "8|119|2336|122|350|237",
  netflix: "8",
  prime: "119",
  jiohotstar: "2336|122",
  apple: "350",
  sonyliv: "237",
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const provider = searchParams.get("provider") || "all";
    const mediaType = searchParams.get("type") === "tv" ? "tv" : "movie";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));

    const providerIds = INDIA_OTT_PROVIDERS[provider] || INDIA_OTT_PROVIDERS.all;
    const endpoint = mediaType === "tv" ? "/discover/tv" : "/discover/movie";

    const params: Record<string, string | number> = {
      watch_region: "IN",
      with_watch_providers: providerIds,
      sort_by: "popularity.desc",
      "vote_count.gte": 30,
      page,
    };

    const res = await fetchFromTMDB<{
      results: (TMDBMovieDTO & TMDBTVShowDTO)[];
      total_pages?: number;
      total_results?: number;
    }>(endpoint, params, 1800);

    const rawResults = res?.results || [];
    const items: MediaItem[] = [];

    for (const raw of rawResults) {
      const normalized = mediaType === "tv" ? normalizeTMDBTV(raw as TMDBTVShowDTO) : normalizeTMDBMovie(raw as TMDBMovieDTO);
      if (normalized.posterUrl && items.length < 18) {
        items.push(normalized);
      }
    }

    return NextResponse.json({
      success: true,
      region: "IN",
      provider,
      mediaType,
      items,
      page,
      totalPages: res?.total_pages || 1,
      totalResults: res?.total_results || items.length,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("GET /api/media/india-ott Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
