import { CentralTasteEngine, UserLibraryItem } from "@/services/centralTasteEngine";
import { normalizeTitle } from "@/services/canonicalMedia";
import { LetterboxdParsedData } from "@/services/letterboxdImport";
import { resolveBestMediaMatch } from "@/lib/supabase/libraryReconciler";

export interface ExistingLibraryRow {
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

export class LetterboxdImportError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "LetterboxdImportError";
    this.status = status;
    this.code = code;
  }
}

export function generateLetterboxdSlug(title: string, year?: number): string {
  const cleanTitle = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return year ? `${cleanTitle}-${year}` : cleanTitle;
}

export function consolidateLetterboxdParsedData(
  userId: string,
  typedData: LetterboxdParsedData
): Map<string, Partial<UserLibraryItem>> {
  if (!typedData || typeof typedData !== "object") {
    throw new LetterboxdImportError(
      "Invalid archive payload. Expected parsed Letterboxd data.",
      400,
      "INVALID_ARCHIVE"
    );
  }

  const arrays = [
    typedData.watched,
    typedData.ratings,
    typedData.diary,
    typedData.reviews,
    typedData.likedFilms,
    typedData.watchlist,
  ];
  const hasAnyArray = arrays.some((a) => Array.isArray(a));
  if (!hasAnyArray) {
    throw new LetterboxdImportError(
      "Invalid archive structure. No recognizable Letterboxd lists found.",
      400,
      "INVALID_ARCHIVE"
    );
  }

  const consolidated = new Map<string, Partial<UserLibraryItem>>();

  for (const item of typedData.watched || []) {
    if (!item?.name) continue;
    const key = generateLetterboxdSlug(item.name, item.year);
    consolidated.set(key, {
      userId,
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

  for (const item of typedData.ratings || []) {
    if (!item?.name) continue;
    const key = generateLetterboxdSlug(item.name, item.year);
    const existing = consolidated.get(key) || {
      userId,
      mediaId: `letterboxd-${key}`,
      mediaType: "movie" as const,
      title: item.name,
      releaseYear: item.year,
      isWatched: true,
      inWatchlist: false,
      genres: [],
      importSource: "letterboxd" as const,
    };
    existing.rating = item.rating;
    existing.isWatched = true;
    existing.inWatchlist = false;
    existing.letterboxdUri = existing.letterboxdUri || item.uri;
    consolidated.set(key, existing);
  }

  for (const item of typedData.diary || []) {
    if (!item?.name) continue;
    const key = generateLetterboxdSlug(item.name, item.year);
    const existing = consolidated.get(key) || {
      userId,
      mediaId: `letterboxd-${key}`,
      mediaType: "movie" as const,
      title: item.name,
      releaseYear: item.year,
      isWatched: true,
      inWatchlist: false,
      genres: [],
      importSource: "letterboxd" as const,
    };
    if (item.rating) existing.rating = item.rating;
    if (item.watchedDate) existing.watchedDate = item.watchedDate;
    if (item.rewatch) existing.rewatch = true;
    existing.isWatched = true;
    existing.inWatchlist = false;
    existing.letterboxdUri = existing.letterboxdUri || item.uri;
    consolidated.set(key, existing);
  }

  for (const item of typedData.reviews || []) {
    if (!item?.name) continue;
    const key = generateLetterboxdSlug(item.name, item.year);
    const existing = consolidated.get(key) || {
      userId,
      mediaId: `letterboxd-${key}`,
      mediaType: "movie" as const,
      title: item.name,
      releaseYear: item.year,
      isWatched: true,
      inWatchlist: false,
      genres: [],
      importSource: "letterboxd" as const,
    };
    existing.reviewText = item.review;
    if (item.rating) existing.rating = item.rating;
    existing.isWatched = true;
    existing.inWatchlist = false;
    existing.letterboxdUri = existing.letterboxdUri || item.uri;
    consolidated.set(key, existing);
  }

  for (const item of typedData.likedFilms || []) {
    if (!item?.name) continue;
    const key = generateLetterboxdSlug(item.name, item.year);
    const existing = consolidated.get(key) || {
      userId,
      mediaId: `letterboxd-${key}`,
      mediaType: "movie" as const,
      title: item.name,
      releaseYear: item.year,
      isWatched: true,
      inWatchlist: false,
      genres: [],
      importSource: "letterboxd" as const,
    };
    existing.isLiked = true;
    existing.letterboxdUri = existing.letterboxdUri || item.uri;
    consolidated.set(key, existing);
  }

  for (const item of typedData.watchlist || []) {
    if (!item?.name) continue;
    const key = generateLetterboxdSlug(item.name, item.year);
    const existing = consolidated.get(key);
    if (!existing || !existing.isWatched) {
      consolidated.set(key, {
        userId,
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

  for (const fav of typedData.favoriteFilms || []) {
    let matched = false;
    if (fav.name) {
      const key = generateLetterboxdSlug(fav.name, fav.year);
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

  if (consolidated.size === 0) {
    throw new LetterboxdImportError(
      "Archive contains 0 valid film entries. Existing data was not modified.",
      400,
      "EMPTY_ARCHIVE"
    );
  }

  return consolidated;
}

export interface PreparedLetterboxdDataset {
  requiresReplacement: false;
  replacedExisting: boolean;
  preservedManualCount: number;
  resolvedCount: number;
  ambiguousTitles: string[];
  unresolvedTitles: string[];
  libraryItems: UserLibraryItem[];
  rpcPayload: {
    p_replace_existing: boolean;
    p_library_items: Array<Record<string, unknown>>;
    p_watchlist_items: Array<Record<string, unknown>>;
    p_rating_items: Array<Record<string, unknown>>;
    p_review_items: Array<Record<string, unknown>>;
    p_favorite_ids: string[];
    p_taste_profile: Record<string, unknown>;
  };
  tasteResult: ReturnType<typeof CentralTasteEngine.compute>;
}

export type MediaMatcher = (
  title: string,
  year?: number
) => ReturnType<typeof resolveBestMediaMatch>;

export async function prepareLetterboxdReplacementDataset(params: {
  userId: string;
  typedData: LetterboxdParsedData;
  existingLibraryRows: ExistingLibraryRow[];
  replaceExisting: boolean;
  matcher?: MediaMatcher;
  signal?: AbortSignal;
}): Promise<
  | { requiresReplacement: true; existingCount: number }
  | PreparedLetterboxdDataset
> {
  const {
    userId,
    typedData,
    existingLibraryRows,
    replaceExisting,
    matcher = resolveBestMediaMatch,
    signal,
  } = params;

  // 1. Parse and validate complete dataset before any database work
  const consolidated = consolidateLetterboxdParsedData(userId, typedData);

  const previousLetterboxdRows = existingLibraryRows.filter(
    (r) => r.import_source === "letterboxd"
  );
  const manualRows = existingLibraryRows.filter(
    (r) => r.import_source !== "letterboxd"
  );

  if (previousLetterboxdRows.length > 0 && !replaceExisting) {
    return {
      requiresReplacement: true,
      existingCount: previousLetterboxdRows.length,
    };
  }

  // Index ONLY manually-added / TMDB rows so we preserve them cleanly without duplicating
  const manualByIdentity = new Map<string, ExistingLibraryRow>();
  for (const existing of manualRows) {
    manualByIdentity.set(existing.media_id, existing);
    manualByIdentity.set(
      `${normalizeTitle(existing.title)}:${existing.release_year || ""}:${existing.media_type}`,
      existing
    );
    if (existing.tmdb_id) {
      manualByIdentity.set(`tmdb:${existing.tmdb_id}:${existing.media_type}`, existing);
    }
  }

  // 2. Resolve media identities BEFORE any destructive DB operation (concurrency = 5)
  const itemsToPrepare = Array.from(consolidated.values());
  const libraryItems: UserLibraryItem[] = [];
  const ambiguousTitles: string[] = [];
  const unresolvedTitles: string[] = [];
  let resolvedCount = 0;
  let attemptedResolutions = 0;
  let providerFailures = 0;

  const CONCURRENCY = 5;
  for (let i = 0; i < itemsToPrepare.length; i += CONCURRENCY) {
    if (signal?.aborted) {
      throw new LetterboxdImportError(
        "Import aborted before database replacement; existing library is untouched.",
        499,
        "IMPORT_ABORTED"
      );
    }

    const batch = itemsToPrepare.slice(i, i + CONCURRENCY);
    const resolvedBatch = await Promise.all(
      batch.map(async (row) => {
        const identityKey = `${normalizeTitle(row.title || "")}:${row.releaseYear || ""}:movie`;
        const manualExisting =
          manualByIdentity.get(row.mediaId || "") ||
          manualByIdentity.get(identityKey) ||
          (row.tmdbId ? manualByIdentity.get(`tmdb:${row.tmdbId}:movie`) : undefined);

        let enriched = { ...row };
        let resolvedMediaType: "movie" | "tv" =
          manualExisting?.media_type === "tv" ? "tv" : "movie";

        if (!manualExisting && (!enriched.tmdbId || !enriched.posterPath)) {
          attemptedResolutions++;
          try {
            const matchRes = await matcher(enriched.title || "", enriched.releaseYear);
            if (matchRes.status === "matched" && matchRes.best) {
              const resolved = matchRes.best;
              resolvedMediaType = resolved.mediaType;
              resolvedCount++;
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
            } else if (matchRes.status === "ambiguous") {
              ambiguousTitles.push(
                enriched.releaseYear
                  ? `${enriched.title} (${enriched.releaseYear})`
                  : enriched.title || "Untitled"
              );
            } else {
              unresolvedTitles.push(
                enriched.releaseYear
                  ? `${enriched.title} (${enriched.releaseYear})`
                  : enriched.title || "Untitled"
              );
            }
          } catch {
            providerFailures++;
            unresolvedTitles.push(
              enriched.releaseYear
                ? `${enriched.title} (${enriched.releaseYear})`
                : enriched.title || "Untitled"
            );
          }
        }

        const canonicalMediaId =
          manualExisting?.media_id ||
          (enriched.tmdbId
            ? `tmdb-${resolvedMediaType}-${enriched.tmdbId}`
            : enriched.mediaId || `letterboxd-${normalizeTitle(enriched.title || "untitled")}`);

        const isWatched = Boolean(
          manualExisting?.is_watched ||
            enriched.isWatched ||
            (typeof enriched.rating === "number" && enriched.rating > 0) ||
            (typeof manualExisting?.rating === "number" && manualExisting.rating > 0) ||
            enriched.watchedDate ||
            manualExisting?.watched_date
        );

        return {
          id: manualExisting?.id || canonicalMediaId,
          userId,
          mediaId: canonicalMediaId,
          tmdbId: manualExisting?.tmdb_id || enriched.tmdbId,
          mediaType: manualExisting?.media_type || resolvedMediaType,
          title: manualExisting?.title || enriched.title || "Untitled Film",
          releaseYear: manualExisting?.release_year || enriched.releaseYear || undefined,
          posterPath: manualExisting?.poster_path || enriched.posterPath || undefined,
          backdropPath: manualExisting?.backdrop_path || enriched.backdropPath || undefined,
          genres: manualExisting?.genres?.length
            ? manualExisting.genres
            : enriched.genres || [],
          overview: manualExisting?.overview || enriched.overview || undefined,
          isWatched,
          isLiked: Boolean(manualExisting?.is_liked || enriched.isLiked),
          isFavorite: Boolean(manualExisting?.is_favorite || enriched.isFavorite),
          inWatchlist: isWatched
            ? false
            : Boolean(manualExisting?.in_watchlist || enriched.inWatchlist),
          rating:
            enriched.rating ??
            (manualExisting?.rating === null || manualExisting?.rating === undefined
              ? undefined
              : Number(manualExisting.rating)),
          watchedDate: enriched.watchedDate || manualExisting?.watched_date || undefined,
          rewatch: Boolean(manualExisting?.rewatch || enriched.rewatch),
          reviewText: enriched.reviewText || manualExisting?.review_text || undefined,
          letterboxdUri: enriched.letterboxdUri || manualExisting?.letterboxd_uri || undefined,
          importSource:
            manualExisting?.import_source === "manual" ||
            manualExisting?.import_source === "tmdb"
              ? manualExisting.import_source
              : "letterboxd",
        } satisfies UserLibraryItem;
      })
    );
    libraryItems.push(...resolvedBatch);
  }

  if (signal?.aborted) {
    throw new LetterboxdImportError(
      "Import aborted before database replacement; existing library is untouched.",
      499,
      "IMPORT_ABORTED"
    );
  }

  if (attemptedResolutions > 0 && providerFailures === attemptedResolutions) {
    throw new LetterboxdImportError(
      "Media metadata provider failed during identity resolution. Existing library was not modified.",
      503,
      "PROVIDER_FAILURE"
    );
  }

  // Deduplicate prepared libraryItems by mediaId (keep richest entry if two rows resolved to same TMDB ID)
  const dedupedLibraryMap = new Map<string, UserLibraryItem>();
  for (const item of libraryItems) {
    const prev = dedupedLibraryMap.get(item.mediaId);
    if (!prev) {
      dedupedLibraryMap.set(item.mediaId, item);
    } else {
      dedupedLibraryMap.set(item.mediaId, {
        ...prev,
        isWatched: prev.isWatched || item.isWatched,
        isLiked: prev.isLiked || item.isLiked,
        isFavorite: prev.isFavorite || item.isFavorite,
        inWatchlist: (prev.isWatched || item.isWatched) ? false : (prev.inWatchlist || item.inWatchlist),
        rating: item.rating ?? prev.rating,
        watchedDate: item.watchedDate || prev.watchedDate,
        reviewText: item.reviewText || prev.reviewText,
        rewatch: prev.rewatch || item.rewatch,
      });
    }
  }
  const finalLibraryItems = Array.from(dedupedLibraryMap.values());

  // Only pass Letterboxd-owned rows to the atomic replacement RPC;
  // manual rows stay untouched in Supabase.
  const letterboxdOwnedItems = finalLibraryItems.filter(
    (i) => i.importSource === "letterboxd"
  );
  if (letterboxdOwnedItems.length === 0) {
    throw new LetterboxdImportError(
      "Every title in this archive is already protected by a manual library record. No changes were made.",
      409,
      "NO_REPLACEABLE_ITEMS"
    );
  }

  const p_library_items = letterboxdOwnedItems.map((item) => ({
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
  }));

  const p_watchlist_items = letterboxdOwnedItems
    .filter(
      (i) =>
        i.inWatchlist &&
        !i.isWatched &&
        !(typeof i.rating === "number" && i.rating > 0) &&
        !i.watchedDate
    )
    .map((item) => ({
      media_id: item.mediaId,
    }));

  const p_rating_items = letterboxdOwnedItems
    .filter((i) => typeof i.rating === "number" && i.rating > 0)
    .map((item) => ({
      media_id: item.mediaId,
      rating: item.rating,
      rated_at: item.watchedDate
        ? new Date(item.watchedDate).toISOString()
        : new Date().toISOString(),
    }));

  const p_review_items = letterboxdOwnedItems
    .filter((i) => i.reviewText && i.reviewText.trim().length >= 3)
    .map((item) => ({
      media_id: item.mediaId,
      rating: item.rating ?? 5,
      review_text: item.reviewText!.trim(),
      created_at: item.watchedDate
        ? new Date(item.watchedDate).toISOString()
        : new Date().toISOString(),
    }));

  const p_favorite_ids = finalLibraryItems
    .filter((i) => i.isFavorite)
    .map((i) => i.mediaId)
    .slice(0, 5);

  const tasteResult = CentralTasteEngine.compute(finalLibraryItems);

  const p_taste_profile = {
    archetype: tasteResult.archetype.title,
    archetype_description: tasteResult.archetype.description,
    traits: tasteResult.dominantTraits,
    top_genres: tasteResult.tasteProfile.topGenres,
    favorite_themes: tasteResult.topThemes,
    disliked_themes: tasteResult.tasteProfile.leastPreferredGenres,
    pacing_preference: tasteResult.tasteProfile.pacingPreference,
    confidence_score: Number((tasteResult.tasteProfile.confidenceScore / 100).toFixed(2)),
    evidence_count: finalLibraryItems.length,
  };

  return {
    requiresReplacement: false,
    replacedExisting: Boolean(replaceExisting && previousLetterboxdRows.length > 0),
    preservedManualCount: manualRows.length,
    resolvedCount,
    ambiguousTitles,
    unresolvedTitles,
    libraryItems: finalLibraryItems,
    rpcPayload: {
      p_replace_existing: Boolean(replaceExisting),
      p_library_items,
      p_watchlist_items,
      p_rating_items,
      p_review_items,
      p_favorite_ids,
      p_taste_profile,
    },
    tasteResult,
  };
}
