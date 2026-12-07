import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/api-headers";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const [{ data, error }, { data: profileData }] = await Promise.all([
      supabase.from("user_settings").select("*").eq("user_id", user.id).maybeSingle(),
      supabase
        .from("profiles")
        .select("profile_visibility, is_private")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    let settingsRow = data;
    if (!settingsRow) {
      const { data: newRow, error: insertErr } = await supabase
        .from("user_settings")
        .insert({ user_id: user.id })
        .select()
        .single();

      if (insertErr) {
        return NextResponse.json({ error: insertErr.message }, { status: 500 });
      }
      settingsRow = newRow;
    }

    return NextResponse.json({
      success: true,
      settings: settingsRow,
      theme: user.user_metadata?.theme || "cinnoir-dark",
      profileVisibility:
        profileData?.profile_visibility || (profileData?.is_private ? "private" : "public"),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch user settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const body = await req.json();

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (body.accentColor) updates.accent_color = body.accentColor;
    if (body.animationIntensity) updates.animation_intensity = body.animationIntensity;
    if (typeof body.reduceMotion === "boolean") updates.reduce_motion = body.reduceMotion;
    if (typeof body.spoilerBlur === "boolean") updates.spoiler_blur = body.spoilerBlur;
    if (typeof body.largeText === "boolean") updates.large_text = body.largeText;
    if (body.preferredLanguage) updates.preferred_language = body.preferredLanguage;
    if (body.preferredCountry) updates.preferred_country = body.preferredCountry;
    if (typeof body.movieReminders === "boolean") updates.movie_reminders_enabled = body.movieReminders;
    if (typeof body.episodeReminders === "boolean") updates.episode_reminders_enabled = body.episodeReminders;
    if (typeof body.inAppAlerts === "boolean") updates.in_app_alerts_enabled = body.inAppAlerts;

    const { data: updatedSettings, error: settingsError } = await supabase
      .from("user_settings")
      .upsert({ user_id: user.id, ...updates })
      .select()
      .single();

    if (settingsError) {
      return NextResponse.json({ error: settingsError.message }, { status: 500 });
    }

    if (
      body.profileVisibility === "public" ||
      body.profileVisibility === "friends" ||
      body.profileVisibility === "private"
    ) {
      await supabase
        .from("profiles")
        .update({
          profile_visibility: body.profileVisibility,
          is_private: body.profileVisibility !== "public",
        })
        .eq("id", user.id);
    }

    if (body.theme) {
      await supabase.auth.updateUser({
        data: { theme: body.theme },
      });
    }

    return NextResponse.json({
      success: true,
      settings: updatedSettings,
      theme: body.theme || user.user_metadata?.theme || "cinnoir-dark",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to save settings";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
