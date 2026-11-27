import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MediaDataService } from "@/services/tmdb";
import { MOVIE_GENRES, TV_GENRES } from "@/services/mediaFilters";
import type { MediaItem } from "@/types";

export const dynamic = "force-dynamic";

export interface TonightSelectionItem extends MediaItem {
  selectionReason: string;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({
        authenticated: false,
        hasHistory: false,
        items: [],
      });
    }

    const [ratingsRes, libraryRes, watchlistRes, trackedShowsRes, trackedMoviesRes, reviewsRes] =
      await Promise.all([
        supabase.from("user_ratings").select("media_id, rating").eq("user_id", user.id),
        supabase
          .from("user_library_items")
          .select("media_id, tmdb_id, title, rating, is_watched, genres, media_type")
          .eq("user_id", user.id),
        supabase.from("watchlist_items").select("media_id, status").eq("user_id", user.id),
        supabase.from("tracked_shows").select("media_id").eq("user_id", user.id),
        supabase.from("tracked_movies").select("media_id, is_watched").eq("user_id", user.id),
        supabase.from("reviews").select("media_id, rating").eq("user_id", user.id),
      ]);

    const watchedIds = new Set<string>();
    const watchedTmdbIds = new Set<number>();
    const genreCounts = new Map<string, number>();
    const favoriteTitles: string[] = [];
    let movieCount = 0;
    let tvCount = 0;

    (ratingsRes.data || []).forEach((r) => {
      watchedIds.add(r.media_id);
      const num = Number(String(r.media_id).replace(/\D+/g, ""));
      if (num) watchedTmdbIds.add(num);
    });

    (libraryRes.data || []).forEach((item) => {
      if (item.is_watched || (item.rating && Number(item.rating) > 0)) {
        watchedIds.add(item.media_id);
        if (item.tmdb_id) watchedTmdbIds.add(item.tmdb_id);
      }
      if (item.media_type === "tv") tvCount++;
      else movieCount++;

      if (item.rating && Number(item.rating) >= 3.5) {
        if (item.title && favoriteTitles.length < 4) favoriteTitles.push(item.title);
        if (Array.isArray(item.genres)) {
          item.genres.forEach((g: string) => {
            genreCounts.set(g, (genreCounts.get(g) || 0) + 1);
          });
        }
      }
    });

    (watchlistRes.data || []).forEach((w) => {
      if (w.status === "watched" || w.status === "completed") {
        watchedIds.add(w.media_id);
        const num = Number(String(w.media_id).replace(/\D+/g, ""));
        if (num) watchedTmdbIds.add(num);
      }
    });

    (trackedShowsRes.data || []).forEach((s) => {
      watchedIds.add(s.media_id);
      tvCount++;
    });

    (trackedMoviesRes.data || []).forEach((m) => {
      if (m.is_watched) watchedIds.add(m.media_id);
    });

    (reviewsRes.data || []).forEach((rev) => {
      watchedIds.add(rev.media_id);
      const num = Number(String(rev.media_id).replace(/\D+/g, ""));
      if (num) watchedTmdbIds.add(num);
    });

    if (watchedIds.size === 0 && favoriteTitles.length === 0) {
      return NextResponse.json({
        authenticated: true,
        hasHistory: false,
        items: [],
      });
    }

    const topGenres = Array.from(genreCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name]) => name);

    const preferTv = tvCount > movieCount * 1.5;
    const targetMedium = preferTv ? "tv" : "movie";
    const genreCatalog = targetMedium === "tv" ? TV_GENRES : MOVIE_GENRES;

    const genreIds = topGenres
      .map((name) =>
        genreCatalog.find((g) => g.name.toLowerCase() === name.toLowerCase())?.id
      )
      .filter((id): id is number => Boolean(id && id > 0));

    const queries = [
      MediaDataService.getDiscoverCategory("all", targetMedium, 1, {
        genreId: genreIds[0],
        minRating: 7.3,
      }),
      MediaDataService.getDiscoverCategory("all", targetMedium, 2, {
        genreId: genreIds[1] ?? genreIds[0],
        minRating: 7.1,
      }),
    ];

    if (tvCount > 0 && targetMedium === "movie") {
      queries.push(
        MediaDataService.getDiscoverCategory("all", "tv", 1, {
          minRating: 7.5,
        })
      );
    }

    const results = await Promise.all(queries);
    const pool = results.flatMap((r) => r?.results || []);

    const seen = new Set<string>();
    const selected: TonightSelectionItem[] = [];

    for (const item of pool) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);

      if (watchedIds.has(item.id)) continue;
      if (item.tmdbId && watchedTmdbIds.has(item.tmdbId)) continue;
      if (!item.posterUrl) continue;

      const matchedGenre = item.genres.find((g) =>
        topGenres.some((tg) => tg.toLowerCase() === g.toLowerCase())
      );

      let selectionReason = `Critically acclaimed (${item.communityRating.toFixed(1)}★) unwatched pick`;
      if (matchedGenre && favoriteTitles[0]) {
        selectionReason = `Aligned with your taste for ${matchedGenre} & ${favoriteTitles[0]}`;
      } else if (matchedGenre) {
        selectionReason = `Curated for your affinity for ${matchedGenre}`;
      } else if (favoriteTitles[0]) {
        selectionReason = `Selected from your CINNOIR rating profile (${favoriteTitles[0]})`;
      }

      selected.push({
        ...item,
        selectionReason,
      });

      if (selected.length >= 4) break;
    }

    return NextResponse.json({
      authenticated: true,
      hasHistory: true,
      topGenres,
      items: selected,
    });
  } catch (err) {
    console.error("[API /tonights-selection] Error:", err);
    return NextResponse.json(
      { authenticated: false, hasHistory: false, items: [] },
      { status: 500 }
    );
  }
}
