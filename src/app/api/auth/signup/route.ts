import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { z } from "zod";

const SignUpSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(30, "Username cannot exceed 30 characters")
    .regex(/^[a-zA-Z0-9_]+$/, "Username can only contain letters, numbers, and underscores"),
  displayName: z.string().min(1).max(60).optional(),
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
    const parsed = SignUpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input data" },
        { status: 400 }
      );
    }

    const { email, password, username, displayName } = parsed.data;
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: new URL("/api/auth/callback", req.nextUrl.origin).href,
        data: {
          username: username.toLowerCase(),
          display_name: displayName || username,
        },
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
            ? "Email dispatch limit exceeded (Supabase built-in SMTP allows 2 emails/hour). Custom SMTP is required for public signup. Please try again later."
            : error.message,
          isRateLimit,
          code: (error as { code?: string }).code || (isRateLimit ? "over_email_send_rate_limit" : "signup_error"),
        },
        { status: isRateLimit ? 429 : 400 }
      );
    }

    const needsEmailConfirmation = !data.session;

    const profile = data.user ? await ensureUserProfile(supabase, data.user) : null;

    return NextResponse.json({
      success: true,
      user: data.user,
      profile: profile || {
        username: username.toLowerCase(),
        displayName: displayName || username,
        avatarUrl: "",
      },
      session: data.session,
      needsEmailConfirmation,
      message: needsEmailConfirmation
        ? "Account created. Please check your email to verify your account before logging in."
        : "Account created and authenticated.",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
