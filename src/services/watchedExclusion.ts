import { MediaItem, MediaType } from "@/types";
import { getCanonicalKeys, normalizeTitle } from "./canonicalMedia";

interface WatchedTitle {
  title: string;
  year?: number;
  tmdbId?: number;
  imdbId?: string;
  mediaType?: MediaType;
}

export interface UserViewingHistory {
  // Flat string IDs
  watchedMediaIds?: string[];
  ratedMediaIds?: string[];
  reviewedMediaIds?: string[];
  trackedWatchedMovieIds?: string[];
  trackedShowIds?: string[];
  watchlistWatchedIds?: string[];
  journalWatchedIds?: string[];
  letterboxdWatchedTitles?: WatchedTitle[];
  feedbackExcludedIds?: string[];

  // Structured history objects from UI/Store
  ratings?: Array<{ mediaId: string; rating?: number; ratedAt?: string }>;
  tracker?: Array<{ mediaId: string; mediaType?: MediaType; isWatched?: boolean }>;
  watchlist?: Array<{ mediaId: string; status?: string }>;
  reviews?: Array<{ mediaId: string; rating?: number; content?: string }>;
  letterboxdWatched?: WatchedTitle[];
  feedbackAlreadyWatched?: string[];
}

export class WatchedExclusionEngine {
  private excludedKeys: Set<string>;
  private excludedTmdbIds: Set<number>;
  private excludedImdbIds: Set<string>;
  private excludedTitleYears: Set<string>;

  constructor(history?: UserViewingHistory) {
    this.excludedKeys = new Set<string>();
    this.excludedTmdbIds = new Set<number>();
    this.excludedImdbIds = new Set<string>();
    this.excludedTitleYears = new Set<string>();

    if (history) {
      this.ingestHistory(history);
    }
  }

  /**
   * Ingest all sources of viewing history into the multi-index exclusion sets.
   */
  public ingestHistory(history: UserViewingHistory): void {
    // 1. Direct ID collections (flat and structured)
    const rawIds: string[] = [];
    if (history.watchedMediaIds) rawIds.push(...history.watchedMediaIds);
    if (history.ratedMediaIds) rawIds.push(...history.ratedMediaIds);
    if (history.reviewedMediaIds) rawIds.push(...history.reviewedMediaIds);
    if (history.trackedWatchedMovieIds) rawIds.push(...history.trackedWatchedMovieIds);
    if (history.trackedShowIds) rawIds.push(...history.trackedShowIds);
    if (history.watchlistWatchedIds) rawIds.push(...history.watchlistWatchedIds);
    if (history.journalWatchedIds) rawIds.push(...history.journalWatchedIds);
    if (history.feedbackExcludedIds) rawIds.push(...history.feedbackExcludedIds);

    // From structured objects
    if (history.ratings) {
      history.ratings.forEach((r) => {
        if (r?.mediaId) rawIds.push(r.mediaId);
      });
    }
    if (history.tracker) {
      history.tracker.forEach((t) => {
        if (t?.mediaId && t.isWatched !== false) rawIds.push(t.mediaId);
      });
    }
    if (history.watchlist) {
      history.watchlist.forEach((w) => {
        if (w?.mediaId && (w.status === "watched" || w.status === "completed")) {
          rawIds.push(w.mediaId);
        }
      });
    }
    if (history.reviews) {
      history.reviews.forEach((rv) => {
        if (rv?.mediaId) rawIds.push(rv.mediaId);
      });
    }
    if (history.feedbackAlreadyWatched) {
      rawIds.push(...history.feedbackAlreadyWatched);
    }

    for (const id of rawIds) {
      if (!id) continue;
      const cleanId = String(id).toLowerCase().trim();
      this.excludedKeys.add(cleanId);

      // If ID has numeric TMDB format e.g. "tmdb-movie-550", "tmdb-tv-84105", or "550"
      const numMatch = cleanId.match(/^(?:(?:tmdb-)?(?:movie|tv)-|m-|t-)?(\d+)$/);
      if (numMatch) {
        const tmdbNum = Number(numMatch[1]);
        if (tmdbNum > 0) {
          if (cleanId.startsWith("tmdb-tv-") || cleanId.startsWith("tv-") || cleanId.startsWith("t-")) {
            this.excludedKeys.add(`tmdb:tv:${tmdbNum}`);
          } else if (cleanId.startsWith("tmdb-movie-") || cleanId.startsWith("movie-") || cleanId.startsWith("m-")) {
            this.excludedKeys.add(`tmdb:movie:${tmdbNum}`);
          } else {
            this.excludedTmdbIds.add(tmdbNum);
            this.excludedKeys.add(`tmdb:${tmdbNum}`);
          }
        }
      }
    }

    // 2. Letterboxd imported watched history (title + year + optional IDs)
    const lbItems = [
      ...(history.letterboxdWatchedTitles || []),
      ...(history.letterboxdWatched || []),
    ];

    for (const item of lbItems) {
      if (!item) continue;
      if (item.mediaType) {
        if (item.tmdbId && item.tmdbId > 0) {
          this.excludedKeys.add(`tmdb:${item.mediaType}:${item.tmdbId}`);
        } else {
          const title = normalizeTitle(item.title);
          if (title) {
            if (item.year && item.year > 1800) {
              for (const year of [item.year - 1, item.year, item.year + 1]) {
                this.excludedKeys.add(`title_year:${item.mediaType}:${title}:${year}`);
              }
            } else {
              this.excludedKeys.add(`title:${item.mediaType}:${title}`);
            }
          }
        }
        if (item.imdbId) this.excludedKeys.add(`imdb:${item.imdbId.toLowerCase().trim()}`);
        continue;
      }
      if (item.tmdbId && item.tmdbId > 0) {
        this.excludedTmdbIds.add(item.tmdbId);
        this.excludedKeys.add(`tmdb:${item.tmdbId}`);
        this.excludedKeys.add(`tmdb:movie:${item.tmdbId}`);
        this.excludedKeys.add(`tmdb:tv:${item.tmdbId}`);
      }
      if (item.imdbId) {
        this.excludedImdbIds.add(item.imdbId.toLowerCase().trim());
        this.excludedKeys.add(`imdb:${item.imdbId.toLowerCase().trim()}`);
      }
      if (item.title) {
        const normTitle = normalizeTitle(item.title);
        if (normTitle) {
          if (item.year && item.year > 1800) {
            this.excludedTitleYears.add(`title_year:${normTitle}:${item.year}`);
            this.excludedTitleYears.add(`title_year:movie:${normTitle}:${item.year}`);
            this.excludedTitleYears.add(`title_year:tv:${normTitle}:${item.year}`);
            // Also tolerate ±1 year release window discrepancies
            this.excludedTitleYears.add(`title_year:${normTitle}:${item.year - 1}`);
            this.excludedTitleYears.add(`title_year:${normTitle}:${item.year + 1}`);
          }
          this.excludedKeys.add(`title:${normTitle}`);
          this.excludedKeys.add(`title:movie:${normTitle}`);
          this.excludedKeys.add(`title:tv:${normTitle}`);
        }
      }
    }
  }

