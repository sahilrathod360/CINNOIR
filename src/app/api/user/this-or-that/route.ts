import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MediaDataService } from "@/services/tmdb";
import { CentralTasteEngine, UserLibraryItem, PairwiseChoice } from "@/services/centralTasteEngine";
import { ThisOrThatMatchup, ThisOrThatItem } from "@/types";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";

function toTmdbImageUrl(path?: string | null, size: "w500" | "w780" = "w500"): string {
  const p = (path || "").trim();
  if (!p) return "";
  if (p.startsWith("http://") || p.startsWith("https://")) return p;
  if (p.startsWith("/")) return `https://image.tmdb.org/t/p/${size}${p}`;
  return "";
}

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { searchParams } = new URL(req.url);
    if (searchParams.get("history") === "1" && user) {
      const { data: historyRows } = await supabase
        .from("this_or_that_choices")
        .select("id, item_a_id, item_b_id, chosen_item_id, media_type, category, chosen_at")
        .eq("user_id", user.id)
        .order("chosen_at", { ascending: false })
        .limit(50);
      return NextResponse.json({ choices: historyRows || [] });
    }

    const type = (searchParams.get("type") as "all" | "movie" | "tv") || "all";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));

    // 1. If user is logged in, attempt to construct matchups from their watched library
    if (user) {
      const { data: watchedItems } = await supabase
        .from("user_library_items")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_watched", true);

      const items = ((watchedItems || []) as Array<{
        id: string;
        media_id: string;
        tmdb_id?: number | null;
        media_type: "movie" | "tv";
        title: string;
        release_year?: number | null;
        poster_path?: string | null;
        backdrop_path?: string | null;
        rating?: number | null;
        genres?: string[] | null;
        overview?: string | null;
      }>).filter((i) => Boolean(toTmdbImageUrl(i.poster_path)));
      const filtered = type === "all" ? items : items.filter((i) => i.media_type === type);

      if (filtered.length >= 4) {
        // Keep movie vs movie and tv vs tv strictly separate
        const moviePool = filtered.filter((i) => i.media_type !== "tv").sort(() => 0.5 - Math.random());
        const tvPool = filtered.filter((i) => i.media_type === "tv").sort(() => 0.5 - Math.random());

        const pairs: Array<[typeof items[number], typeof items[number]]> = [];
        for (let i = 0; i < moviePool.length - 1; i += 2) {
          pairs.push([moviePool[i], moviePool[i + 1]]);
        }
        for (let i = 0; i < tvPool.length - 1; i += 2) {
          pairs.push([tvPool[i], tvPool[i + 1]]);
        }

        const matchups: ThisOrThatMatchup[] = [];

        for (const [a, b] of pairs) {
          const itemType = a.media_type === "tv" ? "tv" : "movie";
          const posterA = toTmdbImageUrl(a.poster_path, "w500");
          const backdropA = toTmdbImageUrl(a.backdrop_path, "w780") || posterA;
          const posterB = toTmdbImageUrl(b.poster_path, "w500");
          const backdropB = toTmdbImageUrl(b.backdrop_path, "w780") || posterB;
          if (!posterA || !posterB) continue;

          // Form ThisOrThatItem contenders
          const itemA: ThisOrThatItem = {
            id: a.tmdb_id ? `tmdb-${itemType}-${a.tmdb_id}` : a.media_id,
            type: itemType,
            title: a.title,
            year: a.release_year || 2020,
            posterUrl: posterA,
            backdropUrl: backdropA,
            communityRating: a.rating ? a.rating * 2 : 0,
            genres: a.genres?.length ? a.genres : ["Drama", "Thriller"],
            synopsis: a.overview || "From your personal watched cinema library.",
            highlights: a.genres?.slice(0, 2) || ["Curator Selection"],
          };

          const itemB: ThisOrThatItem = {
            id: b.tmdb_id ? `tmdb-${itemType}-${b.tmdb_id}` : b.media_id,
            type: itemType,
            title: b.title,
            year: b.release_year || 2020,
            posterUrl: posterB,
            backdropUrl: backdropB,
            communityRating: b.rating ? b.rating * 2 : 0,
            genres: b.genres?.length ? b.genres : ["Drama", "Thriller"],
            synopsis: b.overview || "From your personal watched cinema library.",
            highlights: b.genres?.slice(0, 2) || ["Curator Selection"],
          };

          matchups.push({
            id: `personal-match-${a.id}-${b.id}`,
            category: a.genres?.[0] || "Personal Library Choice",
            itemA,
            itemB,
          });

          if (matchups.length >= 10) break;
        }

        if (matchups.length > 0) {
          return NextResponse.json({
            source: "personal_watched_library",
            matchups,
            totalItemsAvailable: filtered.length,
          });
        }
      }
    }

    // 2. Fallback to TMDB high-calibre contenders
    const matchups = await MediaDataService.getThisOrThatMatchups(type, page);
    return NextResponse.json({
      source: "tmdb_live",
      matchups,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("GET /api/user/this-or-that Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { itemAId, itemBId, chosenItemId, mediaType = "movie", category = "general" } = body;

    if (!itemAId || !itemBId || !chosenItemId) {
      return NextResponse.json({ error: "itemAId, itemBId, and chosenItemId are required" }, { status: 400 });
    }
    if (chosenItemId !== itemAId && chosenItemId !== itemBId) {
      return NextResponse.json({ error: "chosenItemId must match either itemAId or itemBId" }, { status: 400 });
    }

    // Ensure profile row exists to satisfy foreign key constraint on this_or_that_choices & user_taste_profiles
    await ensureUserProfile(supabase, user);

    // 1. Record pairwise choice to public.this_or_that_choices
    const { error: choiceErr } = await supabase.from("this_or_that_choices").insert({
      user_id: user.id,
      item_a_id: itemAId,
      item_b_id: itemBId,
      chosen_item_id: chosenItemId,
      media_type: mediaType,
      category,
      chosen_at: new Date().toISOString(),
    });

    if (choiceErr) {
      console.warn("this_or_that_choices insert notice:", choiceErr.message);
    }

    // 2. Fetch user's library and all choices to update Central Taste Profile
    const [libRes, choicesRes] = await Promise.all([
      supabase.from("user_library_items").select("*").eq("user_id", user.id),
      supabase.from("this_or_that_choices").select("*").eq("user_id", user.id),
    ]);

    if (libRes.data && libRes.data.length > 0) {
      const items: UserLibraryItem[] = libRes.data.map((r: any) => ({
        id: r.id,
        userId: r.user_id,
        mediaId: r.media_id,
        tmdbId: r.tmdb_id,
        mediaType: r.media_type,
        title: r.title,
        releaseYear: r.release_year,
        posterPath: r.poster_path,
        genres: r.genres || [],
        isWatched: r.is_watched,
        isLiked: r.is_liked,
        isFavorite: r.is_favorite,
        inWatchlist: r.in_watchlist,
        rating: r.rating ? parseFloat(r.rating) : undefined,
        watchedDate: r.watched_date,
        rewatch: r.rewatch,
        reviewText: r.review_text,
        letterboxdUri: r.letterboxd_uri,
        importSource: r.import_source,
      }));

      const choices: PairwiseChoice[] = (choicesRes.data || []).map((c: any) => ({
        id: c.id,
        userId: c.user_id,
        itemAId: c.item_a_id,
        itemBId: c.item_b_id,
        chosenItemId: c.chosen_item_id,
        mediaType: c.media_type,
        category: c.category,
        chosenAt: c.chosen_at,
      }));

      const tasteOutput = CentralTasteEngine.compute(items, choices);

      // Persist updated taste profile
      await supabase.from("user_taste_profiles").upsert(
        {
          user_id: user.id,
          archetype: tasteOutput.archetype.title,
          archetype_description: tasteOutput.archetype.description,
          traits: tasteOutput.dominantTraits,
          top_genres: tasteOutput.tasteProfile.topGenres,
          favorite_themes: tasteOutput.topThemes,
          disliked_themes: tasteOutput.tasteProfile.leastPreferredGenres,
          pacing_preference: tasteOutput.tasteProfile.pacingPreference,
          confidence_score: tasteOutput.tasteProfile.confidenceScore / 100,
          evidence_count: items.length + choices.length * 2,
          last_calculated_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
    }

    return NextResponse.json({ success: true, message: "Choice recorded and taste intelligence calibrated." });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    console.error("POST /api/user/this-or-that Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Delete ONLY pairwise preference comparisons; never touch ratings, watchlist, or library
    const { error } = await supabase
      .from("this_or_that_choices")
      .delete()
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: "This-or-That comparison history cleared." });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
