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
