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
  if (raw.startsWith("tmdb-tv-") || raw.startsWith("tv-")) return "tv";
  if (raw.startsWith("tmdb-movie-") || raw.startsWith("movie-")) return "movie";
  if (explicitType === "tv" || explicitType === "movie") return explicitType;
  return null;
}

export function extractTmdbIdFromMediaId(mediaId: string | null | undefined): number | null {
  const raw = String(mediaId || "").trim();
  if (!raw) return null;
  const prefixed = raw.match(/^(?:tmdb-(?:movie|tv)-|(?:movie|tv)-|m-|t-)(\d+)$/i);
  if (prefixed) {
    const n = Number(prefixed[1]);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  if (/^\d+$/.test(raw)) {
    const n = Number(raw);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  const trailing = raw.match(/-(\d+)$/);
  if (trailing) {
    const n = Number(trailing[1]);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }
  return null;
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
  const provider: "tmdb" | "letterboxd" | "custom" = mediaId.startsWith("letterboxd-")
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
