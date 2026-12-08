import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { syncLibraryItem } from "@/lib/supabase/syncLibraryItem";
import { removeMediaFromWatchlist } from "@/lib/supabase/watchlistRules";

const RatingSchema = z.object({
  mediaId: z.string().min(1, "mediaId is required"),
  rating: z.number().min(0.5).max(5).refine((v) => Math.round(v * 2) === v * 2, {
    message: "Rating must be in 0.5 star increments",
  }),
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
      .from("user_ratings")
      .select("*")
      .eq("user_id", user.id);

    if (mediaId) {
      query = query.eq("media_id", mediaId);
      const { data, error } = await query.maybeSingle();
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
      return NextResponse.json({ rating: data });
    }

    const { data, error } = await query.order("rated_at", { ascending: false });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ratings: data || [] });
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
    const parsed = RatingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { mediaId, rating } = parsed.data;

    // Ensure profile row exists to satisfy foreign key constraint
    await ensureUserProfile(supabase, user);

    let storedRating = rating;
    let { data, error } = await supabase
      .from("user_ratings")
      .upsert(
        {
          user_id: user.id,
          media_id: mediaId,
          rating: storedRating,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id,media_id" }
      )
      .select()
      .single();

    // If database column is still SMALLINT before migration 20261125000001 runs, round cleanly to integer
    if (error && (error.code === "22P02" || error.message.includes("invalid input syntax for type smallint"))) {
      storedRating = Math.max(1, Math.round(rating));
      const retry = await supabase
        .from("user_ratings")
        .upsert(
          {
            user_id: user.id,
            media_id: mediaId,
            rating: storedRating,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id,media_id" }
        )
        .select()
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Rating a title establishes it as watched: remove from Watchlist automatically
    // while preserving rating, review, journal, and catalogue records.
    await removeMediaFromWatchlist(supabase, user.id, mediaId, parsed.data.tmdbId, parsed.data.mediaType);

    // Synchronize rating to unified user_library_items
    await syncLibraryItem(supabase, {
      userId: user.id,
      mediaId,
      tmdbId: parsed.data.tmdbId,
      mediaType: parsed.data.mediaType,
      title: parsed.data.title,
      releaseYear: parsed.data.releaseYear,
      posterPath: parsed.data.posterPath,
      backdropPath: parsed.data.backdropPath,
      rating: storedRating,
      isWatched: true,
      inWatchlist: false,
    });

    return NextResponse.json({ success: true, rating: data });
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
      .from("user_ratings")
      .delete()
      .eq("user_id", user.id)
      .eq("media_id", mediaId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Synchronize rating removal to user_library_items
    await syncLibraryItem(supabase, {
      userId: user.id,
      mediaId,
      rating: null,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
