import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: reviewId } = await context.params;
  if (!reviewId) {
    return NextResponse.json({ error: "Review ID required" }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  const { data: existing } = await supabase
    .from("user_season_review_likes")
    .select("user_id")
    .eq("review_id", reviewId)
    .eq("user_id", user.id)
    .maybeSingle();

  let liked = false;
  if (existing) {
    const { error } = await supabase
      .from("user_season_review_likes")
      .delete()
      .eq("review_id", reviewId)
      .eq("user_id", user.id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    liked = false;
  } else {
    await ensureUserProfile(supabase, user);
    const { error } = await supabase
      .from("user_season_review_likes")
      .insert({ review_id: reviewId, user_id: user.id });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    liked = true;
  }

  const { data: rev } = await supabase
    .from("user_season_reviews")
    .select("likes_count")
    .eq("id", reviewId)
    .single();

  return NextResponse.json({
    liked,
    likesCount: rev?.likes_count ?? (liked ? 1 : 0),
  });
}
