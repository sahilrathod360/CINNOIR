import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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
    const limit = Math.min(Number(searchParams.get("limit")) || 20, 50);

    const [notificationsRes, unreadRes] = await Promise.all([
      supabase
        .from("notifications")
        .select(
          `
          id,
          type,
          title,
          message,
          link,
          data,
          is_read,
          created_at,
          profiles!notifications_actor_id_fkey (
            username,
            display_name,
            avatar_url
          )
        `
        )
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(limit),
      supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_read", false),
    ]);

    if (notificationsRes.error) {
      return NextResponse.json(
        { error: notificationsRes.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      notifications: notificationsRes.data || [],
      unreadCount: unreadRes.count || 0,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
