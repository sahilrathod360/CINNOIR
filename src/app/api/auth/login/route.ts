import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const LoginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  try {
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

    const { data: profile } = await supabase
      .from("profiles")
      .select("username, display_name, avatar_url")
      .eq("id", data.user.id)
      .maybeSingle();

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
