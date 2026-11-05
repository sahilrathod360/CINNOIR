import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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

    // Check if following (if private profile)
    let isFollowing = false;
    if (currentUser && !isOwner) {
      const { data: followRecord } = await supabase
        .from("user_follows")
        .select("follower_id")
        .eq("follower_id", currentUser.id)
        .eq("following_id", profile.id)
        .maybeSingle();
      isFollowing = !!followRecord;
    }

    // If private profile and viewer is neither owner nor follower
    if (profile.is_private && !isOwner && !isFollowing) {
      return NextResponse.json({
        profile: {
          id: profile.id,
          username: profile.username,
          displayName: profile.display_name,
          avatarUrl: profile.avatar_url,
          isPrivate: true,
          isFollowing: false,
          isOwner: false,
        },
      });
    }

    // 3. Compute counts & stats in parallel
    const [
      ratingsRes,
      watchlistRes,
      reviewsRes,
      followersRes,
      followingRes,
      recentReviewsRes,
    ] = await Promise.all([
      supabase.from("user_ratings").select("rating", { count: "exact" }).eq("user_id", profile.id),
      supabase.from("watchlist_items").select("id", { count: "exact" }).eq("user_id", profile.id),
      supabase.from("reviews").select("id", { count: "exact" }).eq("user_id", profile.id).eq("is_moderated", false),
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
          ratingsCount: ratingsRes.count || 0,
          watchlistCount: watchlistRes.count || 0,
          reviewsCount: reviewsRes.count || 0,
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
