import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await context.params;
    const supabase = await createClient();

    const { data: targetProfile } = await supabase
      .from("profiles")
      .select("id, is_private")
      .ilike("username", username)
      .maybeSingle();

    if (!targetProfile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    const { data, error } = await supabase
      .from("user_follows")
      .select(
        `
        created_at,
        profiles!user_follows_follower_id_fkey (
          id,
          username,
          display_name,
          avatar_url,
          bio
        )
      `
      )
      .eq("following_id", targetProfile.id)
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const followers = (data || []).map((row) => ({
      followedAt: row.created_at,
      profile: row.profiles,
    }));

    return NextResponse.json({ followers });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
