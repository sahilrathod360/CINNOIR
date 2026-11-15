import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { syncLibraryItem } from "@/lib/supabase/syncLibraryItem";

const WatchlistSchema = z.object({
  mediaId: z.string().min(1, "mediaId is required"),
  status: z
    .enum([
      "want_to_watch",
      "watching",
      "watched",
      "dropped",
      "plan_to_watch",
      "completed",
      "on_hold",
    ])
    .default("want_to_watch"),
  priority: z.number().int().min(1).max(3).default(2),
  note: z.string().max(1000).optional(),
  category: z.string().max(50).optional(),
  mood: z.string().max(50).optional(),
  tmdbId: z.number().int().optional(),
  mediaType: z.enum(["movie", "tv"]).optional(),
  title: z.string().optional(),
  releaseYear: z.number().int().optional(),
  posterPath: z.string().optional(),
  backdropPath: z.string().optional(),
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

    let query = supabase
      .from("watchlist_items")
      .select("*")
      .eq("user_id", user.id);

    if (mediaId) {
      query = query.eq("media_id", mediaId);
      const { data, error } = await query.maybeSingle();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ item: data });
    }

    const { data, error } = await query.order("added_at", { ascending: false });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ items: data || [] });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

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
    const parsed = WatchlistSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { mediaId, status, priority, note, category, mood } = parsed.data;

    // Ensure profile row exists to satisfy foreign key constraint
    await ensureUserProfile(supabase, user);

    const { data, error } = await supabase
      .from("watchlist_items")
      .upsert(
        {
          user_id: user.id,
          media_id: mediaId,
          status,
          priority,
          note: note || null,
          category: category || null,
          mood: mood || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,media_id" }
      )
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Synchronize to unified user_library_items
    const isWatched =
      status === "watched" || status === "completed"
        ? true
        : status === "want_to_watch" || status === "plan_to_watch" || status === "watching"
        ? false
        : undefined;
    const inWatchlist = status === "want_to_watch" || status === "plan_to_watch" || status === "watching";
    await syncLibraryItem(supabase, {
      userId: user.id,
      mediaId,
      tmdbId: parsed.data.tmdbId,
      mediaType: parsed.data.mediaType,
      title: parsed.data.title,
      releaseYear: parsed.data.releaseYear,
      posterPath: parsed.data.posterPath,
      backdropPath: parsed.data.backdropPath,
      isWatched,
      inWatchlist,
    });

    return NextResponse.json({ success: true, item: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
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

    if (!mediaId) {
      return NextResponse.json({ error: "mediaId is required" }, { status: 400 });
    }

    const { error } = await supabase
      .from("watchlist_items")
      .delete()
      .eq("user_id", user.id)
      .eq("media_id", mediaId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Synchronize removal to user_library_items
    await syncLibraryItem(supabase, {
      userId: user.id,
      mediaId,
      inWatchlist: false,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
