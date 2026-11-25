import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(req.url);
    const mediaId = searchParams.get("mediaId");

    if (!mediaId) {
      return NextResponse.json({ error: "mediaId is required" }, { status: 400 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({
        authenticated: false,
        myRating: null,
        friendsActivity: [],
      });
    }

    // Fetch current user's rating & friendships
    const [myRatingRes, friendshipsRes] = await Promise.all([
      supabase
        .from("user_ratings")
        .select("rating, rated_at")
        .eq("user_id", user.id)
        .eq("media_id", mediaId)
        .maybeSingle(),
      supabase
        .from("friendships")
        .select("user_id_1, user_id_2")
        .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`),
    ]);

    const myRating = myRatingRes.data ? Number(myRatingRes.data.rating) : null;

    if (friendshipsRes.error || !friendshipsRes.data || friendshipsRes.data.length === 0) {
      return NextResponse.json({
        authenticated: true,
        myRating,
        friendsActivity: [],
      });
    }

    const friendIds = friendshipsRes.data.map((f) =>
      f.user_id_1 === user.id ? f.user_id_2 : f.user_id_1
    );

    if (friendIds.length === 0) {
      return NextResponse.json({
        authenticated: true,
        myRating,
        friendsActivity: [],
      });
    }

    // Fetch friends' profiles, ratings, and reviews for this mediaId
    const [profilesRes, ratingsRes, reviewsRes] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url")
        .in("id", friendIds),
      supabase
        .from("user_ratings")
        .select("user_id, rating, rated_at")
        .in("user_id", friendIds)
        .eq("media_id", mediaId),
      supabase
        .from("reviews")
        .select("id, user_id, rating, review_title, review_text, contains_spoilers, created_at")
        .in("user_id", friendIds)
        .eq("media_id", mediaId)
        .eq("is_moderated", false),
    ]);

    const profileMap = new Map(
      (profilesRes.data || []).map((p) => [p.id, p])
    );
    const reviewMap = new Map(
      (reviewsRes.data || []).map((r) => [r.user_id, r])
    );
    const ratingMap = new Map(
      (ratingsRes.data || []).map((r) => [r.user_id, r])
    );

    const activeFriendIds = new Set<string>([
      ...(ratingsRes.data || []).map((r) => r.user_id),
      ...(reviewsRes.data || []).map((r) => r.user_id),
    ]);

    const friendsActivity = Array.from(activeFriendIds).map((fId) => {
      const prof = profileMap.get(fId);
      const rat = ratingMap.get(fId);
      const rev = reviewMap.get(fId);
      return {
        userId: fId,
        username: prof?.username || "cinephile",
        displayName: prof?.display_name || prof?.username || "Cinephile",
        avatarUrl: prof?.avatar_url || "",
        rating: rat ? Number(rat.rating) : rev ? Number(rev.rating) : null,
        ratedAt: rat?.rated_at || rev?.created_at || null,
        review: rev
          ? {
              id: rev.id,
              title: rev.review_title || "",
              text: rev.review_text,
              containsSpoilers: rev.contains_spoilers,
              createdAt: rev.created_at,
            }
          : null,
      };
    });

    return NextResponse.json({
      authenticated: true,
      myRating,
      friendsActivity,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load friend activity";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
