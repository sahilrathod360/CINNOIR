import { MediaItem, MediaType } from "@/types";
import { inferMediaTypeFromId, mediaMatchKey } from "@/lib/mediaIdentity";
import { normalizeTitle } from "./canonicalMedia";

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
  ratings?: Array<{ mediaId: string; mediaType?: MediaType; rating?: number; ratedAt?: string }>;
  tracker?: Array<{ mediaId: string; mediaType?: MediaType; isWatched?: boolean }>;
  watchlist?: Array<{ mediaId: string; mediaType?: MediaType; status?: string }>;
  reviews?: Array<{ mediaId: string; mediaType?: MediaType; rating?: number; content?: string }>;
  letterboxdWatched?: WatchedTitle[];
  feedbackAlreadyWatched?: string[];
}

interface WatchedCandidate {
  id?: string;
  tmdbId?: number;
  imdbId?: string;
  type?: MediaType;
  mediaType?: MediaType;
  title: string;
  originalTitle?: string;
  releaseYear?: number;
  releaseDate?: string;
}

export class WatchedExclusionEngine {
  private readonly ids = new Set<string>();
  private readonly titles = new Set<string>();
  private readonly imdbOnlyTitles = new Set<string>();

  constructor(history?: UserViewingHistory) {
    if (history) this.ingestHistory(history);
  }

  private addId(id: string, type?: MediaType) {
    if (id) this.ids.add(mediaMatchKey(id, type));
  }

  public ingestHistory(history: UserViewingHistory): void {
    for (const ids of [
      history.watchedMediaIds, history.ratedMediaIds, history.reviewedMediaIds,
      history.watchlistWatchedIds, history.journalWatchedIds, history.feedbackExcludedIds,
      history.feedbackAlreadyWatched,
    ]) {
      for (const id of ids ?? []) this.addId(id);
    }
    for (const id of history.trackedWatchedMovieIds ?? []) this.addId(id, "movie");
    for (const id of history.trackedShowIds ?? []) this.addId(id, "tv");
    for (const entry of [...(history.ratings ?? []), ...(history.reviews ?? [])]) {
      if (entry?.mediaId) this.addId(entry.mediaId, entry.mediaType);
    }
    for (const entry of history.tracker ?? []) {
      if (entry?.mediaId && entry.isWatched !== false) this.addId(entry.mediaId, entry.mediaType);
    }
    for (const entry of history.watchlist ?? []) {
      if (entry?.mediaId && (entry.status === "watched" || entry.status === "completed")) {
        this.addId(entry.mediaId, entry.mediaType);
      }
    }
    for (const item of [...(history.letterboxdWatchedTitles ?? []), ...(history.letterboxdWatched ?? [])]) {
      if (!item) continue;
      // Older Letterboxd film exports lack a type field.
      const type = item.mediaType ?? "movie";
      if (item.tmdbId || item.imdbId) {
        this.addWatchedItem({ ...item, type });
        // Discover responses usually omit IMDb IDs. Only fall back to an
        // exact year and title when there is no shared provider identifier.
        if (!item.tmdbId && item.imdbId && item.year && item.year > 1800) {
          const title = normalizeTitle(item.title);
          if (title) this.imdbOnlyTitles.add(`${type}:${title}:${item.year}`);
        }
        continue;
      }
      const title = normalizeTitle(item.title);
      if (!title) continue;
      if (item.year && item.year > 1800) {
        for (const year of [item.year - 1, item.year, item.year + 1]) {
          this.titles.add(`${type}:${title}:${year}`);
        }
      } else {
        this.titles.add(`${type}:${title}`);
      }
    }
  }

  public addWatchedItem(item: WatchedCandidate): void {
    const type = inferMediaTypeFromId(item.id, item.type ?? item.mediaType);
    if (item.id || item.tmdbId) this.ids.add(mediaMatchKey(item.id ?? "", type, item.tmdbId));
    if (item.imdbId) this.ids.add(`imdb:${item.imdbId.toLowerCase().trim()}`);
    if (item.tmdbId || item.imdbId || !type) return;
    const title = normalizeTitle(item.title);
    if (title) this.titles.add(`${type}:${title}${item.releaseYear ? `:${item.releaseYear}` : ""}`);
  }

  public isWatched(candidate: WatchedCandidate): boolean {
    const type = inferMediaTypeFromId(candidate.id, candidate.type ?? candidate.mediaType);
    if (this.ids.has(mediaMatchKey(candidate.id ?? "", type, candidate.tmdbId))) return true;
    if (candidate.imdbId && this.ids.has(`imdb:${candidate.imdbId.toLowerCase().trim()}`)) return true;
    if (!type) return false;
    const year = candidate.releaseYear || Number(candidate.releaseDate?.slice(0, 4));
    return [candidate.title, candidate.originalTitle].some((name) => {
      const title = name && normalizeTitle(name);
      return Boolean(title && (
        this.titles.has(`${type}:${title}`) || (year && this.titles.has(`${type}:${title}:${year}`))
        || (!candidate.imdbId && year && this.imdbOnlyTitles.has(`${type}:${title}:${year}`))
      ));
    });
  }

  public filterCandidates<T extends MediaItem>(candidates: T[], rewatchMode = false): T[] {
    return candidates.filter((item) => this.isWatched(item) === rewatchMode);
  }
}
