import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";

const ReactionSchema = z.object({
  targetType: z.enum(["review", "comment", "list"]),
  targetId: z.string().uuid("Invalid targetId format"),
  reactionType: z.enum(["like", "fire", "heart", "applause"]),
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
    const { data: userAuth } = await supabase.auth.getUser();
    const currentUserId = userAuth?.user?.id;

    const { data, error } = await supabase
      .from("reactions")
      .select("reaction_type, user_id")
      .eq("target_type", targetType)
      .eq("target_id", targetId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const counts: Record<string, number> = {
      like: 0,
      fire: 0,
      heart: 0,
      applause: 0,
    };
    const userReactions: string[] = [];

    (data || []).forEach((r) => {
      counts[r.reaction_type] = (counts[r.reaction_type] || 0) + 1;
      if (currentUserId && r.user_id === currentUserId) {
        userReactions.push(r.reaction_type);
      }
    });

    return NextResponse.json({ counts, userReactions });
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
    const parsed = ReactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { targetType, targetId, reactionType } = parsed.data;

    // Ensure profile row exists to satisfy foreign key constraint on reactions.user_id
    await ensureUserProfile(supabase, user);

    // Check if reaction already exists
    const { data: existing } = await supabase
      .from("reactions")
      .select("id")
      .eq("user_id", user.id)
      .eq("target_type", targetType)
      .eq("target_id", targetId)
      .eq("reaction_type", reactionType)
      .maybeSingle();

    let reacted = false;

    if (existing) {
      // Toggle off
      await supabase
        .from("reactions")
        .delete()
        .eq("id", existing.id);
      reacted = false;
    } else {
      // Toggle on
      await supabase.from("reactions").insert({
        user_id: user.id,
        target_type: targetType,
        target_id: targetId,
        reaction_type: reactionType,
      });
      reacted = true;
    }

    return NextResponse.json({ success: true, reacted });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
