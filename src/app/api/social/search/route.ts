import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/rateLimit";

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(req.url);
    const query = (searchParams.get("q") || "").trim();
    const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 20, 1), 30);
    const offset = Math.max(Number(searchParams.get("offset")) || 0, 0);

    if (query.length < 2) {
      return NextResponse.json({ users: [], hasMore: false });
    }

    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();

    const rateKey = `social-search:${currentUser?.id || req.headers.get("x-forwarded-for") || "anon"}`;
    const limitCheck = checkRateLimit(rateKey, 40, 60_000);
    if (!limitCheck.allowed) {
      return NextResponse.json(
        { error: "Too many search requests. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(limitCheck.retryAfterSec) } }
      );
    }

    // Safe public columns only — never expose email, role, or private fields
    const sanitized = query.replace(/[%_,()]/g, "");
    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, display_name, avatar_url, bio, is_private")
      .or(`username.ilike.%${sanitized}%,display_name.ilike.%${sanitized}%`)
      .eq("is_banned", false)
      .order("username", { ascending: true })
      .range(offset, offset + limit);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const rows = data || [];
    const hasMore = rows.length > limit;
    let sliced = rows.slice(0, limit).filter((p) => p.id !== currentUser?.id);

    if (currentUser && sliced.length > 0) {
      const { data: blocks } = await supabase
        .from("user_blocks")
        .select("blocker_id, blocked_id")
        .or(`blocker_id.eq.${currentUser.id},blocked_id.eq.${currentUser.id}`);
      if (blocks && blocks.length > 0) {
        const blockedSet = new Set<string>();
        blocks.forEach((b) => {
          blockedSet.add(b.blocker_id === currentUser.id ? b.blocked_id : b.blocker_id);
        });
        sliced = sliced.filter((p) => !blockedSet.has(p.id));
      }
    }

    return NextResponse.json({
      users: sliced.map((p) => ({
        id: p.id,
        username: p.username,
        displayName: p.display_name || p.username,
        avatarUrl: p.avatar_url || "",
        bio: p.is_private ? "" : p.bio || "",
        isPrivate: Boolean(p.is_private),
      })),
      hasMore,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to search users";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
