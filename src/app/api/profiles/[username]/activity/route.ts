import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await context.params;
    const supabase = await createClient();

    const { data: profile } = await supabase
      .from("profiles")
      .select("id, is_private")
      .ilike("username", username)
      .maybeSingle();

    if (!profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    const [ratingsRes, reviewsRes, watchlistRes, journalRes] = await Promise.all([
      supabase
        .from("user_ratings")
        .select("media_id, rating, rated_at")
        .eq("user_id", profile.id)
        .order("rated_at", { ascending: false })
        .limit(10),
      supabase
        .from("reviews")
        .select("id, media_id, rating, review_text, created_at")
        .eq("user_id", profile.id)
        .eq("is_moderated", false)
        .order("created_at", { ascending: false })
        .limit(10),
      supabase
        .from("watchlist_items")
        .select("media_id, status, added_at")
        .eq("user_id", profile.id)
        .order("added_at", { ascending: false })
        .limit(10),
      supabase
        .from("cinema_journal_entries")
        .select("media_id, watched_on, rating, venue, created_at")
        .eq("user_id", profile.id)
        .order("created_at", { ascending: false })
        .limit(10),
    ]);

    const activityList = [
      ...(ratingsRes.data || []).map((r) => ({
        type: "rating" as const,
        mediaId: r.media_id,
        rating: r.rating,
        timestamp: r.rated_at,
      })),
      ...(reviewsRes.data || []).map((rv) => ({
        type: "review" as const,
        id: rv.id,
        mediaId: rv.media_id,
        rating: rv.rating,
        reviewText: rv.review_text,
        timestamp: rv.created_at,
      })),
      ...(watchlistRes.data || []).map((w) => ({
        type: "watchlist" as const,
        mediaId: w.media_id,
        status: w.status,
        timestamp: w.added_at,
      })),
      ...(journalRes.data || []).map((j) => ({
        type: "journal" as const,
        mediaId: j.media_id,
        watchedOn: j.watched_on,
        rating: j.rating,
        venue: j.venue,
        timestamp: j.created_at,
      })),
    ].sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );

    return NextResponse.json({ activity: activityList.slice(0, 20) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
