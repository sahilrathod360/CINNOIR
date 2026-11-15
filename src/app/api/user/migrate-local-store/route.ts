import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";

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
        status: z.enum([
          "want_to_watch",
          "watching",
          "watched",
          "dropped",
          "plan_to_watch",
          "completed",
          "on_hold",
        ]),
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
        { error: "Invalid migration payload format", details: parsed.error.format() },
        { status: 400 }
      );
    }

    // Ensure profile row exists before migrating store data to satisfy foreign keys
    await ensureUserProfile(supabase, user);

    const { userRatings, watchlist, trackedShows, trackedMovies } = parsed.data;
    let ratingsMigrated = 0;
    let watchlistMigrated = 0;
    let showsMigrated = 0;
    let moviesMigrated = 0;

    // Migrate ratings
    if (userRatings && Object.keys(userRatings).length > 0) {
      const rows = Object.values(userRatings).map((r) => ({
        user_id: user.id,
        media_id: r.mediaId,
        rating: r.rating,
        created_at: r.ratedAt || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));
      const { error } = await supabase.from("user_ratings").upsert(rows, {
        onConflict: "user_id,media_id",
      });
      if (!error) {
        ratingsMigrated = rows.length;
      }
    }

    // Migrate watchlist
    if (watchlist && Object.keys(watchlist).length > 0) {
      const rows = Object.values(watchlist).map((w) => ({
        user_id: user.id,
        media_id: w.mediaId,
        status: w.status,
        priority: w.priority || 2,
        note: w.note || null,
        added_at: w.addedAt || new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }));
      const { error } = await supabase.from("watchlist_items").upsert(rows, {
        onConflict: "user_id,media_id",
      });
      if (!error) {
        watchlistMigrated = rows.length;
      }
    }

    // Migrate tracked shows & episodes
    if (trackedShows && Object.keys(trackedShows).length > 0) {
      const showRows = Object.values(trackedShows).map((s) => ({
        user_id: user.id,
        media_id: s.mediaId,
        status: s.status || "watching",
        tracked_at: s.trackedAt || new Date().toISOString(),
      }));
      const { error } = await supabase.from("tracked_shows").upsert(showRows, {
        onConflict: "user_id,media_id",
      });
      if (!error) {
        showsMigrated = showRows.length;
      }

      // If episodes are recorded (format "s{season}e{episode}" or "{season}-{episode}")
      const episodeRows: {
        user_id: string;
        media_id: string;
        season_number: number;
        episode_number: number;
      }[] = [];

      Object.values(trackedShows).forEach((s) => {
        if (s.watchedEpisodeIds) {
          s.watchedEpisodeIds.forEach((idStr) => {
            // Match pattern like s1e4, s01e02, 1-4, etc.
            const match = idStr.match(/s?(\d+)[e\-](\d+)/i);
            if (match) {
              const seasonNum = parseInt(match[1], 10);
              const epNum = parseInt(match[2], 10);
              episodeRows.push({
                user_id: user.id,
                media_id: s.mediaId,
                season_number: seasonNum,
                episode_number: epNum,
              });
            }
          });
        }
      });

      if (episodeRows.length > 0) {
        await supabase.from("tracked_episodes").upsert(episodeRows, {
          onConflict: "user_id,media_id,season_number,episode_number",
        });
      }
    }

    // Migrate tracked movies
    if (trackedMovies && Object.keys(trackedMovies).length > 0) {
      const movieRows = Object.values(trackedMovies).map((m) => ({
        user_id: user.id,
        media_id: m.mediaId,
        release_date: m.releaseDate || null,
        release_type: m.releaseType || "theatrical",
        reminder_enabled: m.reminderEnabled ?? true,
        is_watched: m.isWatched ?? false,
        tracked_at: m.trackedAt || new Date().toISOString(),
      }));
      const { error } = await supabase.from("tracked_movies").upsert(movieRows, {
        onConflict: "user_id,media_id",
      });
      if (!error) {
        moviesMigrated = movieRows.length;
      }
    }

    return NextResponse.json({
      success: true,
      message: "Client store sync completed",
      stats: {
        ratingsMigrated,
        watchlistMigrated,
        showsMigrated,
        moviesMigrated,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
