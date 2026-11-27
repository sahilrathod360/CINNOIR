import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { dispatchSocialNotification } from "@/lib/notifications";

const CreateCommentSchema = z.object({
  targetType: z.enum(["review", "list"]),
  targetId: z.string().uuid("Invalid targetId format"),
  content: z.string().min(1, "Comment cannot be empty").max(2000),
  parentId: z.string().uuid().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const targetType = searchParams.get("targetType");
    const targetId = searchParams.get("targetId");

    if (!targetType || !targetId) {
      return NextResponse.json(
        { error: "targetType and targetId are required" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    const { data, error } = await supabase
      .from("comments")
      .select(
        `
        id,
        user_id,
        target_type,
        target_id,
        parent_id,
        content,
        is_deleted,
        created_at,
        profiles:user_id (
          username,
          display_name,
          avatar_url
        )
      `
      )
      .eq("target_type", targetType)
      .eq("target_id", targetId)
      .eq("is_quarantined", false)
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Mask deleted comments content
    const sanitizedComments = (data || []).map((c) => ({
      ...c,
      content: c.is_deleted ? "[Comment deleted by curator]" : c.content,
    }));

    return NextResponse.json({ comments: sanitizedComments });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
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
    const parsed = CreateCommentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { targetType, targetId, content, parentId } = parsed.data;

    // Ensure profile row exists to satisfy foreign key constraint on comments.user_id
    const actorProfile = await ensureUserProfile(supabase, user);

    const { data: newComment, error } = await supabase
      .from("comments")
      .insert({
        user_id: user.id,
        target_type: targetType,
        target_id: targetId,
        content,
        parent_id: parentId || null,
      })
      .select(
        `
        id,
        user_id,
        target_type,
        target_id,
        parent_id,
        content,
        created_at,
        profiles:user_id (
          username,
          display_name,
          avatar_url
        )
      `
      )
      .single();

    if (newComment) {
      const actorName = actorProfile?.username || user.user_metadata?.username || "A cinephile";
      if (parentId) {
        const { data: parentRow } = await supabase
          .from("comments")
          .select("user_id")
          .eq("id", parentId)
          .maybeSingle();
        if (parentRow?.user_id && parentRow.user_id !== user.id) {
          await dispatchSocialNotification(supabase, {
            recipientId: parentRow.user_id,
            type: "reply",
            title: "New Reply",
            message: `@${actorName} replied to your comment.`,
            data: { commentId: newComment.id, parentId, targetType, targetId, actorUsername: actorName },
          });
        }
      } else if (targetType === "review") {
        const { data: reviewRow } = await supabase
          .from("reviews")
          .select("user_id, media_id")
          .eq("id", targetId)
          .maybeSingle();
        if (reviewRow?.user_id && reviewRow.user_id !== user.id) {
          await dispatchSocialNotification(supabase, {
            recipientId: reviewRow.user_id,
            type: "comment",
            title: "New Comment on Review",
            message: `@${actorName} commented on your review.`,
            data: { commentId: newComment.id, reviewId: targetId, mediaId: reviewRow.media_id, actorUsername: actorName },
          });
        }
      }
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Notify author of target item if different user
    if (targetType === "review") {
      const { data: targetReview } = await supabase
        .from("reviews")
        .select("user_id")
        .eq("id", targetId)
        .maybeSingle();

      if (targetReview && targetReview.user_id !== user.id) {
        await supabase.from("notifications").insert({
          user_id: targetReview.user_id,
          actor_id: user.id,
          type: parentId ? "reply" : "comment",
          title: parentId ? "New Reply" : "New Comment on Your Review",
          message: content.length > 80 ? `${content.substring(0, 80)}...` : content,
          data: { reviewId: targetId, commentId: newComment.id },
        });
      }
    }

    return NextResponse.json({ success: true, comment: newComment });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
