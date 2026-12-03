import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { DOOMSDAY_CATALOG_SEED, getEnrichedDoomsdayCatalog } from "@/lib/roadToDoomsday";
import { MediaDataService } from "@/services/tmdb";
import { z } from "zod";

export const dynamic = "force-dynamic";

const EPISODE_RUNTIME_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const tvEpisodeRuntimesCache = new Map<
  string,
  { timestamp: number; runtimes: Record<number, number | null>; fallbackRuntime: number | null }
>();

async function getDoomsdaySeasonEpisodeRuntimes(
  tmdbId: number,
  seasonNumber: number
): Promise<Record<number, number | null>> {
  const key = `${tmdbId}:${seasonNumber}`;
  const cached = tvEpisodeRuntimesCache.get(key);
  if (cached && Date.now() - cached.timestamp < EPISODE_RUNTIME_CACHE_TTL_MS) {
    return cached.runtimes;
  }

  const runtimes: Record<number, number | null> = {};
  let fallbackRuntime: number | null = null;
  try {
    const [season, showDet] = await Promise.all([
      MediaDataService.getTVSeason(tmdbId, seasonNumber),
      MediaDataService.getTVDetails(String(tmdbId), false),
    ]);
    if (showDet?.show?.runtime && showDet.show.runtime > 0) {
      fallbackRuntime = showDet.show.runtime;
    }
    for (const ep of season?.episodes || []) {
      const epAny = ep as { episodeNumber: number; runtimeMinutes?: number; runtime?: number };
      const rawRt = epAny.runtimeMinutes ?? epAny.runtime;
      runtimes[epAny.episodeNumber] =
        rawRt && Number.isFinite(rawRt) && rawRt > 0 ? rawRt : fallbackRuntime;
    }
    tvEpisodeRuntimesCache.set(key, { timestamp: Date.now(), runtimes, fallbackRuntime });
  } catch {
    // Graceful empty fallback
  }
  return runtimes;
}

const UpdateProgressSchema = z.object({
  itemKey: z.string().min(1).max(100),
  isWatched: z.boolean(),
  needsRecap: z.boolean().optional(),
});

export interface DoomsdayProgressEntry {
  isWatched: boolean;
  needsRecap: boolean;
  source: "manual" | "library" | "default";
}

