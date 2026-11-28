import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadUserTasteContext } from "@/lib/supabase/userTasteContext";
import {
  ComparableMediaRecord,
  computeFriendCompatibility,
} from "@/lib/supabase/compatibilityEngine";
import { fetchFromTMDB, buildMediaSlug } from "@/services/tmdb";

const GENRE_NAME_TO_ID: Record<string, number> = {
  Action: 28,
  Crime: 80,
  Drama: 18,
  Mystery: 9648,
  "Science Fiction": 878,
  Thriller: 53,
  Horror: 27,
  Romance: 10749,
};

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const friendId = searchParams.get("friendId");
    if (!friendId) {
      return NextResponse.json({ error: "friendId is required" }, { status: 400 });
    }
    if (friendId === user.id) {
      return NextResponse.json({ error: "Cannot compare with yourself" }, { status: 400 });
    }

    // 1. Verify consenting friendship & check blocks
    const [{ data: friendship }, { data: blockRow }, { data: friendProfile }, { data: friendSettings }] =
      await Promise.all([
        supabase
          .from("friendships")
          .select("id")
          .or(
            `and(user_a.eq.${user.id},user_b.eq.${friendId}),and(user_a.eq.${friendId},user_b.eq.${user.id})`
          )
          .maybeSingle(),
        supabase
          .from("user_blocks")
          .select("id")
          .or(
            `and(blocker_id.eq.${user.id},blocked_id.eq.${friendId}),and(blocker_id.eq.${friendId},blocked_id.eq.${user.id})`
          )
          .maybeSingle(),
        supabase
          .from("profiles")
          .select("id, username, display_name, avatar_url, is_private")
          .eq("id", friendId)
          .maybeSingle(),
        supabase
          .from("user_settings")
          .select("preferences")
          .eq("user_id", friendId)
          .maybeSingle(),
      ]);

    if (blockRow) {
      return NextResponse.json({ error: "Comparison unavailable." }, { status: 403 });
    }
    if (!friendship) {
      return NextResponse.json(
        { error: "Taste compatibility is only available between accepted friends." },
        { status: 403 }
      );
    }

    const privacySetting = friendSettings?.preferences?.profileVisibility;
    if (friendProfile?.is_private || privacySetting === "private") {
      return NextResponse.json(
        {
          error: "This friend's taste profile is set to private.",
          privateProfile: true,
        },
        { status: 403 }
      );
    }

    // 2. Load permitted comparison data for both users (respecting RLS; never exposes private review text)
    const [myCtx, friendCtx] = await Promise.all([
      loadUserTasteContext(supabase, user.id, { enrichMetadataLimit: 8 }),
      loadUserTasteContext(supabase, friendId, { enrichMetadataLimit: 8 }),
    ]);

    const toRecords = (
      items: typeof myCtx.libraryItems
    ): ComparableMediaRecord[] =>
      items
        .filter((i) => i.isWatched || (typeof i.rating === "number" && i.rating > 0))
        .map((i) => ({
          mediaId: i.mediaId,
          tmdbId: i.tmdbId,
          title: i.title,
          posterPath: i.posterPath,
          mediaType: i.mediaType,
          rating: i.rating,
          isFavorite: i.isFavorite,
          genres: i.genres || [],
          directors: i.directors || [],
          actors: i.actors || [],
        }));

    const compatibility = computeFriendCompatibility(
      toRecords(myCtx.libraryItems),
      toRecords(friendCtx.libraryItems)
    );

    // 3. Unwatched recommendations both friends may enjoy
    const sharedGenreId =
      compatibility.sharedGenres.map((g) => GENRE_NAME_TO_ID[g]).find(Boolean) || 53;
    const tmdbRes = await fetchFromTMDB<{
      results: Array<{
        id: number;
        title: string;
        poster_path?: string | null;
        release_date?: string;
        vote_average?: number;
      }>;
    }>("/discover/movie", {
      with_genres: sharedGenreId,
      "vote_average.gte": 7.4,
      "vote_count.gte": 300,
      sort_by: "vote_average.desc",
      page: 1,
    });

    const unwatchedForBoth = (tmdbRes?.results || [])
      .filter((m) => {
        if (!m.poster_path) return false;
        const candidate = { id: String(m.id), tmdbId: m.id, title: m.title, type: "movie" as const };
        return !myCtx.exclusionEngine.isWatched(candidate) && !friendCtx.exclusionEngine.isWatched(candidate);
      })
      .slice(0, 6)
      .map((m) => ({
        id: String(m.id),
        tmdbId: m.id,
        slug: buildMediaSlug(m.id, m.title),
        title: m.title,
        releaseYear: m.release_date ? Number(m.release_date.slice(0, 4)) : 0,
        posterUrl: `https://image.tmdb.org/t/p/w500${m.poster_path}`,
        communityRating: Number(((m.vote_average || 0) / 2).toFixed(1)),
      }));

    return NextResponse.json({
      friend: {
        id: friendProfile?.id || friendId,
        username: friendProfile?.username || "friend",
        displayName: friendProfile?.display_name || friendProfile?.username || "Friend",
      },
      compatibility,
      unwatchedForBoth,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
