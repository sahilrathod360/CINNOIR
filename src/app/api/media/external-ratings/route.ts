import { NextRequest, NextResponse } from "next/server";
import { ExternalProviders } from "@/services/externalProviders";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") === "tv" ? "tv" : "movie";
  const tmdbIdRaw = searchParams.get("tmdbId");
  const tmdbId = tmdbIdRaw ? parseInt(tmdbIdRaw, 10) : null;
  const imdbId = searchParams.get("imdbId") || null;
  const title = searchParams.get("title") || null;
  const yearRaw = searchParams.get("year");
  const year = yearRaw ? parseInt(yearRaw, 10) : null;

  if (!imdbId && !tmdbId && !title) {
    return NextResponse.json(
      { error: "Provide imdbId, tmdbId, or title" },
      { status: 400 }
    );
  }

  const ratings = await ExternalProviders.getExternalRatings({
    type,
    tmdbId: Number.isFinite(tmdbId) ? tmdbId : null,
    imdbId,
    title,
    year: Number.isFinite(year) ? year : null,
  });

  return NextResponse.json(ratings, {
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
