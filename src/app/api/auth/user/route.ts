import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function GET() {
  try {
    if (!isSupabaseConfigured()) {
      return NextResponse.json({ user: null, profile: null });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ user: null, profile: null });
    }

    // Ensure profile row exists in database (self-healing)
    const profile = await ensureUserProfile(supabase, user);

    return NextResponse.json({
      user,
      profile: {
        id: user.id,
        username:
          profile?.username ||
          user.user_metadata?.username ||
          user.email?.split("@")[0] ||
          "cinephile",
        displayName:
          profile?.display_name ||
          user.user_metadata?.display_name ||
          profile?.username ||
          "Cinema Curator",
        avatarUrl:
          profile?.avatar_url ||
          user.user_metadata?.avatar_url ||
          "",
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
