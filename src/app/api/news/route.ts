import { NextRequest, NextResponse } from "next/server";
import { getCinemaNews, type NewsCategory } from "@/lib/news";

export const dynamic = "force-dynamic";

const VALID_CATEGORIES = new Set<NewsCategory>([
  "All News",
  "Trending",
  "Movies",
  "Television",
  "Casting",
  "Trailers",
  "Box Office",
  "Streaming",
  "Industry",
  "Awards",
]);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawCat = (searchParams.get("category") || "All News") as NewsCategory;
    const category: NewsCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : "All News";
    const query = searchParams.get("q") || "";
    const limit = Number(searchParams.get("limit") || "24");
    const offset = Number(searchParams.get("offset") || "0");

    const data = await getCinemaNews({
      category,
      query,
      limit: Number.isFinite(limit) ? limit : 24,
      offset: Number.isFinite(offset) ? offset : 0,
    });

    return NextResponse.json(data, {
      status: data.allSourcesFailed ? 503 : 200,
      headers: {
        "Cache-Control": data.allSourcesFailed
          ? "no-store"
          : "public, s-maxage=600, stale-while-revalidate=1200",
      },
    });
  } catch (err) {
    console.error("[API /news] Error:", err);
    return NextResponse.json(
      { error: "Unable to load cinema news feeds right now.", items: [], total: 0, hasMore: false, sourcesActive: [] },
      { status: 500 }
    );
  }
}
