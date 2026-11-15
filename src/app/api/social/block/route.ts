import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";

const BlockSchema = z.object({
  targetUserId: z.string().uuid("Invalid targetUserId format"),
  action: z.enum(["toggle", "block", "unblock"]).default("toggle"),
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
    const parsed = BlockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { targetUserId, action } = parsed.data;

    if (targetUserId === user.id) {
      return NextResponse.json(
        { error: "Users cannot block themselves" },
        { status: 400 }
      );
    }

    const { data: existingBlock } = await supabase
      .from("user_blocks")
      .select("blocker_id")
      .eq("blocker_id", user.id)
      .eq("blocked_id", targetUserId)
      .maybeSingle();

    const isBlocked = !!existingBlock;
    const shouldBlock =
      action === "block" || (action === "toggle" && !isBlocked);

    if (shouldBlock) {
      // Ensure blocker profile row exists to satisfy foreign key constraint on user_blocks.blocker_id
      await ensureUserProfile(supabase, user);

      const { error: insertError } = await supabase
        .from("user_blocks")
        .upsert(
          { blocker_id: user.id, blocked_id: targetUserId },
          { onConflict: "blocker_id,blocked_id" }
        );

      if (insertError) {
        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }

      // Sever follow relationships in both directions
      await supabase
        .from("user_follows")
        .delete()
        .or(
          `and(follower_id.eq.${user.id},following_id.eq.${targetUserId}),and(follower_id.eq.${targetUserId},following_id.eq.${user.id})`
        );

      return NextResponse.json({ success: true, blocked: true });
    } else {
      const { error: deleteError } = await supabase
        .from("user_blocks")
        .delete()
        .eq("blocker_id", user.id)
        .eq("blocked_id", targetUserId);

      if (deleteError) {
        return NextResponse.json({ error: deleteError.message }, { status: 500 });
      }

      return NextResponse.json({ success: true, blocked: false });
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
