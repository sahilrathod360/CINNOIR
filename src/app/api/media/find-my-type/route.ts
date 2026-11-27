import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { FindMyTypeEngine, UserTasteIntelligence } from "@/services/findMyTypeEngine";
import { FindMyTypeFilters } from "@/services/mediaFilters";
import { UserViewingHistory } from "@/services/watchedExclusion";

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
    let tasteIntelligence: UserTasteIntelligence | undefined = body.tasteIntelligence || undefined;

    // Enrich with authenticated user's persisted This-or-That & Taste Profile signals
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (user) {
        const [tasteRes, choicesRes] = await Promise.all([
          supabase
            .from("user_taste_profiles")
            .select("top_genres, favorite_themes, disliked_themes")
            .eq("user_id", user.id)
            .maybeSingle(),
          supabase
            .from("this_or_that_choices")
            .select("category, media_type")
            .eq("user_id", user.id)
            .order("chosen_at", { ascending: false })
            .limit(30),
        ]);

        const choiceCategories = Array.from(
          new Set((choicesRes.data || []).map((c) => c.category).filter(Boolean))
        );
        const dbGenres = Array.isArray(tasteRes.data?.top_genres)
          ? (tasteRes.data!.top_genres as { name?: string }[])
              .map((g) => (typeof g === "string" ? g : g?.name))
              .filter(Boolean) as string[]
          : [];

        if (dbGenres.length > 0 || choiceCategories.length > 0) {
          tasteIntelligence = {
            primaryGenres: Array.from(
              new Set([...(tasteIntelligence?.primaryGenres || []), ...dbGenres, ...choiceCategories])
            ).slice(0, 6),
            secondaryGenres: tasteIntelligence?.secondaryGenres || [],
            avoidedGenres: tasteIntelligence?.avoidedGenres || [],
            favoriteThemes: Array.from(
              new Set([
                ...(tasteIntelligence?.favoriteThemes || []),
                ...((tasteRes.data?.favorite_themes as string[]) || []),
              ])
            ).slice(0, 6),
            preferredStorytellingTraits: tasteIntelligence?.preferredStorytellingTraits || [],
            avoidedTropes: tasteIntelligence?.avoidedTropes || [],
            ...(tasteIntelligence || {}),
          };
        }
      }
    } catch {
      // Non-blocking enrichment
    }

    const response = await FindMyTypeEngine.execute(filters, viewingHistory, tasteIntelligence);

    return NextResponse.json(response);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to execute Find My Type recommendation engine";
    console.error("Find My Type Engine Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
