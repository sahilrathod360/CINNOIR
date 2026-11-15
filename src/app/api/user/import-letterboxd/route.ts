import { NextRequest, NextResponse } from "next/server";
import { parseLetterboxdArchive, generateImportPreview, LetterboxdParsedData, LetterboxdRawRecord } from "@/services/letterboxdImport";
import { createClient } from "@/lib/supabase/server";
import { CentralTasteEngine, UserLibraryItem } from "@/services/centralTasteEngine";

function generateSlug(title: string, year?: number): string {
  const cleanTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return year ? `${cleanTitle}-${year}` : cleanTitle;
}

export async function POST(req: NextRequest) {
  try {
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
      const { action, parsedData } = body;

      if (action !== "confirm_import" || !parsedData) {
        return NextResponse.json({ error: "Invalid payload. Expected action: 'confirm_import' with parsedData." }, { status: 400 });
      }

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

      const libraryItems: UserLibraryItem[] = Array.from(consolidated.values()).map((row, idx) => ({
        id: `lib-${idx}`,
        userId: user.id,
        mediaId: row.mediaId || `letterboxd-${idx}`,
        tmdbId: row.tmdbId,
        mediaType: "movie",
        title: row.title || "Untitled Film",
        releaseYear: row.releaseYear,
        posterPath: row.posterPath,
        backdropPath: row.backdropPath,
        genres: row.genres || [],
        overview: row.overview,
        isWatched: Boolean(row.isWatched),
        isLiked: Boolean(row.isLiked),
        isFavorite: Boolean(row.isFavorite),
        inWatchlist: Boolean(row.inWatchlist),
        rating: row.rating,
        watchedDate: row.watchedDate,
        rewatch: Boolean(row.rewatch),
        reviewText: row.reviewText,
        letterboxdUri: row.letterboxdUri,
        importSource: "letterboxd",
      }));

      // 8. Persist to public.user_library_items (in batches of 50)
      const batchSize = 50;
      for (let i = 0; i < libraryItems.length; i += batchSize) {
        const slice = libraryItems.slice(i, i + batchSize).map((item) => ({
          user_id: user.id,
          media_id: item.mediaId,
          tmdb_id: item.tmdbId || null,
          media_type: item.mediaType,
          title: item.title,
          release_year: item.releaseYear || null,
          poster_path: item.posterPath || null,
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
          console.warn("user_library_items batch upsert notice:", insertErr.message);
          // If table not in cache, break early to avoid spamming
          break;
        }
      }

      // 9. Sync favorites to profiles table
      const favoriteIds = libraryItems.filter((i) => i.isFavorite).map((i) => i.mediaId);
      if (favoriteIds.length > 0) {
        await supabase
          .from("profiles")
          .update({ favorite_movie_ids: favoriteIds.slice(0, 5) })
          .eq("id", user.id);
      }

      // 10. Compute Central Taste Profile
      const tasteResult = CentralTasteEngine.compute(libraryItems);

      // 11. Persist to public.user_taste_profiles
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

      return NextResponse.json({
        success: true,
        importedCount: libraryItems.length,
        watchedCount: libraryItems.filter((i) => i.isWatched).length,
        ratingsCount: libraryItems.filter((i) => i.rating).length,
        reviewsCount: libraryItems.filter((i) => i.reviewText).length,
        watchlistCount: libraryItems.filter((i) => i.inWatchlist).length,
        favoritesCount: libraryItems.filter((i) => i.isFavorite).length,
        archetype: tasteResult.archetype,
        dominantTraits: tasteResult.dominantTraits,
        topGenres: tasteResult.tasteProfile.topGenres,
        tasteProfile: tasteResult.tasteProfile,
      });
    }

    return NextResponse.json({ error: "Unsupported content type." }, { status: 400 });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to parse Letterboxd archive.";
    console.error("Letterboxd Import Error:", err);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
