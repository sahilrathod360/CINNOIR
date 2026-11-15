import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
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
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if like exists
    const { data: existingLike } = await supabase
      .from("review_likes")
      .select("user_id")
      .eq("review_id", reviewId)
      .eq("user_id", user.id)
      .maybeSingle();

    let liked = false;
    if (existingLike) {
      // Delete like
      const { error: deleteError } = await supabase
        .from("review_likes")
        .delete()
        .eq("review_id", reviewId)
        .eq("user_id", user.id);

      if (deleteError) {
        return NextResponse.json({ error: deleteError.message }, { status: 500 });
      }
      liked = false;
    } else {
      // Ensure user profile row exists to satisfy foreign key constraint on review_likes.user_id
      await ensureUserProfile(supabase, user);

      // Insert like
      const { error: insertError } = await supabase
        .from("review_likes")
        .insert({
          review_id: reviewId,
          user_id: user.id,
        });

      if (insertError) {
        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }
      liked = true;
    }

    // Fetch updated count
    const { data: reviewData } = await supabase
      .from("reviews")
      .select("likes_count")
      .eq("id", reviewId)
      .single();

    return NextResponse.json({
      success: true,
      liked,
      likesCount: reviewData?.likes_count ?? 0,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
