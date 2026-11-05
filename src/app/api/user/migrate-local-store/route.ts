import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";

const MigrateStoreSchema = z.object({
  userRatings: z
    .record(
      z.string(),
      z.object({
        mediaId: z.string(),
        rating: z.number().int().min(1).max(5),
        ratedAt: z.string().optional(),
      })
    )
    .optional(),
  watchlist: z
    .record(
      z.string(),
      z.object({
        mediaId: z.string(),
        status: z.enum(["want_to_watch", "watching", "watched", "dropped"]),
        priority: z.number().int().min(1).max(3).optional(),
        note: z.string().optional(),
        addedAt: z.string().optional(),
      })
    )
    .optional(),
  trackedShows: z
    .record(
      z.string(),
      z.object({
        mediaId: z.string(),
        status: z.enum(["watching", "completed", "paused", "dropped"]).optional(),
        watchedEpisodeIds: z.array(z.string()).optional(),
        trackedAt: z.string().optional(),
      })
    )
    .optional(),
  trackedMovies: z
    .record(
      z.string(),
      z.object({
        mediaId: z.string(),
        releaseDate: z.string().optional(),
        releaseType: z.enum(["theatrical", "digital", "festival"]).optional(),
        reminderEnabled: z.boolean().optional(),
        isWatched: z.boolean().optional(),
        trackedAt: z.string().optional(),
      })
    )
    .optional(),
});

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
    const parsed = MigrateStoreSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid migration payload format" },
        { status: 400 }
      );
    }

    const { userRatings, watchlist } = parsed.data;
    let ratingsMigrated = 0;
    let watchlistMigrated = 0;

    // Check if user has ratings to migrate
    if (userRatings && Object.keys(userRatings).length > 0) {
      ratingsMigrated = Object.keys(userRatings).length;
    }

    // Check if user has watchlist items to migrate
    if (watchlist && Object.keys(watchlist).length > 0) {
      watchlistMigrated = Object.keys(watchlist).length;
    }

    return NextResponse.json({
      success: true,
      message: "Client store sync acknowledged",
      stats: {
        ratingsMigrated,
        watchlistMigrated,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
