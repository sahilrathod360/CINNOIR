const LEGACY_ID_TO_TMDB: Record<string, number> = {
  "m-1": 11324,
  "m-2": 550,
  "m-11": 934051,
  "m-13": 1003596, // Avengers: Doomsday
  "tv-1": 1396,
  "tv-2": 70523,
};

export type CanonicalMediaType = "movie" | "tv";

export interface CanonicalMediaIdentity {
  canonicalKey: string;
  provider: "tmdb" | "letterboxd" | "custom";
  mediaType: CanonicalMediaType;
  tmdbId: number | null;
}

/**
 * Infers media type from a canonical or prefixed mediaId (`tmdb-tv-123`, `tmdb-movie-123`, `tv-123`, `movie-123`).
 * Explicit prefix in `mediaId` ALWAYS wins over a default fallback so TV shows never silently resolve as movies.
 */
export function inferMediaTypeFromId(
  mediaId: string | null | undefined,
  explicitType?: CanonicalMediaType | null
): CanonicalMediaType | null {
  const raw = String(mediaId || "").trim().toLowerCase();
  if (/^(?:tmdb-tv-|tv-|t-)/.test(raw)) return "tv";
  if (/^(?:tmdb-movie-|movie-|m-)/.test(raw)) return "movie";
  if (explicitType === "tv" || explicitType === "movie") return explicitType;
  return null;
}

export function extractTmdbIdFromMediaId(mediaId: string | null | undefined): number | null {
  const raw = String(mediaId || "").trim();
  if (!raw) return null;
  const legacyId = Object.hasOwn(LEGACY_ID_TO_TMDB, raw.toLowerCase()) ? LEGACY_ID_TO_TMDB[raw.toLowerCase()] : undefined;
  if (legacyId) return legacyId;
  const prefixed = raw.match(/^(?:tmdb-(?:movie|tv)-|(?:movie|tv)-|m-|t-)(\d+)$/i);
  if (prefixed) {
    const n = Number(prefixed[1]);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  const routeSlug = raw.match(/^(\d+)-[^/]+$/);
  if (routeSlug) {
    const n = Number(routeSlug[1]);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  return null;
}

/** A comparison key for records whose provider and media type may be missing. */
export function mediaMatchKey(
  mediaId: string,
  mediaType?: CanonicalMediaType | null,
  tmdbId?: number | null
): string {
  const type = inferMediaTypeFromId(mediaId, mediaType);
  const identity = resolveCanonicalMediaIdentity(mediaId, type, tmdbId);
  if (type && identity.tmdbId) return `tmdb-${type}-${identity.tmdbId}`;
  return `${identity.provider}:${type ?? "unknown"}:${mediaId.trim()}`;
}

export function normalizeMediaMatchTitle(title: string): string {
  return title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

/** Require a unique title/year match across provider media types. */
export function exactCatalogueMatches<T extends {
  title: string;
  originalTitle?: string;
  releaseYear?: number | null;
  tmdbId: number;
  mediaType: CanonicalMediaType;
}>(title: string, year: number | null | undefined, candidates: T[]): T[] {
  const query = normalizeMediaMatchTitle(title);
  if (!query) return [];
  const matches = candidates.filter((candidate) =>
    (!year || candidate.releaseYear === year) &&
    [candidate.title, candidate.originalTitle ?? ""].some((name) => normalizeMediaMatchTitle(name) === query)
  );
  return [...new Map(matches.map((candidate) => [
    mediaMatchKey(String(candidate.tmdbId), candidate.mediaType),
    candidate,
  ])).values()];
}

export function resolveCanonicalMediaIdentity(
  mediaId: string,
  explicitType?: CanonicalMediaType | null,
  explicitTmdbId?: number | null
): CanonicalMediaIdentity {
  const inferred = inferMediaTypeFromId(mediaId, explicitType);
  const mediaType: CanonicalMediaType = inferred || "movie";
  const tmdbId =
    explicitTmdbId && Number.isSafeInteger(explicitTmdbId) && explicitTmdbId > 0
      ? explicitTmdbId
      : extractTmdbIdFromMediaId(mediaId);
  const provider: "tmdb" | "letterboxd" | "custom" = /^letterboxd-/i.test(mediaId.trim())
    ? "letterboxd"
    : tmdbId
    ? "tmdb"
    : "custom";
  const canonicalKey =
    provider === "tmdb" && tmdbId ? `tmdb-${mediaType}-${tmdbId}` : mediaId;

  return {
    canonicalKey,
    provider,
    mediaType,
    tmdbId,
  };
}

function toSlugYearKey(title?: string | null, year?: number | null): string | null {
  if (!title) return null;
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  if (!slug) return null;
  return year && Number.isFinite(year) ? `${slug}-${year}` : slug;
}

/**
 * Deduplicates favourite media IDs across provider formats (e.g. `letterboxd-oldboy-2003` and `tmdb-movie-670`)
 * without merging distinct remakes that have different release years. Prefers canonical `tmdb-*` IDs.
 */
export function dedupeCanonicalFavoriteIds(
  ids: string[],
  catalog: Record<string, { title?: string; releaseYear?: number; tmdbId?: number; type?: CanonicalMediaType } | undefined>,
  mediaType: CanonicalMediaType,
  limit = 4
): string[] {
  const result: string[] = [];
  const seenKeys = new Set<string>();

  for (const rawId of ids) {
    const id = String(rawId || "").trim();
    if (!id) continue;
    const item = catalog[id];
    const tmdbNum = item?.tmdbId || extractTmdbIdFromMediaId(id);
    const preferredId = tmdbNum ? `tmdb-${mediaType}-${tmdbNum}` : id;
    const preferredItem = catalog[preferredId] || item;

    const tmdbKey = tmdbNum ? `tmdb:${mediaType}:${tmdbNum}` : null;
    const slugYear = id.toLowerCase().startsWith("letterboxd-")
      ? id.toLowerCase().replace(/^letterboxd-/, "")
      : toSlugYearKey(preferredItem?.title, preferredItem?.releaseYear);
    const slugKey = slugYear ? `slug:${mediaType}:${slugYear}` : null;

    if ((tmdbKey && seenKeys.has(tmdbKey)) || (slugKey && seenKeys.has(slugKey))) {
      continue;
    }

    if (tmdbKey) seenKeys.add(tmdbKey);
    if (slugKey) seenKeys.add(slugKey);
    seenKeys.add(`raw:${id.toLowerCase()}`);

    // If a canonical tmdb-* ID is known in catalog for a letterboxd-* entry, upgrade it cleanly
    const finalId =
      tmdbNum && id.toLowerCase().startsWith("letterboxd-") ? `tmdb-${mediaType}-${tmdbNum}` : id;
    if (!result.includes(finalId)) {
      result.push(finalId);
    }
    if (result.length >= limit) break;
  }

  return result;
}
