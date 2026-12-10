import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { z } from "zod";

const ResendSchema = z.object({
  email: z.string().email("Invalid email address"),
});

export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: "Authentication service is unconfigured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.", code: "supabase_not_configured" },
        { status: 503 }
      );
    }
    const body = await req.json();
    const parsed = ResendSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid email" },
        { status: 400 }
      );
    }

    const { email } = parsed.data;
    const supabase = await createClient();

    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
      options: {
        emailRedirectTo: new URL("/api/auth/callback", req.nextUrl.origin).href,
      },
    });

    if (error) {
      const isRateLimit =
        error.status === 429 ||
        (error as { code?: string }).code === "over_email_send_rate_limit" ||
        error.message.toLowerCase().includes("rate limit");

      return NextResponse.json(
        {
          error: isRateLimit
            ? "Email dispatch quota exceeded (Supabase built-in SMTP allows 2 emails/hour). Custom SMTP is required."
            : error.message,
          isRateLimit,
          code: (error as { code?: string }).code || (isRateLimit ? "over_email_send_rate_limit" : "resend_error"),
        },
        { status: isRateLimit ? 429 : 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Verification email dispatched. Please check your inbox.",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
