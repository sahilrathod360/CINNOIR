import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MediaDataService } from "@/services/tmdb";
import { CentralTasteEngine, UserLibraryItem, PairwiseChoice } from "@/services/centralTasteEngine";
import { ThisOrThatItem } from "@/types";
import { inferMediaTypeFromId, mediaMatchKey } from "@/lib/mediaIdentity";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { buildValidatedMatchups, normalizeCategory } from "@/lib/thisOrThatPairing";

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
    const category = normalizeCategory(searchParams.get("category"));
    const excludePairKeys = new Set<string>();

    // 1. If user is logged in, exclude previously voted pairs & construct category-validated matchups from watched library
    if (user) {
      const [{ data: watchedItems }, { data: prevChoices }] = await Promise.all([
        supabase
          .from("user_library_items")
          .select("*")
          .eq("user_id", user.id)
          .eq("is_watched", true),
        supabase
          .from("this_or_that_choices")
          .select("item_a_id, item_b_id")
          .eq("user_id", user.id)
          .limit(500),
      ]);

      for (const c of prevChoices || []) {
        if (c.item_a_id && c.item_b_id) {
          excludePairKeys.add([c.item_a_id, c.item_b_id].sort().join("::"));
        }
      }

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
      }>).filter((i) => Boolean(toTmdbImageUrl(i.poster_path)) && Array.isArray(i.genres) && i.genres.length > 0);
      const filtered = type === "all" ? items : items.filter((i) => i.media_type === type);

      const personalPool: ThisOrThatItem[] = filtered.map((a) => {
        const itemType = a.media_type === "tv" ? "tv" : "movie";
        const poster = toTmdbImageUrl(a.poster_path, "w500");
        const backdrop = toTmdbImageUrl(a.backdrop_path, "w780") || poster;
        return {
          id: a.tmdb_id ? `tmdb-${itemType}-${a.tmdb_id}` : a.media_id,
          type: itemType,
          title: a.title,
          year: a.release_year || 0,
          posterUrl: poster,
          backdropUrl: backdrop,
          // A personal score is not a community vote.
          communityRating: 0,
          genres: a.genres || [],
          synopsis: a.overview || "From your personal watched cinema library.",
          highlights: (a.genres || []).slice(0, 3),
        };
      });

      const personalMatchups = buildValidatedMatchups(personalPool, category, excludePairKeys, 10);
      if (personalMatchups.length > 0) {
        return NextResponse.json({
          source: "personal_watched_library",
          category,
          matchups: personalMatchups,
          totalItemsAvailable: filtered.length,
        });
      }
    }

    // 2. Fallback to TMDB high-calibre category-validated contenders
    const matchups = await MediaDataService.getThisOrThatMatchups(type, page, category);
    return NextResponse.json({
      source: "tmdb_live",
      category,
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

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid vote" }, { status: 400 });
    if (body.accountId !== undefined && body.accountId !== user.id) {
      return NextResponse.json({ error: "Session changed" }, { status: 409 });
    }
    const { itemAId, itemBId, chosenItemId, mediaType = "movie", category = "general", outcome = "choice" } = body;

    // Do not treat skipped, neither, or unwatched titles as negative taste signals
    if (outcome === "skip" || outcome === "unwatched_both" || outcome === "neither") {
      return NextResponse.json({ success: true, skipped: true, outcome });
    }

    if ((mediaType !== "movie" && mediaType !== "tv") ||
        typeof category !== "string" || category.length > 100 ||
        ![itemAId, itemBId].every(id => typeof id === "string" && id.trim() && id.length <= 256 &&
          inferMediaTypeFromId(id, mediaType) === mediaType) ||
        mediaMatchKey(itemAId, mediaType) === mediaMatchKey(itemBId, mediaType) ||
        !(outcome === "like_both" ? chosenItemId === "both" :
          outcome === "choice" && (chosenItemId === itemAId || chosenItemId === itemBId))) {
      return NextResponse.json({ error: "Invalid comparison or choice" }, { status: 400 });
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
      return NextResponse.json({ error: "Choice could not be saved." }, { status: 503 });
    }

    // 2. Fetch user's library and all choices to update Central Taste Profile
    const [libRes, choicesRes] = await Promise.all([
      supabase.from("user_library_items").select("*").eq("user_id", user.id),
      supabase.from("this_or_that_choices").select("*").eq("user_id", user.id),
    ]);

    if (libRes.data && libRes.data.length > 0) {
      const items: UserLibraryItem[] = libRes.data.map((r) => ({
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

      const choices: PairwiseChoice[] = (choicesRes.data || []).map((c) => ({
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

    return NextResponse.json({ success: true, message: "Choice recorded." });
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
