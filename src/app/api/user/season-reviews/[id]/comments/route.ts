import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { z } from "zod";

const CreateSchema = z.object({
  content: z.string().trim().min(1, "Comment cannot be empty").max(2000),
});

const EditSchema = z.object({
  commentId: z.string().uuid(),
  content: z.string().trim().min(1, "Comment cannot be empty").max(2000),
});

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: reviewId } = await context.params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("user_season_review_comments")
    .select(
      `
      id,
      review_id,
      user_id,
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
    .eq("review_id", reviewId)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ comments: [] });
  }

  return NextResponse.json({
    comments: (data || []).map((c) => ({
      ...c,
      content: c.is_deleted ? "[Comment deleted by curator]" : c.content,
    })),
  });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id: reviewId } = await context.params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = CreateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid comment" },
      { status: 400 }
    );
  }

  await ensureUserProfile(supabase, user);

  const { data, error } = await supabase
    .from("user_season_review_comments")
    .insert({
      review_id: reviewId,
      user_id: user.id,
      content: parsed.data.content,
    })
    .select(
      `
      id,
      review_id,
      user_id,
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
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, comment: data });
}

export async function PATCH(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = EditSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid comment edit" },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("user_season_review_comments")
    .update({ content: parsed.data.content, updated_at: new Date().toISOString() })
    .eq("id", parsed.data.commentId)
    .eq("user_id", user.id)
    .eq("is_deleted", false)
    .select("id, content")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Comment not found or unauthorized" }, { status: 404 });
  }

  return NextResponse.json({ success: true, comment: data });
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const commentId = req.nextUrl.searchParams.get("commentId");
  if (!commentId) return NextResponse.json({ error: "commentId required" }, { status: 400 });

  const { error } = await supabase
    .from("user_season_review_comments")
    .update({ is_deleted: true, content: "[Deleted]" })
    .eq("id", commentId)
    .eq("user_id", user.id);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}
