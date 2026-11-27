import { NextRequest, NextResponse } from "next/server";
import { getCinemaNews, type NewsCategory } from "@/lib/news";

export const dynamic = "force-dynamic";

const VALID_CATEGORIES = new Set<NewsCategory>([
  "All",
  "Movies",
  "TV",
  "Casting",
  "Trailers",
  "Box Office",
  "Industry",
]);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawCat = (searchParams.get("category") || "All") as NewsCategory;
    const category: NewsCategory = VALID_CATEGORIES.has(rawCat) ? rawCat : "All";
    const query = searchParams.get("q") || "";
    const limit = Number(searchParams.get("limit") || "40");

    const data = await getCinemaNews({
      category,
      query,
      limit: Number.isFinite(limit) ? limit : 40,
    });

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800",
      },
    });
  } catch (err) {
    console.error("[API /news] Error:", err);
    return NextResponse.json(
      { error: "Unable to load cinema news feeds right now.", items: [], total: 0, sourcesActive: [] },
      { status: 500 }
    );
  }
}
