import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";

const ReportSchema = z.object({
  targetType: z.enum(["review", "comment", "list", "profile"]),
  targetId: z.string().uuid("Invalid targetId format"),
  reason: z.enum([
    "spam",
    "harassment",
    "spoilers_unmarked",
    "hate_speech",
    "misinformation",
    "other",
  ]),
  details: z.string().max(1000).optional().default(""),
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
    const parsed = ReportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid report payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { targetType, targetId, reason, details } = parsed.data;

    // Ensure reporter profile row exists to satisfy foreign key constraint on content_reports.reporter_id
    await ensureUserProfile(supabase, user);

    const { data, error } = await supabase
      .from("content_reports")
      .insert({
        reporter_id: user.id,
        target_type: targetType,
        target_id: targetId,
        reason,
        details,
      })
      .select("id, status, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: "Report submitted to moderation queue.",
      report: data,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
