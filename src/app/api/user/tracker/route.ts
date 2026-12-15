import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { syncLibraryItem } from "@/lib/supabase/syncLibraryItem";
import { removeMediaFromWatchlist } from "@/lib/supabase/watchlistRules";

const TrackerActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("track_show"),
    mediaId: z.string().min(1),
    status: z.enum(["watching", "completed", "paused", "dropped"]).default("watching"),
  }),
  z.object({
    action: z.literal("untrack_show"),
    mediaId: z.string().min(1),
  }),
  z.object({
    action: z.literal("update_show_status"),
    mediaId: z.string().min(1),
    status: z.enum(["watching", "completed", "paused", "dropped"]),
  }),
  z.object({
    action: z.literal("toggle_episode"),
    mediaId: z.string().min(1),
    seasonNumber: z.number().int().min(0),
    episodeNumber: z.number().int().min(1),
    watched: z.boolean(),
  }),
  z.object({
    action: z.literal("mark_season"),
    mediaId: z.string().min(1),
    seasonNumber: z.number().int().min(0),
    episodes: z.array(z.number().int().min(1)),
    watched: z.boolean(),
  }),
  z.object({
    action: z.literal("track_movie"),
    mediaId: z.string().min(1),
    releaseDate: z.string().nullable().optional(),
    releaseType: z.enum(["theatrical", "digital", "festival"]).default("theatrical"),
    reminderEnabled: z.boolean().default(true),
    isWatched: z.boolean().default(false),
  }),
  z.object({
    action: z.literal("untrack_movie"),
    mediaId: z.string().min(1),
  }),
  z.object({
    action: z.literal("update_movie"),
    mediaId: z.string().min(1),
    reminderEnabled: z.boolean().optional(),
    isWatched: z.boolean().optional(),
  }),
]);

