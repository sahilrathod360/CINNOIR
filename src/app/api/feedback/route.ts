import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rateLimit";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/api-headers";

const FeedbackSchema = z.object({
  category: z.enum([
    "bug",
    "recommendation",
    "metadata",
    "performance",
    "auth",
    "ui",
    "general",
  ]),
  summary: z.string().trim().min(4).max(160),
  details: z.string().trim().max(2000).optional().default(""),
  pagePath: z.string().trim().max(160).optional().default("/"),
  viewport: z.string().trim().max(40).optional(),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = checkRateLimit(`beta-feedback:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many feedback submissions. Please wait a minute." },
      { status: 429, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = FeedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid feedback submission." },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }

  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    userId = user?.id ?? null;

    if (userId) {
      await supabase.from("system_audit_logs").insert({
        actor_id: userId,
        action: `beta_feedback:${parsed.data.category}`,
        target_type: "beta_feedback",
        details: {
          summary: parsed.data.summary,
          details: parsed.data.details,
          pagePath: parsed.data.pagePath,
          viewport: parsed.data.viewport,
        },
      });
    }
  } catch {
    // Non-blocking audit log fallback; still return structured reference ID
  }

  const referenceId = `FB-${Date.now().toString(36).toUpperCase()}`;
  console.info("[BETA_FEEDBACK]", {
    referenceId,
    category: parsed.data.category,
    pagePath: parsed.data.pagePath,
    authenticated: Boolean(userId),
    summary: parsed.data.summary,
  });

  return NextResponse.json(
    {
      success: true,
      referenceId,
      message: "Thank you — your closed-beta feedback has been logged.",
    },
    { status: 201, headers: PRIVATE_NO_STORE_HEADERS }
  );
}
