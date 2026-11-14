import { MediaItem, MediaType } from "@/types";
import { getCanonicalKeys, normalizeTitle } from "./canonicalMedia";

export interface UserViewingHistory {
  // Sets of IDs / Keys
  watchedMediaIds?: string[]; // direct IDs e.g. "m-1", "tmdb-movie-550"
  ratedMediaIds?: string[];
  reviewedMediaIds?: string[];
  trackedWatchedMovieIds?: string[];
  trackedShowIds?: string[]; // series where user watched episodes or has status 'watching'/'completed'
  watchlistWatchedIds?: string[]; // only watchlist entries with status 'watched' | 'completed'
  journalWatchedIds?: string[];
  letterboxdWatchedTitles?: Array<{ title: string; year?: number; tmdbId?: number; imdbId?: string }>;
  feedbackExcludedIds?: string[];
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
    // 1. Direct ID collections
    const directIdCollections = [
      history.watchedMediaIds,
      history.ratedMediaIds,
      history.reviewedMediaIds,
      history.trackedWatchedMovieIds,
      history.trackedShowIds,
      history.watchlistWatchedIds,
      history.journalWatchedIds,
      history.feedbackExcludedIds,
    ];

    for (const collection of directIdCollections) {
      if (!collection) continue;
      for (const id of collection) {
        if (!id) continue;
        const cleanId = String(id).toLowerCase().trim();
        this.excludedKeys.add(cleanId);

        // If ID has numeric TMDB format e.g. "tmdb-movie-550" or "550"
        const numMatch = cleanId.match(/\d+/);
        if (numMatch) {
          const tmdbNum = parseInt(numMatch[0], 10);
          if (tmdbNum > 0) {
            this.excludedTmdbIds.add(tmdbNum);
            this.excludedKeys.add(`tmdb:${tmdbNum}`);
            this.excludedKeys.add(`tmdb:movie:${tmdbNum}`);
            this.excludedKeys.add(`tmdb:tv:${tmdbNum}`);
          }
        }
      }
    }

    // 2. Letterboxd imported watched history (title + year + optional IDs)
    if (history.letterboxdWatchedTitles && Array.isArray(history.letterboxdWatchedTitles)) {
      for (const item of history.letterboxdWatchedTitles) {
        if (!item) continue;
        if (item.tmdbId && item.tmdbId > 0) {
          this.excludedTmdbIds.add(item.tmdbId);
          this.excludedKeys.add(`tmdb:${item.tmdbId}`);
          this.excludedKeys.add(`tmdb:movie:${item.tmdbId}`);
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
            }
            this.excludedKeys.add(`title:movie:${normTitle}`);
          }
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
    const keys = getCanonicalKeys(item);
    for (const k of keys) {
      this.excludedKeys.add(k);
    }
    if (item.tmdbId && item.tmdbId > 0) {
      this.excludedTmdbIds.add(item.tmdbId);
    }
    if (item.imdbId) {
      this.excludedImdbIds.add(item.imdbId.toLowerCase().trim());
    }
    const norm = normalizeTitle(item.title);
    if (norm && item.releaseYear) {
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
  }): boolean {
    // Check 1: TMDB ID direct match
    if (candidate.tmdbId && this.excludedTmdbIds.has(candidate.tmdbId)) {
      return true;
    }

    // Check 2: Direct string ID match
    if (candidate.id && this.excludedKeys.has(candidate.id.toLowerCase())) {
      return true;
    }

    // Check 3: IMDB ID match
    if (candidate.imdbId && this.excludedImdbIds.has(candidate.imdbId.toLowerCase().trim())) {
      return true;
    }

    // Check 4: Title + Year exact match
    const normTitle = normalizeTitle(candidate.title);
    if (normTitle && candidate.releaseYear) {
      const tyKey = `title_year:${normTitle}:${candidate.releaseYear}`;
      if (this.excludedTitleYears.has(tyKey)) {
        return true;
      }
    }

    // Check 5: Canonical key intersection
    const candidateKeys = getCanonicalKeys(candidate);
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