import { createHistoryReader } from "@/lib/supabase/historyReader";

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

    const read = createHistoryReader(supabase, user.id, true);
    const [showsRes, episodesRes, moviesRes] = await Promise.all([
      read("tracked_shows", "*"),
      read("tracked_episodes", "*"),
      read("tracked_movies", "*"),
    ]);

    if (showsRes.error) {
      return NextResponse.json({ error: showsRes.error.message }, { status: 500 });
    }
    if (episodesRes.error) {
      return NextResponse.json({ error: episodesRes.error.message }, { status: 500 });
    }
    if (moviesRes.error) {
      return NextResponse.json({ error: moviesRes.error.message }, { status: 500 });
    }

    return NextResponse.json({
      trackedShows: showsRes.data || [],
      trackedEpisodes: episodesRes.data || [],
      trackedMovies: moviesRes.data || [],
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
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

    // Ensure profile row exists to satisfy foreign key constraint on tracked tables
    await ensureUserProfile(supabase, user);

    const body = await req.json();
    const parsed = TrackerActionSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid tracker payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const payload = parsed.data;

    switch (payload.action) {
      case "track_show": {
        const { error } = await supabase.from("tracked_shows").upsert(
          {
            user_id: user.id,
            media_id: payload.mediaId,
            status: payload.status,
            tracked_at: new Date().toISOString(),
          },
          { onConflict: "user_id,media_id" }
        );
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true, action: "track_show" });
      }

      case "untrack_show": {
        const { error: delEpisodesErr } = await supabase
          .from("tracked_episodes")
          .delete()
          .eq("user_id", user.id)
          .eq("media_id", payload.mediaId);
        if (delEpisodesErr) return NextResponse.json({ error: delEpisodesErr.message }, { status: 500 });

        const { error: delShowErr } = await supabase
          .from("tracked_shows")
          .delete()
          .eq("user_id", user.id)
          .eq("media_id", payload.mediaId);
        if (delShowErr) return NextResponse.json({ error: delShowErr.message }, { status: 500 });

        return NextResponse.json({ success: true, action: "untrack_show" });
      }

      case "update_show_status": {
        const { error } = await supabase
          .from("tracked_shows")
          .upsert(
            {
              user_id: user.id,
              media_id: payload.mediaId,
              status: payload.status,
              last_watched_at: new Date().toISOString(),
            },
            { onConflict: "user_id,media_id" }
          );
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });

        if (payload.status === "completed") {
          await syncLibraryItem(supabase, {
            userId: user.id,
            mediaId: payload.mediaId,
            mediaType: "tv",
            isWatched: true,
          });
        }

        return NextResponse.json({ success: true, action: "update_show_status" });
      }

      case "toggle_episode": {
        if (payload.watched) {
          const { error } = await supabase.from("tracked_episodes").upsert(
            {
              user_id: user.id,
              media_id: payload.mediaId,
              season_number: payload.seasonNumber,
              episode_number: payload.episodeNumber,
              watched_at: new Date().toISOString(),
            },
            { onConflict: "user_id,media_id,season_number,episode_number" }
          );
          if (error) return NextResponse.json({ error: error.message }, { status: 500 });

          // Also ensure show exists in tracked_shows
          await supabase.from("tracked_shows").upsert(
            {
              user_id: user.id,
              media_id: payload.mediaId,
              status: "watching",
              last_watched_at: new Date().toISOString(),
            },
            { onConflict: "user_id,media_id" }
          );
        } else {
          const { error } = await supabase
            .from("tracked_episodes")
            .delete()
            .eq("user_id", user.id)
            .eq("media_id", payload.mediaId)
            .eq("season_number", payload.seasonNumber)
            .eq("episode_number", payload.episodeNumber);
          if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true, action: "toggle_episode" });
      }

      case "mark_season": {
        if (payload.watched) {
          const rows = payload.episodes.map((epNum) => ({
            user_id: user.id,
            media_id: payload.mediaId,
            season_number: payload.seasonNumber,
            episode_number: epNum,
            watched_at: new Date().toISOString(),
          }));
          const { error } = await supabase
            .from("tracked_episodes")
            .upsert(rows, { onConflict: "user_id,media_id,season_number,episode_number" });
          if (error) return NextResponse.json({ error: error.message }, { status: 500 });

          // Also ensure show exists in tracked_shows
          await supabase.from("tracked_shows").upsert(
            {
              user_id: user.id,
              media_id: payload.mediaId,
              status: "watching",
              last_watched_at: new Date().toISOString(),
            },
            { onConflict: "user_id,media_id" }
          );
        } else {
          const { error } = await supabase
            .from("tracked_episodes")
            .delete()
            .eq("user_id", user.id)
            .eq("media_id", payload.mediaId)
            .eq("season_number", payload.seasonNumber);
          if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        }
        return NextResponse.json({ success: true, action: "mark_season" });
      }

      case "track_movie": {
        const { error } = await supabase.from("tracked_movies").upsert(
          {
            user_id: user.id,
            media_id: payload.mediaId,
            release_date: payload.releaseDate || null,
            release_type: payload.releaseType,
            reminder_enabled: payload.reminderEnabled,
            is_watched: payload.isWatched,
            tracked_at: new Date().toISOString(),
          },
          { onConflict: "user_id,media_id" }
        );
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });

        if (payload.isWatched) {
          await removeMediaFromWatchlist(supabase, user.id, payload.mediaId);
          await syncLibraryItem(supabase, {
            userId: user.id,
            mediaId: payload.mediaId,
            mediaType: "movie",
            isWatched: true,
            inWatchlist: false,
          });
        }

        return NextResponse.json({ success: true, action: "track_movie" });
      }

      case "untrack_movie": {
        const { error } = await supabase
          .from("tracked_movies")
          .delete()
          .eq("user_id", user.id)
          .eq("media_id", payload.mediaId);
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true, action: "untrack_movie" });
      }

      case "update_movie": {
        const updates: Record<string, unknown> = {};
        if (payload.reminderEnabled !== undefined) updates.reminder_enabled = payload.reminderEnabled;
        if (payload.isWatched !== undefined) updates.is_watched = payload.isWatched;

        const { error } = await supabase
          .from("tracked_movies")
          .update(updates)
          .eq("user_id", user.id)
          .eq("media_id", payload.mediaId);
        if (error) return NextResponse.json({ error: error.message }, { status: 500 });

        if (payload.isWatched !== undefined) {
          if (payload.isWatched) {
            await removeMediaFromWatchlist(supabase, user.id, payload.mediaId);
          }
          await syncLibraryItem(supabase, {
            userId: user.id,
            mediaId: payload.mediaId,
            mediaType: "movie",
            isWatched: payload.isWatched,
            ...(payload.isWatched ? { inWatchlist: false } : {}),
          });
        }

        return NextResponse.json({ success: true, action: "update_movie" });
      }
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
