import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";

const FollowSchema = z.object({
  targetUserId: z.string().uuid("Invalid targetUserId format"),
  action: z.enum(["toggle", "follow", "unfollow"]).default("toggle"),
});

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
    const parsed = FollowSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { targetUserId, action } = parsed.data;

    if (targetUserId === user.id) {
      return NextResponse.json(
        { error: "Users cannot follow themselves" },
        { status: 400 }
      );
    }

    // Check if currently following
    const { data: existingFollow } = await supabase
      .from("user_follows")
      .select("follower_id")
      .eq("follower_id", user.id)
      .eq("following_id", targetUserId)
      .maybeSingle();

    const isFollowing = !!existingFollow;
    const shouldFollow =
      action === "follow" || (action === "toggle" && !isFollowing);

    if (shouldFollow) {
      // Ensure follower profile row exists to satisfy foreign key constraint on user_follows.follower_id
      await ensureUserProfile(supabase, user);

      const { error: insertError } = await supabase
        .from("user_follows")
        .upsert(
          { follower_id: user.id, following_id: targetUserId },
          { onConflict: "follower_id,following_id" }
        );

      if (insertError) {
        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }

      // Create notification for followed user
      await supabase.from("notifications").insert({
        user_id: targetUserId,
        type: "social",
        title: "New Follower",
        message: "A curator has started following your cinema journey.",
        data: { followerId: user.id },
      });

      return NextResponse.json({ success: true, following: true });
    } else {
      const { error: deleteError } = await supabase
        .from("user_follows")
        .delete()
        .eq("follower_id", user.id)
        .eq("following_id", targetUserId);

      if (deleteError) {
        return NextResponse.json({ error: deleteError.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, following: false });
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
