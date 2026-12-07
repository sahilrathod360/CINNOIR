import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { checkRateLimit } from "@/lib/rateLimit";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/api-headers";
import { z } from "zod";

const LoginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: "Authentication service is unconfigured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.", code: "supabase_not_configured" },
        { status: 503 }
      );
    }
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const rl = checkRateLimit(`login:${ip}`, 15, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait before trying again." },
        {
          status: 429,
          headers: {
            ...PRIVATE_NO_STORE_HEADERS,
            "Retry-After": String(rl.retryAfterSec),
          },
        }
      );
    }

    const body = await req.json();
    const parsed = LoginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input data" },
        { status: 400 }
      );
    }

    const { email, password } = parsed.data;
    const supabase = await createClient();

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      const isUnconfirmed =
        error.message.toLowerCase().includes("email not confirmed") ||
        (error as { code?: string }).code === "email_not_confirmed";
      return NextResponse.json(
        {
          error: isUnconfirmed
            ? "Your email has not been verified yet. Please check your inbox or request a new verification link below."
            : error.message,
          code: isUnconfirmed ? "email_not_confirmed" : "auth_error",
          needsEmailConfirmation: isUnconfirmed,
        },
        { status: 401 }
      );
    }

    const profile = await ensureUserProfile(supabase, data.user);

    return NextResponse.json({
      success: true,
      user: data.user,
      profile: profile || {
        username: data.user.user_metadata?.username || data.user.email?.split("@")[0] || "cinephile",
        displayName: data.user.user_metadata?.display_name || "Cinema Curator",
        avatarUrl: data.user.user_metadata?.avatar_url || "",
      },
      session: data.session,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
