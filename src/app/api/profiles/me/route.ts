import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";

const UpdateProfileSchema = z.object({
  displayName: z.string().min(1).max(60).optional(),
  bio: z.string().max(500).optional(),
  avatarUrl: z.string().url().or(z.literal("")).optional(),
  location: z.string().max(100).optional(),
  favoriteGenres: z.array(z.string()).max(20).optional(),
  favoriteMovieIds: z.array(z.string()).max(10).optional(),
  favoriteTVIds: z.array(z.string()).max(10).optional(),
  isPrivate: z.boolean().optional(),
});

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const profile = await ensureUserProfile(supabase, user);

    const settingsRes = await supabase
      .from("user_settings")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    return NextResponse.json({
      profile,
      settings: settingsRes.data || null,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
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
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Ensure profile row exists to allow updates
    await ensureUserProfile(supabase, user);

    const body = await req.json();
    const parsed = UpdateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const {
      displayName,
      bio,
      avatarUrl,
      location,
      favoriteGenres,
      favoriteMovieIds,
      favoriteTVIds,
      isPrivate,
    } = parsed.data;

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    if (displayName !== undefined) updates.display_name = displayName;
    if (bio !== undefined) updates.bio = bio;
    if (avatarUrl !== undefined) updates.avatar_url = avatarUrl;
    if (location !== undefined) updates.location = location;
    if (favoriteGenres !== undefined) updates.favorite_genres = favoriteGenres;
    if (favoriteMovieIds !== undefined) {
      updates.favorite_movie_ids = Array.from(new Set(favoriteMovieIds)).slice(0, 4);
    }
    if (favoriteTVIds !== undefined) {
      updates.favorite_tv_ids = Array.from(new Set(favoriteTVIds)).slice(0, 4);
    }
    if (isPrivate !== undefined) updates.is_private = isPrivate;

    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      profile: data,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