export async function GET() {
  try {
    const [{ items, backdrops }, supabase] = await Promise.all([
      getEnrichedDoomsdayCatalog(),
      createClient(),
    ]);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const progressMap: Record<string, DoomsdayProgressEntry> = {};
    // Initialize defaults
    for (const seed of DOOMSDAY_CATALOG_SEED) {
      progressMap[seed.itemKey] = {
        isWatched: false,
        needsRecap: Boolean(seed.defaultRecapNote),
        source: "default",
      };
    }

    const tvItems = items.filter((i) => i.mediaType === "tv" && !i.isSpecialEdition && i.priority !== "optional");
    const episodeRuntimes: Record<string, Record<number, number | null>> = {};
    await Promise.all(
      tvItems.map(async (tv) => {
        const sNum = tv.seasonNumber || 1;
        episodeRuntimes[`${tv.tmdbId}:${sNum}`] = await getDoomsdaySeasonEpisodeRuntimes(
          tv.tmdbId,
          sNum
        );
      })
    );

    if (!user) {
      return NextResponse.json({
        authenticated: false,
        items,
        backdrops,
        progress: progressMap,
        episodeRuntimes,
      });
    }

    // Reconcile strictly from authenticated user's watched library + ratings + trackers (NEVER watchlist)
    const [
      libraryRes,
      ratingsRes,
      trackedMoviesRes,
      trackedShowsRes,
      trackedEpisodesRes,
      customTableRes,
      settingsRes,
    ] = await Promise.all([
      supabase
        .from("user_library_items")
        .select("media_id, tmdb_id, is_watched, rating")
        .eq("user_id", user.id),
      supabase.from("user_ratings").select("media_id, rating").eq("user_id", user.id),
      supabase.from("tracked_movies").select("media_id, is_watched").eq("user_id", user.id),
      supabase.from("tracked_shows").select("media_id, status").eq("user_id", user.id),
      supabase
        .from("tracked_episodes")
        .select("media_id, season_number, episode_number")
        .eq("user_id", user.id),
      supabase
        .from("road_to_doomsday_progress")
        .select("item_key, is_watched, needs_recap")
        .eq("user_id", user.id),
      supabase.from("user_settings").select("preferences").eq("user_id", user.id).maybeSingle(),
    ]);

    const watchedTmdbIds = new Set<number>();
    const watchedMediaIds = new Set<string>();

    (libraryRes.data || []).forEach((row) => {
      if (row.is_watched || (row.rating && Number(row.rating) > 0)) {
        watchedMediaIds.add(row.media_id);
        if (row.tmdb_id) watchedTmdbIds.add(row.tmdb_id);
      }
    });

    (ratingsRes.data || []).forEach((row) => {
      watchedMediaIds.add(row.media_id);
      const num = Number(String(row.media_id).replace(/\D+/g, ""));
      if (num) watchedTmdbIds.add(num);
    });

    (trackedMoviesRes.data || []).forEach((row) => {
      if (row.is_watched) {
        watchedMediaIds.add(row.media_id);
        const num = Number(String(row.media_id).replace(/\D+/g, ""));
        if (num) watchedTmdbIds.add(num);
      }
    });

    (trackedShowsRes.data || []).forEach((row) => {
      if (row.status === "completed") {
        watchedMediaIds.add(row.media_id);
      }
    });

    const watchedEpisodes: Record<string, number[]> = {};
    for (const ep of trackedEpisodesRes.data || []) {
      const tmdbNum = Number(String(ep.media_id || "").replace(/\D+/g, ""));
      if (!tmdbNum) continue;
      const key = `${tmdbNum}:${ep.season_number}`;
      const list = watchedEpisodes[key] || [];
      if (!list.includes(ep.episode_number)) {
        list.push(ep.episode_number);
      }
      watchedEpisodes[key] = list;
    }

    // Apply library reconciliation (do NOT auto-mark special edition Encore unless manually checked)
    for (const seed of DOOMSDAY_CATALOG_SEED) {
      if (seed.isSpecialEdition) continue;
      const canonicalId = `tmdb-${seed.mediaType}-${seed.tmdbId}`;
      if (watchedMediaIds.has(canonicalId) || watchedTmdbIds.has(seed.tmdbId)) {
        // For Loki, only auto-mark Season 1 if tracked_shows has it without manual override
        if (seed.itemKey === "loki-s2") continue;
        progressMap[seed.itemKey] = {
          isWatched: true,
          needsRecap: seed.itemKey === "loki-s1" ? true : false,
          source: "library",
        };
      }
    }

    // Apply manual event overrides from user_settings fallback first, then dedicated table
    const prefs = (settingsRes.data?.preferences as Record<string, unknown>) || {};
    const settingsProgress = prefs.roadToDoomsday as
      | Record<string, { isWatched?: boolean; needsRecap?: boolean }>
      | undefined;

    if (settingsProgress && typeof settingsProgress === "object") {
      for (const [k, v] of Object.entries(settingsProgress)) {
        if (progressMap[k] && typeof v?.isWatched === "boolean") {
          progressMap[k] = {
            isWatched: v.isWatched,
            needsRecap: Boolean(v.needsRecap),
            source: "manual",
          };
        }
      }
    }

    if (!customTableRes.error && Array.isArray(customTableRes.data)) {
      for (const row of customTableRes.data) {
        if (progressMap[row.item_key]) {
          progressMap[row.item_key] = {
            isWatched: Boolean(row.is_watched),
            needsRecap: Boolean(row.needs_recap),
            source: "manual",
          };
        }
      }
    }

    return NextResponse.json({
      authenticated: true,
      items,
      backdrops,
      progress: progressMap,
      watchedEpisodes,
      episodeRuntimes,
    });
  } catch (err) {
    console.error("[API /road-to-doomsday GET]", err);
    return NextResponse.json({ error: "Failed to load Road to Doomsday tracker." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Sign in to save your Road to Doomsday progress." }, { status: 401 });
    }

    const body = await req.json();
    const parsed = UpdateProgressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid progress payload." }, { status: 400 });
    }

    const { itemKey, isWatched, needsRecap = false } = parsed.data;
    const validKey = DOOMSDAY_CATALOG_SEED.some((s) => s.itemKey === itemKey);
    if (!validKey) {
      return NextResponse.json({ error: "Unknown checklist item." }, { status: 400 });
    }

    // Try dedicated additive table first
    const { error: tableErr } = await supabase.from("road_to_doomsday_progress").upsert(
      {
        user_id: user.id,
        item_key: itemKey,
        is_watched: isWatched,
        needs_recap: needsRecap,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,item_key" }
    );

    if (tableErr) {
      // Fallback to user_settings.preferences.roadToDoomsday if 20261127000002 migration is pending
      const { data: existingSettings } = await supabase
        .from("user_settings")
        .select("preferences")
        .eq("user_id", user.id)
        .maybeSingle();

      const prefs = (existingSettings?.preferences as Record<string, unknown>) || {};
      const currentMap = (prefs.roadToDoomsday as Record<string, unknown>) || {};
      const { error: fallbackErr } = await supabase.from("user_settings").upsert(
        {
          user_id: user.id,
          preferences: {
            ...prefs,
            roadToDoomsday: {
              ...currentMap,
              [itemKey]: { isWatched, needsRecap },
            },
          },
        },
        { onConflict: "user_id" }
      );

      if (fallbackErr) {
        return NextResponse.json({ error: fallbackErr.message }, { status: 500 });
      }
    }

    return NextResponse.json({ success: true, itemKey, isWatched, needsRecap });
  } catch (err) {
    console.error("[API /road-to-doomsday POST]", err);
    return NextResponse.json({ error: "Failed to save progress." }, { status: 500 });
  }
}
