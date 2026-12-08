import { MediaType } from "@/types";

export interface CanonicalMediaIdentity {
  mediaType: MediaType;
  tmdbId?: number;
  imdbId?: string;
  normalizedTitle: string;
  releaseYear?: number;
  originalTitle?: string;
}

/**
 * Normalizes title strings by converting to lower case, removing diacritics/accents,
 * stripping common punctuation and symbols, and collapsing whitespace.
 */
export function normalizeTitle(title: string): string {
  if (!title) return "";
  return title
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // strip diacritics
    .replace(/^(the|a|an)\s+/i, "") // strip leading articles
    .replace(/[^\p{L}\p{N}\s]/gu, " ") // replace punctuation with spaces
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extract canonical identity keys from a media item.
 * Produces multiple keys for robust multi-index matching.
 */
export function getCanonicalKeys(item: {
  id?: string;
  tmdbId?: number;
  imdbId?: string;
  type?: MediaType;
  mediaType?: MediaType;
  title: string;
  originalTitle?: string;
  releaseYear?: number;
}): string[] {
  const keys: string[] = [];
  const type = item.type || item.mediaType || "movie";

  // 1. Primary TMDB Key
  if (item.tmdbId && item.tmdbId > 0) {
    keys.push(`tmdb:${type}:${item.tmdbId}`);
    keys.push(`tmdb:${item.tmdbId}`);
  }

  // 2. Direct string ID if format is tmdb-movie-123 or similar
  if (item.id) {
    keys.push(item.id.toLowerCase());
    const parsedTmdb = item.id.match(/^(?:(?:tmdb-)?(?:movie|tv)-|m-|t-)?(\d+)$/i);
    if (parsedTmdb) {
      keys.push(`tmdb:${type}:${Number(parsedTmdb[1])}`);
    }
  }

  // 3. IMDB ID Key
  if (item.imdbId && item.imdbId.trim().length > 0) {
    const cleanImdb = item.imdbId.trim().toLowerCase();
    keys.push(`imdb:${cleanImdb}`);
  }

  // 4. Normalized Title + Year Key
  const normTitle = normalizeTitle(item.title);
  if (normTitle) {
    if (item.releaseYear && item.releaseYear > 1800) {
      keys.push(`title_year:${type}:${normTitle}:${item.releaseYear}`);
      keys.push(`title_year:${normTitle}:${item.releaseYear}`);
    }
    keys.push(`title:${type}:${normTitle}`);
  }

  // 5. Normalized Original Title + Year Key (for non-English films e.g. Parasite / Gisaengchung)
  if (item.originalTitle) {
    const normOriginal = normalizeTitle(item.originalTitle);
    if (normOriginal && normOriginal !== normTitle) {
      if (item.releaseYear && item.releaseYear > 1800) {
        keys.push(`title_year:${type}:${normOriginal}:${item.releaseYear}`);
      }
    }
  }

  return Array.from(new Set(keys));
}

/**
 * Builds canonical identity representation from raw inputs (e.g. from Letterboxd CSV)
 */
export function buildCanonicalIdentity(
  title: string,
  releaseYear?: number,
  mediaType: MediaType = "movie",
  tmdbId?: number,
  imdbId?: string
): CanonicalMediaIdentity {
  return {
    mediaType,
    tmdbId,
    imdbId,
    normalizedTitle: normalizeTitle(title),
    releaseYear,
  };
}