  /**
   * Manually add a watched media item (e.g. on "Already Watched" feedback action)
   */
  public addWatchedItem(item: {
    id?: string;
    tmdbId?: number;
    imdbId?: string;
    type?: MediaType;
    mediaType?: MediaType;
    title: string;
    originalTitle?: string;
    releaseYear?: number;
  }): void {
    const mediaType = item.type || item.mediaType;
    const keys = getCanonicalKeys(item);
    for (const k of keys) {
      if (mediaType && k === `tmdb:${item.tmdbId}`) continue;
      if (mediaType && k.startsWith("title_year:") && !k.startsWith(`title_year:${mediaType}:`)) continue;
      this.excludedKeys.add(k);
    }
    if (!mediaType && item.tmdbId && item.tmdbId > 0) {
      this.excludedTmdbIds.add(item.tmdbId);
    }
    if (item.imdbId) {
      this.excludedImdbIds.add(item.imdbId.toLowerCase().trim());
    }
    const norm = normalizeTitle(item.title);
    if (!mediaType && norm && item.releaseYear) {
      this.excludedTitleYears.add(`title_year:${norm}:${item.releaseYear}`);
    }
  }

  /**
   * Strict check: Is this title already watched?
   * Evaluates against multiple canonical keys and indices.
   */
  public isWatched(candidate: {
    id?: string;
    tmdbId?: number;
    imdbId?: string;
    type?: MediaType;
    mediaType?: MediaType;
    title: string;
    originalTitle?: string;
    releaseYear?: number;
    releaseDate?: string;
  }): boolean {
    // Check 1: Typed TMDB ID match (never collide movie and TV numeric IDs)
    const candidateType = candidate.type || candidate.mediaType;
    if (candidate.tmdbId) {
      if (candidateType && this.excludedKeys.has(`tmdb:${candidateType}:${candidate.tmdbId}`)) {
        return true;
      }
      if (!candidateType && this.excludedTmdbIds.has(candidate.tmdbId)) {
        return true;
      }
      if (this.excludedTmdbIds.has(candidate.tmdbId) && this.excludedKeys.has(`tmdb:${candidate.tmdbId}`)) {
        return true;
      }
    }

    // Check 2: Direct string ID match
    if (candidate.id && this.excludedKeys.has(candidate.id.toLowerCase())) {
      return true;
    }

    // Check 3: IMDB ID match
    if (candidate.imdbId && this.excludedImdbIds.has(candidate.imdbId.toLowerCase().trim())) {
      return true;
    }

    // Check 4: Title + Year exact and tolerance match
    const normTitle = normalizeTitle(candidate.title);
    const year =
      candidate.releaseYear ||
      (candidate.releaseDate ? parseInt(candidate.releaseDate.slice(0, 4), 10) : undefined);

    if (normTitle && year) {
      const tyKey = `title_year:${normTitle}:${year}`;
      if (this.excludedTitleYears.has(tyKey)) {
        return true;
      }
    }

    if (normTitle && this.excludedKeys.has(`title:${normTitle}`)) {
      return true;
    }

    // Check 5: Canonical key intersection
    const candidateKeys = getCanonicalKeys({
      ...candidate,
      releaseYear: year,
    });
    for (const key of candidateKeys) {
      if (this.excludedKeys.has(key)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Filter candidate list, strictly removing watched titles unless rewatchMode is explicitly true.
   */
  public filterCandidates<T extends MediaItem>(candidates: T[], rewatchMode: boolean = false): T[] {
    if (rewatchMode) {
      // In rewatch mode: return only titles that WERE watched
      return candidates.filter((item) => this.isWatched(item));
    }
    // Normal mode: strictly exclude any watched title
    return candidates.filter((item) => !this.isWatched(item));
  }

  public getStats(): {
    excludedKeysCount: number;
    excludedTmdbIdsCount: number;
    excludedTitleYearsCount: number;
  } {
    return {
      excludedKeysCount: this.excludedKeys.size,
      excludedTmdbIdsCount: this.excludedTmdbIds.size,
      excludedTitleYearsCount: this.excludedTitleYears.size,
    };
  }
}
