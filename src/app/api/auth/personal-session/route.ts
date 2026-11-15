import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function POST(req: NextRequest) {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { error: "Authentication service is unconfigured. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.", code: "supabase_not_configured" },
        { status: 503 }
      );
    }

    const supabase = await createClient();

    // 1. Check if user already has an active session from valid cookies
    const {
      data: { user: existingUser },
    } = await supabase.auth.getUser();

    if (existingUser) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("username, display_name, avatar_url")
        .eq("id", existingUser.id)
        .maybeSingle();

      const userProfile = profile || {
        username: existingUser.user_metadata?.username || existingUser.email?.split("@")[0] || "member",
        display_name: existingUser.user_metadata?.display_name || existingUser.email?.split("@")[0] || "Cinephile",
        avatar_url: existingUser.user_metadata?.avatar_url || null,
      };

      return NextResponse.json({
        success: true,
        user: existingUser,
        profile: userProfile,
        message: "Active personal session recognized",
      });
    }

    // 2. Security Guard: Prevent unauthorized public invocation
    const body = await req.json().catch(() => ({}));
    const secretProvided = req.headers.get("x-curator-secret") || body.secret || body.password;
    const requiredSecret = process.env.PERSONAL_CURATOR_SECRET || process.env.PERSONAL_CURATOR_PASSWORD;

    if (!requiredSecret || secretProvided !== requiredSecret) {
      return NextResponse.json(
        {
          error: "Unauthorized: Personal Curator access requires valid curator credentials.",
          code: "curator_secret_required",
        },
        { status: 401 }
      );
    }

    const personalEmail = process.env.PERSONAL_CURATOR_EMAIL;
    if (!personalEmail) {
      return NextResponse.json(
        { error: "Personal curator email not configured.", code: "curator_email_missing" },
        { status: 500 }
      );
    }
    const personalPassword = process.env.PERSONAL_CURATOR_PASSWORD || secretProvided;

    const { data, error } = await supabase.auth.signInWithPassword({
      email: personalEmail,
      password: personalPassword,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message, code: "personal_auth_error" },
        { status: 401 }
      );
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("username, display_name, avatar_url")
      .eq("id", data.user.id)
      .maybeSingle();

    const userProfile = profile || {
      username: data.user.user_metadata?.username || data.user.email?.split("@")[0] || "member",
      display_name: data.user.user_metadata?.display_name || data.user.email?.split("@")[0] || "Cinephile",
      avatar_url: data.user.user_metadata?.avatar_url || null,
    };

    return NextResponse.json({
      success: true,
      user: data.user,
      profile: userProfile,
      session: data.session,
      message: "Personal curator workspace activated",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
