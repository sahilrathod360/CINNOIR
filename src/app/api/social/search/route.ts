import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(req.url);
    const query = (searchParams.get("q") || "").trim();

    if (query.length < 2) {
      return NextResponse.json({ users: [] });
    }

    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();

    // Safe public columns only — never expose email, role, or private fields
    const sanitized = query.replace(/[%_,()]/g, "");
    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url, bio, is_private")
      .or(`username.ilike.%${sanitized}%,display_name.ilike.%${sanitized}%`)
      .eq("is_banned", false)
      .limit(20);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const filtered = (data || []).filter((p) => p.id !== currentUser?.id);

    return NextResponse.json({
      users: filtered.map((p) => ({
        id: p.id,
        username: p.username,
        displayName: p.display_name || p.username,
        avatarUrl: p.avatar_url || "",
        bio: p.is_private ? "" : p.bio || "",
        isPrivate: Boolean(p.is_private),
      })),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to search users";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
