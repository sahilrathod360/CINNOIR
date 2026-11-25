import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type CanonicalProfileItem = {
  media_type: "movie" | "tv";
  is_watched: boolean;
  rating: number | string | null;
  review_text: string | null;
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await context.params;
    if (!username) {
      return NextResponse.json({ error: "Username required" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();

    // 1. Fetch profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, username, display_name, bio, avatar_url, favorite_movie_ids, favorite_tv_ids, is_private, created_at")
      .ilike("username", username)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    // 2. Check blocks
    if (currentUser) {
      const { data: blockRecord } = await supabase
        .from("user_blocks")
        .select("blocker_id")
        .or(
          `and(blocker_id.eq.${currentUser.id},blocked_id.eq.${profile.id}),and(blocker_id.eq.${profile.id},blocked_id.eq.${currentUser.id})`
        )
        .maybeSingle();

      if (blockRecord) {
        return NextResponse.json({ error: "Profile unavailable" }, { status: 403 });
      }
    }

    const isOwner = currentUser?.id === profile.id;

    // Check if following or mutual friend (for private/friends-only profiles)
    let isFollowing = false;
    let isFriend = false;
    if (currentUser && !isOwner) {
      const [u1, u2] = currentUser.id < profile.id ? [currentUser.id, profile.id] : [profile.id, currentUser.id];
      const [followRes, friendRes] = await Promise.all([
        supabase
          .from("user_follows")
          .select("follower_id")
          .eq("follower_id", currentUser.id)
          .eq("following_id", profile.id)
          .maybeSingle(),
        supabase
          .from("friendships")
          .select("id")
          .eq("user_id_1", u1)
          .eq("user_id_2", u2)
          .maybeSingle(),
      ]);
      isFollowing = !!followRes.data;
      isFriend = !friendRes.error && !!friendRes.data;
    }

    // If private profile and viewer is neither owner nor friend
    if (profile.is_private && !isOwner && !isFriend) {
      return NextResponse.json({
        profile: {
          id: profile.id,
          username: profile.username,
          displayName: profile.display_name,
          avatarUrl: profile.avatar_url,
          isPrivate: true,
          isFollowing,
          isFriend: false,
          isOwner: false,
        },
      });
    }

    // 3. Compute counts & stats in parallel
    const [
      ratingsRes,
      watchlistRes,
      reviewsRes,
      libraryRes,
      trackedShowsRes,
      trackedEpisodesRes,
      followersRes,
      followingRes,
      recentReviewsRes,
    ] = await Promise.all([
      supabase.from("user_ratings").select("rating", { count: "exact" }).eq("user_id", profile.id),
      supabase.from("watchlist_items").select("id", { count: "exact" }).eq("user_id", profile.id),
      supabase.from("reviews").select("id", { count: "exact" }).eq("user_id", profile.id).eq("is_moderated", false),
      supabase
        .from("user_library_items")
        .select("media_type,is_watched,rating,review_text")
        .eq("user_id", profile.id),
      supabase.from("tracked_shows").select("media_id", { count: "exact" }).eq("user_id", profile.id),
      supabase.from("tracked_episodes").select("id", { count: "exact" }).eq("user_id", profile.id),
      supabase.from("user_follows").select("follower_id", { count: "exact" }).eq("following_id", profile.id),
      supabase.from("user_follows").select("following_id", { count: "exact" }).eq("follower_id", profile.id),
      supabase
        .from("reviews")
        .select("id, media_id, rating, review_text, contains_spoilers, tags, likes_count, created_at")
        .eq("user_id", profile.id)
        .eq("is_moderated", false)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    const canonicalItems = (libraryRes.data || []) as CanonicalProfileItem[];
    const validRatings = canonicalItems.filter(
      (item) => Number.isFinite(Number(item.rating)) && Number(item.rating) >= 0.5 && Number(item.rating) <= 5
    );
    const watchedMovies = canonicalItems.filter((item) => item.is_watched && item.media_type === "movie");
    const watchedSeries = canonicalItems.filter((item) => item.is_watched && item.media_type === "tv");

    return NextResponse.json({
      profile: {
        id: profile.id,
        username: profile.username,
        displayName: profile.display_name,
        bio: profile.bio,
        avatarUrl: profile.avatar_url,
        favoriteMovieIds: profile.favorite_movie_ids || [],
        favoriteTVIds: profile.favorite_tv_ids || [],
        isPrivate: profile.is_private,
        createdAt: profile.created_at,
        isFollowing,
        isOwner,
        stats: {
          ratingsCount: validRatings.length || ratingsRes.count || 0,
          watchlistCount: watchlistRes.count || 0,
          reviewsCount:
            canonicalItems.filter((item) => typeof item.review_text === "string" && item.review_text.trim()).length ||
            reviewsRes.count ||
            0,
          watchedFilmsCount: watchedMovies.length,
          watchedSeriesCount: watchedSeries.length,
          episodesTracked: trackedEpisodesRes.count || 0,
          meanRating:
            validRatings.length > 0
              ? Number(
                  (
                    validRatings.reduce((sum, item) => sum + Number(item.rating), 0) /
                    validRatings.length
                  ).toFixed(2)
                )
              : 0,
          trackedSeriesCount: trackedShowsRes.count || 0,
          followersCount: followersRes.count || 0,
          followingCount: followingRes.count || 0,
        },
        recentReviews: recentReviewsRes.data || [],
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
