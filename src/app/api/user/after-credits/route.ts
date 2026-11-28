import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { z } from "zod";

const ReflectionSchema = z.object({
  mediaId: z.string().min(1),
  mediaType: z.enum(["movie", "tv"]),
  title: z.string().max(200).optional().default(""),
  favouriteCharacter: z.string().max(200).optional().default(""),
  favouritePerformance: z.string().max(200).optional().default(""),
  favouriteScene: z.string().max(500).optional().default(""),
  emotionalImpact: z.string().max(200).optional().default(""),
  personalThoughts: z.string().max(2000).optional().default(""),
  rewatchIntention: z.string().max(50).optional().default(""),
});

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const mediaId = searchParams.get("mediaId");

    if (mediaId) {
      const { data, error } = await supabase
        .from("after_credits_reflections")
        .select("*")
        .eq("user_id", user.id)
        .eq("media_id", mediaId)
        .maybeSingle();

      if (!error && data) {
        return NextResponse.json({ reflection: data });
      }

      const { data: settings } = await supabase
        .from("user_settings")
        .select("preferences")
        .eq("user_id", user.id)
        .maybeSingle();
      const map = (settings?.preferences as Record<string, unknown>)?.afterCredits as
        | Record<string, unknown>
        | undefined;
      return NextResponse.json({ reflection: map?.[mediaId] || null });
    }

    const { data, error } = await supabase
      .from("after_credits_reflections")
      .select("*")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(50);

    if (!error && Array.isArray(data)) {
      return NextResponse.json({ reflections: data });
    }

    const { data: settings } = await supabase
      .from("user_settings")
      .select("preferences")
      .eq("user_id", user.id)
      .maybeSingle();
    const map = ((settings?.preferences as Record<string, unknown>)?.afterCredits || {}) as Record<
      string,
      unknown
    >;
    return NextResponse.json({ reflections: Object.values(map) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * Saves an optional private After Credits reflection.
 * Never creates public reviews, never modifies ratings, and never alters journal entries.
 */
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
    const parsed = ReflectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid reflection payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    await ensureUserProfile(supabase, user);

    const p = parsed.data;
    const record = {
      user_id: user.id,
      media_id: p.mediaId,
      media_type: p.mediaType,
      title: p.title,
      favourite_character: p.favouriteCharacter,
      favourite_performance: p.favouritePerformance,
      favourite_scene: p.favouriteScene,
      emotional_impact: p.emotionalImpact,
      personal_thoughts: p.personalThoughts,
      rewatch_intention: p.rewatchIntention,
      is_private: true,
      updated_at: new Date().toISOString(),
    };

    const { error: tableErr } = await supabase
      .from("after_credits_reflections")
      .upsert(record, { onConflict: "user_id,media_id" });

    if (tableErr) {
      // Fallback to user_settings.preferences.afterCredits if migration is not yet applied
      const { data: settings } = await supabase
        .from("user_settings")
        .select("preferences")
        .eq("user_id", user.id)
        .maybeSingle();

      const currentPrefs = (settings?.preferences as Record<string, unknown>) || {};
      const existingMap = (currentPrefs.afterCredits as Record<string, unknown>) || {};

      await supabase.from("user_settings").upsert(
        {
          user_id: user.id,
          preferences: {
            ...currentPrefs,
            afterCredits: {
              ...existingMap,
              [p.mediaId]: record,
            },
          },
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
    }

    return NextResponse.json({ success: true, reflection: record });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
