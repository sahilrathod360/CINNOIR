import { NextRequest, NextResponse } from "next/server";
import { parseLetterboxdArchive, generateImportPreview, LetterboxdParsedData } from "@/services/letterboxdImport";
import { createClient } from "@/lib/supabase/server";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/api-headers";
import { checkRateLimit } from "@/lib/rateLimit";
import { CentralTasteEngine, UserLibraryItem } from "@/services/centralTasteEngine";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { resolveBestMediaMatch } from "@/lib/supabase/libraryReconciler";
import { MediaDataService } from "@/services/tmdb";
import { normalizeTitle } from "@/services/canonicalMedia";

interface ExistingLibraryRow {
  id: string;
  media_id: string;
  tmdb_id: number | null;
  media_type: "movie" | "tv";
  title: string;
  release_year: number | null;
  poster_path: string | null;
  backdrop_path: string | null;
  genres: string[] | null;
  overview: string | null;
  is_watched: boolean;
  is_liked: boolean;
  is_favorite: boolean;
  in_watchlist: boolean;
  rating: number | string | null;
  watched_date: string | null;
  rewatch: boolean;
  review_text: string | null;
  letterboxd_uri: string | null;
  import_source: string;
}

const activeImportLocks = new Set<string>();

function generateSlug(title: string, year?: number): string {
  const cleanTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return year ? `${cleanTitle}-${year}` : cleanTitle;
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Authentication required to import Letterboxd archives." },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const rl = checkRateLimit(`import:${user.id}`, 5, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many import requests. Please wait a few minutes." },
        {
          status: 429,
          headers: {
            ...PRIVATE_NO_STORE_HEADERS,
            "Retry-After": String(rl.retryAfterSec),
          },
        }
      );
    }

    const contentType = req.headers.get("content-type") || "";

    // A. Parse archive upload (multipart/form-data)
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;

      if (!file) {
        return NextResponse.json({ error: "No file provided. Please upload a Letterboxd export ZIP or CSV." }, { status: 400 });
      }

      // 25MB file size limit
      if (file.size > 25 * 1024 * 1024) {
        return NextResponse.json({ error: "File exceeds 25MB size limit." }, { status: 400 });
      }

      const buffer = await file.arrayBuffer();
      const parsedData: LetterboxdParsedData = await parseLetterboxdArchive(buffer);
      const preview = generateImportPreview(parsedData);

      return NextResponse.json({
        success: true,
        preview,
        parsedData: {
          ratings: parsedData.ratings,
          diary: parsedData.diary,
          watched: parsedData.watched,
          watchlist: parsedData.watchlist,
          reviews: parsedData.reviews,
          likedFilms: parsedData.likedFilms,
          favoriteFilms: parsedData.favoriteFilms,
          profile: parsedData.profile,
          totalUniqueWatchedFilms: parsedData.totalUniqueWatchedFilms,
        },
      });
    }

    // B. Confirm and persist import (application/json)
    if (contentType.includes("application/json")) {
      const supabase = await createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        return NextResponse.json({ error: "Unauthorized. Please sign in to import your library." }, { status: 401 });
      }

      const body = await req.json();
      const { action, parsedData, replaceExisting = false } = body;

      if (action !== "confirm_import" || !parsedData) {
        return NextResponse.json({ error: "Invalid payload. Expected action: 'confirm_import' with parsedData." }, { status: 400 });
      }

      if (activeImportLocks.has(user.id)) {
        return NextResponse.json(
          { error: "An import is already in progress for your account. Please wait for it to finish." },
          { status: 409 }
        );
      }
      activeImportLocks.add(user.id);

      try {
      const typedData = parsedData as LetterboxdParsedData;
      const consolidated = new Map<string, Partial<UserLibraryItem>>();

      // 1. Ingest Watched Films
      for (const item of typedData.watched || []) {
        const key = generateSlug(item.name, item.year);
        consolidated.set(key, {
          userId: user.id,
          mediaId: `letterboxd-${key}`,
          mediaType: "movie",
          title: item.name,
          releaseYear: item.year,
          isWatched: true,
          inWatchlist: false,
          watchedDate: item.watchedDate || item.date,
          letterboxdUri: item.uri,
          genres: [],
          importSource: "letterboxd",
        });
      }

      // 2. Ingest Ratings
      for (const item of typedData.ratings || []) {
        const key = generateSlug(item.name, item.year);
        const existing = consolidated.get(key) || {
          userId: user.id,
          mediaId: `letterboxd-${key}`,
          mediaType: "movie",
          title: item.name,
          releaseYear: item.year,
          isWatched: true,
          inWatchlist: false,
          genres: [],
          importSource: "letterboxd",
        };
        existing.rating = item.rating;
        existing.letterboxdUri = existing.letterboxdUri || item.uri;
        consolidated.set(key, existing);
      }

      // 3. Ingest Diary entries
      for (const item of typedData.diary || []) {
        const key = generateSlug(item.name, item.year);
        const existing = consolidated.get(key) || {
          userId: user.id,
          mediaId: `letterboxd-${key}`,
          mediaType: "movie",
          title: item.name,
          releaseYear: item.year,
          isWatched: true,
          inWatchlist: false,
          genres: [],
          importSource: "letterboxd",
        };
        if (item.rating) existing.rating = item.rating;
        if (item.watchedDate) existing.watchedDate = item.watchedDate;
        if (item.rewatch) existing.rewatch = true;
        existing.letterboxdUri = existing.letterboxdUri || item.uri;
        consolidated.set(key, existing);
      }

      // 4. Ingest Reviews
      for (const item of typedData.reviews || []) {
        const key = generateSlug(item.name, item.year);
        const existing = consolidated.get(key) || {
          userId: user.id,
          mediaId: `letterboxd-${key}`,
          mediaType: "movie",
          title: item.name,
          releaseYear: item.year,
          isWatched: true,
          inWatchlist: false,
          genres: [],
          importSource: "letterboxd",
        };
        existing.reviewText = item.review;
        if (item.rating) existing.rating = item.rating;
        existing.letterboxdUri = existing.letterboxdUri || item.uri;
        consolidated.set(key, existing);
      }

      // 5. Ingest Liked Films
      for (const item of typedData.likedFilms || []) {
        const key = generateSlug(item.name, item.year);
        const existing = consolidated.get(key) || {
          userId: user.id,
          mediaId: `letterboxd-${key}`,
          mediaType: "movie",
          title: item.name,
          releaseYear: item.year,
          isWatched: true,
          inWatchlist: false,
          genres: [],
          importSource: "letterboxd",
        };
        existing.isLiked = true;
        existing.letterboxdUri = existing.letterboxdUri || item.uri;
        consolidated.set(key, existing);
      }

      // 6. Ingest Watchlist
      for (const item of typedData.watchlist || []) {
        const key = generateSlug(item.name, item.year);
        const existing = consolidated.get(key);
        // If not already marked watched, mark as in watchlist
        if (!existing || !existing.isWatched) {
          consolidated.set(key, {
            userId: user.id,
            mediaId: `letterboxd-${key}`,
            mediaType: "movie",
            title: item.name,
            releaseYear: item.year,
            isWatched: false,
            inWatchlist: true,
            letterboxdUri: item.uri,
            genres: [],
            importSource: "letterboxd",
          });
        }
      }

      // 7. Ingest Favorite Films
      for (const fav of typedData.favoriteFilms || []) {
        let matched = false;
        if (fav.name) {
          const key = generateSlug(fav.name, fav.year);
          const existing = consolidated.get(key);
          if (existing) {
            existing.isFavorite = true;
            matched = true;
          }
        }
        if (!matched && fav.uri) {
          for (const item of consolidated.values()) {
            if (item.letterboxdUri && item.letterboxdUri.includes(fav.uri)) {
              item.isFavorite = true;
              break;
            }
          }
        }
      }

      // Ensure profile row exists in database before inserting foreign-key dependent records
      const profile = await ensureUserProfile(supabase, user);
      if (!profile) {
        return NextResponse.json(
          { error: "Could not initialize user profile in database. Please run the self-healing migration." },
          { status: 500 }
        );
      }

      let actualWatchlistStored = 0;
      let actualRatingsStored = 0;
      let actualReviewsStored = 0;
      let actualFailures = 0;
      const dbErrors: string[] = [];

      // Merge by stable identity before writing. This prevents a manual record
      // with richer metadata from being duplicated by a Letterboxd slug.
      const { data: existingLibraryRows, error: existingLibraryError } = await supabase
        .from("user_library_items")
        .select("*")
        .eq("user_id", user.id);
      if (existingLibraryError) {
        dbErrors.push(existingLibraryError.message);
      }

      const previousLetterboxdRows = ((existingLibraryRows || []) as ExistingLibraryRow[]).filter(
        (r) => r.import_source === "letterboxd"
      );

      // Enforce one-import-at-a-time replacement workflow
      if (previousLetterboxdRows.length > 0 && !replaceExisting) {
        return NextResponse.json(
          {
            requiresReplacement: true,
            existingCount: previousLetterboxdRows.length,
            message:
              "You already have a Letterboxd import. To import a new archive, your previous imported Letterboxd data must first be replaced.",
          },
          { status: 409 }
        );
      }

      // If replacing an existing Letterboxd import, remove ONLY Letterboxd-sourced rows
      // (manually added ratings, reviews, and library records are strictly preserved).
      const prevLetterboxdSnapshot = [...previousLetterboxdRows];
      if (replaceExisting && previousLetterboxdRows.length > 0) {
        const prevIds = previousLetterboxdRows.map((r) => r.media_id);
        await supabase
          .from("user_library_items")
          .delete()
          .eq("user_id", user.id)
          .eq("import_source", "letterboxd");

        for (let i = 0; i < prevIds.length; i += 100) {
          const sliceIds = prevIds.slice(i, i + 100);
          await supabase.from("watchlist_items").delete().eq("user_id", user.id).in("media_id", sliceIds);
          await supabase.from("user_ratings").delete().eq("user_id", user.id).in("media_id", sliceIds);
        }
      }

      const remainingLibraryRows = ((existingLibraryRows || []) as ExistingLibraryRow[]).filter(
        (r) => !(replaceExisting && r.import_source === "letterboxd")
      );

      const existingByIdentity = new Map<string, ExistingLibraryRow>();
      for (const existing of remainingLibraryRows) {
        existingByIdentity.set(existing.media_id, existing);
        existingByIdentity.set(
          `${normalizeTitle(existing.title)}:${existing.release_year || ""}:${existing.media_type}`,
          existing
        );
        if (existing.tmdb_id) {
          existingByIdentity.set(`tmdb:${existing.tmdb_id}:${existing.media_type}`, existing);
        }
      }

      const enrichedRows = await Promise.all(
        Array.from(consolidated.values()).map(async (row) => {
          const identityKey = `${normalizeTitle(row.title || "")}:${row.releaseYear || ""}:movie`;
          const existing =
            existingByIdentity.get(row.mediaId || "") ||
            existingByIdentity.get(identityKey) ||
            (row.tmdbId ? existingByIdentity.get(`tmdb:${row.tmdbId}:movie`) : undefined);

          let enriched = { ...row };
          let resolvedMediaType: "movie" | "tv" = existing?.media_type === "tv" ? "tv" : "movie";
          if (!existing && (!enriched.tmdbId || !enriched.posterPath)) {
            const matchRes = await resolveBestMediaMatch(enriched.title || "", enriched.releaseYear);
            if (matchRes.status === "matched" && matchRes.best) {
              const resolved = matchRes.best;
              resolvedMediaType = resolved.mediaType;
              enriched = {
                ...enriched,
                tmdbId: resolved.tmdbId,
                title: resolved.title || enriched.title,
                releaseYear: resolved.releaseYear || enriched.releaseYear,
                posterPath: resolved.posterPath || enriched.posterPath,
                backdropPath: resolved.backdropPath || enriched.backdropPath,
                genres: resolved.genres.length > 0 ? resolved.genres : enriched.genres,
                overview: resolved.overview || enriched.overview,
              };
            }
          }

          return {
            id: existing?.id || enriched.mediaId || "imported-item",
            userId: user.id,
            mediaId: existing?.media_id || enriched.mediaId || `letterboxd-${normalizeTitle(enriched.title || "untitled")}`,
            tmdbId: existing?.tmdb_id || enriched.tmdbId,
            mediaType: existing?.media_type || resolvedMediaType,
            title: existing?.title || enriched.title || "Untitled Film",
            releaseYear: existing?.release_year || enriched.releaseYear || undefined,
            posterPath: existing?.poster_path || enriched.posterPath || undefined,
            backdropPath: existing?.backdrop_path || enriched.backdropPath || undefined,
            genres: existing?.genres?.length ? existing.genres : enriched.genres || [],
            overview: existing?.overview || enriched.overview || undefined,
            isWatched: Boolean(
              existing?.is_watched ||
                enriched.isWatched ||
                (typeof enriched.rating === "number" && enriched.rating > 0) ||
                (typeof existing?.rating === "number" && existing.rating > 0) ||
                enriched.watchedDate ||
                existing?.watched_date
            ),
            isLiked: Boolean(existing?.is_liked || enriched.isLiked),
            isFavorite: Boolean(existing?.is_favorite || enriched.isFavorite),
            inWatchlist:
              Boolean(
                existing?.is_watched ||
                  enriched.isWatched ||
                  (typeof enriched.rating === "number" && enriched.rating > 0) ||
                  (typeof existing?.rating === "number" && existing.rating > 0) ||
                  enriched.watchedDate ||
                  existing?.watched_date
              )
                ? false
                : Boolean(existing?.in_watchlist || enriched.inWatchlist),
            rating:
              enriched.rating ??
              (existing?.rating === null || existing?.rating === undefined
                ? undefined
                : Number(existing.rating)),
            watchedDate: enriched.watchedDate || existing?.watched_date || undefined,
            rewatch: Boolean(existing?.rewatch || enriched.rewatch),
            reviewText: enriched.reviewText || existing?.review_text || undefined,
            letterboxdUri: enriched.letterboxdUri || existing?.letterboxd_uri || undefined,
            importSource:
              existing?.import_source === "manual" ||
              existing?.import_source === "tmdb" ||
              existing?.import_source === "letterboxd"
                ? existing.import_source
                : "letterboxd",
          } satisfies UserLibraryItem;
        })
      );
      const libraryItems: UserLibraryItem[] = enrichedRows;

      // 8. Dual-Path Storage: First attempt public.user_library_items
      const batchSize = 50;
      let libraryItemsStored = 0;
      for (let i = 0; i < libraryItems.length; i += batchSize) {
        const slice = libraryItems.slice(i, i + batchSize).map((item) => ({
          user_id: user.id,
          media_id: item.mediaId,
          tmdb_id: item.tmdbId || null,
          media_type: item.mediaType,
          title: item.title,
          release_year: item.releaseYear || null,
          poster_path: item.posterPath || null,
          backdrop_path: item.backdropPath || null,
          overview: item.overview || null,
          genres: item.genres,
          is_watched: item.isWatched,
          is_liked: item.isLiked,
          is_favorite: item.isFavorite,
          in_watchlist: item.inWatchlist,
          rating: item.rating || null,
          watched_date: item.watchedDate || null,
          rewatch: item.rewatch,
          review_text: item.reviewText || null,
          letterboxd_uri: item.letterboxdUri || null,
          import_source: "letterboxd",
          updated_at: new Date().toISOString(),
        }));

        const { error: insertErr } = await supabase
          .from("user_library_items")
          .upsert(slice, { onConflict: "user_id,media_id" });

        if (insertErr) {
          // user_library_items is an optional high-performance table; dual-path handles standard tables below
          break;
        } else {
          libraryItemsStored += slice.length;
        }
      }

      // 9. Dual-Path Storage: Ingest into active production tables (watchlist_items, user_ratings, reviews)
      // A. Watchlist (strictly future-watch items ONLY — never insert watched items into watchlist_items)
      const watchedImportedIds = libraryItems
        .filter((i) => i.isWatched)
        .map((i) => i.mediaId);
      for (let i = 0; i < watchedImportedIds.length; i += batchSize) {
        const sliceIds = watchedImportedIds.slice(i, i + batchSize);
        await supabase
          .from("watchlist_items")
          .delete()
          .eq("user_id", user.id)
          .in("media_id", sliceIds);
      }

      const watchlistRows = libraryItems
        .filter(
          (i) =>
            i.inWatchlist &&
            !i.isWatched &&
            !(typeof i.rating === "number" && i.rating > 0) &&
            !i.watchedDate
        )
        .map((item) => ({
          user_id: user.id,
          media_id: item.mediaId,
          status: "want_to_watch",
          priority: 2,
          added_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }));

      for (let i = 0; i < watchlistRows.length; i += batchSize) {
        const slice = watchlistRows.slice(i, i + batchSize);
        const { error: wlErr } = await supabase
          .from("watchlist_items")
          .upsert(slice, { onConflict: "user_id,media_id" });
        if (wlErr) {
          actualFailures += slice.length;
          dbErrors.push(wlErr.message);
          console.error("watchlist_items batch upsert error:", wlErr.message);
        } else {
          actualWatchlistStored += slice.length;
        }
      }

      // B. User Ratings (rounded to integer 1-5 for user_ratings table)
      const ratingRows = libraryItems
        .filter((i) => typeof i.rating === "number" && i.rating > 0)
        .map((item) => ({
          user_id: user.id,
          media_id: item.mediaId,
          rating: Math.min(5, Math.max(1, Math.round(item.rating as number))),
          rated_at: item.watchedDate ? new Date(item.watchedDate).toISOString() : new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }));

      for (let i = 0; i < ratingRows.length; i += batchSize) {
        const slice = ratingRows.slice(i, i + batchSize);
        const { error: rtErr } = await supabase
          .from("user_ratings")
          .upsert(slice, { onConflict: "user_id,media_id" });
        if (rtErr) {
          actualFailures += slice.length;
          dbErrors.push(rtErr.message);
          console.error("user_ratings batch upsert error:", rtErr.message);
        } else {
          actualRatingsStored += slice.length;
        }
      }

      // C. Reviews (ingest new reviews, avoiding duplicates)
      const reviewCandidates = libraryItems.filter(
        (i) => i.reviewText && i.reviewText.trim().length >= 3
      );
      if (reviewCandidates.length > 0) {
        const { data: existingRevData } = await supabase
          .from("reviews")
          .select("media_id")
          .eq("user_id", user.id);
        const existingMediaIds = new Set(
          (existingRevData || []).map((r: { media_id: string }) => r.media_id)
        );

        const newReviewRows = reviewCandidates
          .filter((item) => !existingMediaIds.has(item.mediaId))
          .map((item) => ({
            user_id: user.id,
            media_id: item.mediaId,
            rating: Math.min(5, Math.max(1, Math.round(item.rating || 5))),
            review_text: item.reviewText!.trim(),
            contains_spoilers: false,
            created_at: item.watchedDate ? new Date(item.watchedDate).toISOString() : new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }));

        for (let i = 0; i < newReviewRows.length; i += batchSize) {
          const slice = newReviewRows.slice(i, i + batchSize);
          const { error: revErr } = await supabase.from("reviews").insert(slice);
          if (revErr) {
            actualFailures += slice.length;
            dbErrors.push(revErr.message);
            console.error("reviews batch insert error:", revErr.message);
          } else {
            actualReviewsStored += slice.length;
          }
        }
      }

      // 10. Sync favorites to profiles table
      const favoriteIds = libraryItems.filter((i) => i.isFavorite).map((i) => i.mediaId);
      if (favoriteIds.length > 0) {
        await supabase
          .from("profiles")
          .update({ favorite_movie_ids: favoriteIds.slice(0, 5) })
          .eq("id", user.id);
      }

      // 11. Compute Central Taste Profile
      const tasteResult = CentralTasteEngine.compute(libraryItems);

      // 12. Persist to public.user_taste_profiles (if table exists)
      const { error: profileErr } = await supabase.from("user_taste_profiles").upsert(
        {
          user_id: user.id,
          archetype: tasteResult.archetype.title,
          archetype_description: tasteResult.archetype.description,
          traits: tasteResult.dominantTraits,
          top_genres: tasteResult.tasteProfile.topGenres,
          favorite_themes: tasteResult.topThemes,
          disliked_themes: tasteResult.tasteProfile.leastPreferredGenres,
          pacing_preference: tasteResult.tasteProfile.pacingPreference,
          confidence_score: tasteResult.tasteProfile.confidenceScore / 100,
          evidence_count: libraryItems.length,
          last_calculated_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

      if (profileErr) {
        console.warn("user_taste_profiles upsert notice:", profileErr.message);
      }

      const isOverallSuccess = (actualWatchlistStored > 0 || actualRatingsStored > 0 || libraryItemsStored > 0) && actualFailures === 0;

      // Safe rollback if replacement failed completely
      if (!isOverallSuccess && replaceExisting && prevLetterboxdSnapshot.length > 0 && libraryItemsStored === 0) {
        await supabase.from("user_library_items").upsert(prevLetterboxdSnapshot, {
          onConflict: "user_id,media_id",
        });
      }

      return NextResponse.json({
        success: isOverallSuccess,
        replacedExisting: Boolean(replaceExisting && prevLetterboxdSnapshot.length > 0),
        importedCount: libraryItemsStored > 0 ? libraryItemsStored : (actualWatchlistStored + actualRatingsStored),
        watchedCount: actualWatchlistStored,
        ratingsCount: actualRatingsStored,
        reviewsCount: actualReviewsStored,
        watchlistCount: libraryItems.filter((i) => i.inWatchlist).length,
        favoritesCount: libraryItems.filter((i) => i.isFavorite).length,
        failedCount: actualFailures,
        errors: dbErrors.length > 0 ? [...new Set(dbErrors)].slice(0, 3) : undefined,
        archetype: tasteResult.archetype,
        dominantTraits: tasteResult.dominantTraits,
        topGenres: tasteResult.tasteProfile.topGenres,
        tasteProfile: tasteResult.tasteProfile,
      });
      } finally {
        activeImportLocks.delete(user.id);
      }
    }

    return NextResponse.json({ error: "Unsupported content type." }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to parse Letterboxd archive.";
    console.error("Letterboxd Import Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
