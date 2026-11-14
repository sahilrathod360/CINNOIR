import { NextRequest, NextResponse } from "next/server";
import { FindMyTypeEngine } from "@/services/findMyTypeEngine";
import { FindMyTypeFilters } from "@/services/mediaFilters";
import { UserViewingHistory } from "@/services/watchedExclusion";
import { UserTasteIntelligence } from "@/services/findMyTypeEngine";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const filters: FindMyTypeFilters = {
      mediaType: body.mediaType === "tv" ? "tv" : "movie",
      language: body.language || undefined,
      country: body.country || undefined,
      genreId: body.genreId ? Number(body.genreId) : undefined,
      genreIds: Array.isArray(body.genreIds) ? body.genreIds.map(Number) : undefined,
      yearMin: body.yearMin ? Number(body.yearMin) : undefined,
      yearMax: body.yearMax ? Number(body.yearMax) : undefined,
      minRating: body.minRating ? Number(body.minRating) : undefined,
      hiddenGemsOnly: Boolean(body.hiddenGemsOnly),
      runtimeCategory: body.runtimeCategory || "any",
      naturalQuery: body.naturalQuery || undefined,
      rewatchMode: Boolean(body.rewatchMode),
      page: body.page ? Math.max(1, Number(body.page)) : 1,
      sortBy: body.sortBy || undefined,
    };

    const viewingHistory: UserViewingHistory = body.viewingHistory || {};
    const tasteIntelligence: UserTasteIntelligence | undefined = body.tasteIntelligence || undefined;

    const response = await FindMyTypeEngine.execute(filters, viewingHistory, tasteIntelligence);

    return NextResponse.json(response);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to execute Find My Type recommendation engine";
    console.error("Find My Type Engine Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
