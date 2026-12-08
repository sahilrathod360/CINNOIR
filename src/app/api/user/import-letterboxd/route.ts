import { NextRequest, NextResponse } from "next/server";
import {
  parseLetterboxdArchive,
  generateImportPreview,
  LetterboxdParsedData,
} from "@/services/letterboxdImport";
import { createClient } from "@/lib/supabase/server";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/api-headers";
import { checkRateLimit } from "@/lib/rateLimit";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import {
  ExistingLibraryRow,
  LetterboxdImportError,
  prepareLetterboxdReplacementDataset,
} from "@/services/letterboxdReplacement";

const activeImportLocks = new Set<string>();
// Watchlist items created by import strictly use status: "want_to_watch" (enforced in DB RPC too)
const IMPORTED_WATCHLIST_STATUS = "want_to_watch" as const;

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
        return NextResponse.json(
          { error: "No file provided. Please upload a Letterboxd export ZIP or CSV." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      if (file.size > 25 * 1024 * 1024) {
        return NextResponse.json(
          { error: "File exceeds 25MB size limit." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      const buffer = await file.arrayBuffer();
      const parsedData: LetterboxdParsedData = await parseLetterboxdArchive(buffer);
      const preview = generateImportPreview(parsedData);

      return NextResponse.json(
        {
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
        },
        { headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    // B. Confirm and atomically persist import (application/json)
    if (contentType.includes("application/json")) {
      const body = await req.json().catch(() => null);
      if (!body || typeof body !== "object") {
        return NextResponse.json(
          { error: "Invalid JSON payload." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      const { action, parsedData, replaceExisting = false } = body as {
        action?: string;
        parsedData?: LetterboxdParsedData;
        replaceExisting?: boolean;
      };

      if (action !== "confirm_import" || !parsedData) {
        return NextResponse.json(
          { error: "Invalid payload. Expected action: 'confirm_import' with parsedData." },
          { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }

      if (activeImportLocks.has(user.id)) {
        return NextResponse.json(
          {
            error:
              "An import is already in progress for your account. Please wait for it to finish.",
          },
          { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
        );
      }
      activeImportLocks.add(user.id);

      try {
        // Ensure profile row exists before any FK-dependent RPC writes
        const profile = await ensureUserProfile(supabase, user);
        if (!profile) {
          return NextResponse.json(
            {
              error:
                "Could not initialize user profile in database. Please apply the latest migrations.",
            },
            { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }

        // Read existing library state BEFORE any mutation or identity resolution
        const { data: existingLibraryRows, error: existingLibraryError } = await supabase
          .from("user_library_items")
          .select("*")
          .eq("user_id", user.id);

        if (existingLibraryError) {
          return NextResponse.json(
            { error: `Could not read existing library: ${existingLibraryError.message}` },
            { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }

        // Stage 1-4: Parse, validate, check replacement lock, resolve TMDB identities,
        // and prepare complete replacement dataset BEFORE touching any existing rows.
        const prepared = await prepareLetterboxdReplacementDataset({
          userId: user.id,
          typedData: parsedData,
          existingLibraryRows: (existingLibraryRows || []) as ExistingLibraryRow[],
          replaceExisting: Boolean(replaceExisting),
          signal: req.signal,
        });

        if (prepared.requiresReplacement) {
          return NextResponse.json(
            {
              requiresReplacement: true,
              existingCount: prepared.existingCount,
              message:
                "You already have a Letterboxd import. Confirm replacement to atomically replace your previous Letterboxd records while preserving manually added items.",
            },
            { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }

        // Stage 5: Execute single atomic PostgreSQL transaction via RPC.
        // Any database error rolls back all deletes and inserts cleanly.
        const { data: rpcResult, error: rpcError } = await supabase.rpc(
          "replace_letterboxd_import",
          prepared.rpcPayload
        );

        if (rpcError) {
          const isReplacementError = rpcError.message?.includes("REPLACEMENT_REQUIRED");
          if (isReplacementError) {
            return NextResponse.json(
              {
                requiresReplacement: true,
                message:
                  "You already have a Letterboxd import. Confirm replacement to proceed.",
              },
              { status: 409, headers: PRIVATE_NO_STORE_HEADERS }
            );
          }

          console.error("Atomic Letterboxd RPC failed (rolled back):", rpcError.message);
          return NextResponse.json(
            {
              error:
                "Database transaction failed during import. Your existing library was preserved intact.",
              detail: rpcError.message,
            },
            { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }

        const summary = (rpcResult || {}) as {
          replaced_existing?: boolean;
          library_stored?: number;
          watchlist_stored?: number;
          ratings_stored?: number;
          reviews_stored?: number;
        };

        return NextResponse.json(
          {
            success: true,
            watchlistStatus: IMPORTED_WATCHLIST_STATUS,
            replacedExisting: Boolean(
              summary.replaced_existing ?? prepared.replacedExisting
            ),
            importedCount:
              summary.library_stored ?? prepared.rpcPayload.p_library_items.length,
            watchedCount: prepared.libraryItems.filter((i) => i.isWatched).length,
            ratingsCount:
              summary.ratings_stored ?? prepared.rpcPayload.p_rating_items.length,
            reviewsCount:
              summary.reviews_stored ?? prepared.rpcPayload.p_review_items.length,
            watchlistCount:
              summary.watchlist_stored ?? prepared.rpcPayload.p_watchlist_items.length,
            favoritesCount: prepared.libraryItems.filter((i) => i.isFavorite).length,
            preservedManualCount: prepared.preservedManualCount,
            resolvedCount: prepared.resolvedCount,
            ambiguousCount: prepared.ambiguousTitles.length,
            unresolvedCount: prepared.unresolvedTitles.length,
            ambiguousTitles: prepared.ambiguousTitles.slice(0, 20),
            unresolvedTitles: prepared.unresolvedTitles.slice(0, 20),
            archetype: prepared.tasteResult.archetype,
            dominantTraits: prepared.tasteResult.dominantTraits,
            topGenres: prepared.tasteResult.tasteProfile.topGenres,
            tasteProfile: prepared.tasteResult.tasteProfile,
          },
          { headers: PRIVATE_NO_STORE_HEADERS }
        );
      } catch (err: unknown) {
        if (err instanceof LetterboxdImportError) {
          return NextResponse.json(
            { error: err.message, code: err.code },
            { status: err.status, headers: PRIVATE_NO_STORE_HEADERS }
          );
        }
        throw err;
      } finally {
        activeImportLocks.delete(user.id);
      }
    }

    return NextResponse.json(
      { error: "Unsupported content type." },
      { status: 400, headers: PRIVATE_NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to parse Letterboxd archive.";
    console.error("Letterboxd Import Error:", err);
    return NextResponse.json(
      { error: message },
      { status: 500, headers: PRIVATE_NO_STORE_HEADERS }
    );
  }
}
