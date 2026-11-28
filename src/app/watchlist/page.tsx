"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Bookmark,
  Star,
  Search,
  Trash2,
  Compass,
  Check,
  Film,
  Tv,
  Calendar,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { MediaType, MediaItem } from "@/types";
import MediaImage from "@/components/media/MediaImage";

type WatchlistSort =
  | "added_desc"
  | "added_asc"
  | "release_desc"
  | "title_asc"
  | "rating_desc";

export default function WatchlistPage() {
  const {
    watchlist,
    userRatings,
    trackedMovies,
    trackedShows,
    setWatchlistStatus,
    setMovieWatched,
    trackShow,
    mediaCatalog,
    cacheMedia,
  } = useCinnoirStore();

  const [typeFilter, setTypeFilter] = useState<"all" | MediaType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<WatchlistSort>("added_desc");

  // Fetch authenticated user's future Watchlist from Supabase on mount
  useEffect(() => {
    fetch("/api/user/watchlist")
      .then((res) => (res.ok ? res.json() : null))
      .then(async (data) => {
        if (data?.items && Array.isArray(data.items)) {
          for (const item of data.items) {
            if (item.status !== "want_to_watch" && item.status !== "plan_to_watch") {
              continue;
            }
            if (!useCinnoirStore.getState().watchlist[item.media_id]) {
              setWatchlistStatus(item.media_id, "want_to_watch");
            }

            if (!mediaCatalog[item.media_id]) {
              const isTv = item.media_id.includes("tv");
              const rawId = item.media_id
                .replace(/^tmdb-(movie|tv)-/, "")
                .replace(/^[mtv]-/, "");
              if (/^\d+$/.test(rawId)) {
                const endpoint = isTv
                  ? `/api/media/tv-details/${rawId}`
                  : `/api/media/movie-details/${rawId}`;
                fetch(endpoint)
                  .then((r) => (r.ok ? r.json() : null))
                  .then((d) => {
                    const media = d?.movie || d?.show;
                    if (media) cacheMedia(media);
                  })
                  .catch(() => {});
              }
            }
          }
        }
      })
      .catch(() => {});
  }, [setWatchlistStatus, mediaCatalog, cacheMedia]);

  const handleRemove = (mediaId: string) => {
    setWatchlistStatus(mediaId, null);
  };

  const handleMarkAsWatched = (media: MediaItem) => {
    if (media.type === "movie") {
      setMovieWatched(media.id, true);
    } else {
      trackShow(media.id, "completed");
    }
    setWatchlistStatus(media.id, "watched");
  };

  // Collect valid future-watch entries, strictly excluding already-watched titles
  const watchlistEntries = useMemo(() => {
    const entries: {
      media: MediaItem;
      addedAt: string;
    }[] = [];

    Object.entries(watchlist).forEach(([mediaId, item]) => {
      if (item.status !== "want_to_watch") return;

      const isWatchedInStore =
        Boolean(userRatings[mediaId]?.rating) ||
        Boolean(trackedMovies[mediaId]?.isWatched) ||
        trackedShows[mediaId]?.status === "completed";
      if (isWatchedInStore) return;

      const media = mediaCatalog[mediaId];
      if (media) {
        entries.push({
          media,
          addedAt: item.addedAt,
        });
      }
    });

    return entries;
  }, [watchlist, userRatings, trackedMovies, trackedShows, mediaCatalog]);

  const counts = useMemo(() => {
    let movies = 0;
    let tv = 0;
    watchlistEntries.forEach(({ media }) => {
      if (media.type === "movie") movies++;
      else if (media.type === "tv") tv++;
    });
    return { all: watchlistEntries.length, movies, tv };
  }, [watchlistEntries]);

  // Filter & Sort
  const filteredEntries = useMemo(() => {
    return watchlistEntries
      .filter((entry) => {
        if (typeFilter !== "all" && entry.media.type !== typeFilter) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const inTitle = entry.media.title.toLowerCase().includes(q);
          const inGenres = (entry.media.genres || []).some((g) =>
            g.toLowerCase().includes(q)
          );
          if (!inTitle && !inGenres) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "added_desc") {
          return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
        }
        if (sortBy === "added_asc") {
          return new Date(a.addedAt).getTime() - new Date(b.addedAt).getTime();
        }
        if (sortBy === "release_desc") {
          return (b.media.releaseYear || 0) - (a.media.releaseYear || 0);
        }
        if (sortBy === "rating_desc") {
          return (b.media.communityRating || 0) - (a.media.communityRating || 0);
        }
        return a.media.title.localeCompare(b.media.title);
      });
  }, [watchlistEntries, typeFilter, searchQuery, sortBy]);

  return (
    <div className="w-full min-h-screen py-10 sm:py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 relative z-1">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-semibold tracking-widest uppercase mb-3">
            <Bookmark className="w-3.5 h-3.5" />
            <span>MOVIES &amp; TV SHOWS TO WATCH NEXT</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl md:text-5xl font-bold text-[#EDEAE3]">
            WATCHLIST
          </h1>
          <p className="text-sm text-[#77777F] mt-1.5 max-w-xl">
            Movies and TV shows you plan to watch. Marking a title as watched or rating it moves it out automatically.
          </p>
        </div>

        {/* Media Type Filter */}
        <div className="flex items-center p-1 rounded-xl bg-[#17171B] border border-white/8 self-start md:self-auto">
          <button
            onClick={() => setTypeFilter("all")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
              typeFilter === "all"
                ? "bg-[#C5A46D] text-[#09090B]"
                : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            All ({counts.all})
          </button>
          <button
            onClick={() => setTypeFilter("movie")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
              typeFilter === "movie"
                ? "bg-[#C5A46D] text-[#09090B]"
                : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            Movies ({counts.movies})
          </button>
          <button
            onClick={() => setTypeFilter("tv")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
              typeFilter === "tv"
                ? "bg-[#C5A46D] text-[#09090B]"
                : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            TV Shows ({counts.tv})
          </button>
        </div>
      </div>

      {/* Search & Sort Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-[#17171B]/80 border border-white/8">
        <div className="relative w-full sm:w-80">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter your watchlist..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end text-xs">
          <span className="text-[#77777F] shrink-0">Sort By:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as WatchlistSort)}
            aria-label="Sort Watchlist"
            className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D] cursor-pointer"
          >
            <option value="added_desc">Date Added (Newest)</option>
            <option value="added_asc">Date Added (Oldest)</option>
            <option value="release_desc">Release Date (Newest)</option>
            <option value="title_asc">Title (A–Z)</option>
            <option value="rating_desc">Catalogue Rating (Highest)</option>
          </select>
        </div>
      </div>

      {/* Watchlist Entries */}
      {filteredEntries.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredEntries.map(({ media, addedAt }) => {
            const resolvedSlug =
              media.slug || (media.tmdbId ? String(media.tmdbId) : media.id);
            const targetUrl = `/${media.type || "movie"}/${resolvedSlug}`;
            const addedDateLabel = addedAt
              ? new Date(addedAt).toLocaleDateString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })
              : null;

            return (
              <article
                key={media.id}
                className="flex gap-4 p-4 rounded-2xl bg-[#17171B]/90 border border-white/8 hover:border-[#C5A46D]/40 transition-all"
              >
                {/* Poster */}
                <Link
                  href={targetUrl}
                  className="relative w-24 sm:w-28 aspect-[2/3] shrink-0 rounded-xl overflow-hidden bg-[#09090B] border border-white/10"
                >
                  <MediaImage
                    src={media.posterUrl}
                    alt={media.title}
                    title={media.title}
                    type={media.type}
                    aspectRatio="poster"
                    fill
                    sizes="120px"
                    className="object-cover"
                  />
                </Link>

                {/* Metadata & Actions */}
                <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center flex-wrap gap-1.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#09090B] border border-white/10 text-[10px] font-semibold uppercase tracking-wider text-[#C5A46D]">
                        {media.type === "tv" ? (
                          <>
                            <Tv className="w-2.5 h-2.5" />
                            <span>TV Show</span>
                          </>
                        ) : (
                          <>
                            <Film className="w-2.5 h-2.5" />
                            <span>Movie</span>
                          </>
                        )}
                      </span>
                      {media.releaseYear > 0 && (
                        <span className="text-[11px] font-mono text-[#A1A1AA]">
                          {media.releaseYear}
                        </span>
                      )}
                      {media.communityRating > 0 && (
                        <span
                          className="inline-flex items-center gap-1 text-[11px] font-mono text-[#C5A46D] ml-auto"
                          title="TMDB catalogue rating"
                        >
                          <Star className="w-3 h-3 fill-[#C5A46D]" />
                          <span>{(media.communityRating * 2).toFixed(1)}</span>
                        </span>
                      )}
                    </div>

                    <Link href={targetUrl} className="block group">
                      <h2 className="font-cinzel text-base font-bold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors line-clamp-1">
                        {media.title}
                      </h2>
                    </Link>

                    {media.genres && media.genres.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {media.genres.slice(0, 3).map((genre) => (
                          <span
                            key={genre}
                            className="px-1.5 py-0.5 rounded bg-white/5 text-[10px] text-[#A1A1AA]"
                          >
                            {genre}
                          </span>
                        ))}
                      </div>
                    )}

                    {media.synopsis && (
                      <p className="text-xs text-[#77777F] line-clamp-2 leading-relaxed">
                        {media.synopsis}
                      </p>
                    )}

                    {addedDateLabel && (
                      <div className="flex items-center gap-1 text-[10px] font-mono text-[#77777F] pt-0.5">
                        <Calendar className="w-3 h-3" />
                        <span>Added {addedDateLabel}</span>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      onClick={() => handleMarkAsWatched(media)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C5A46D]/15 hover:bg-[#C5A46D] text-[#C5A46D] hover:text-[#09090B] border border-[#C5A46D]/30 text-[11px] font-semibold transition-all cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Mark Watched</span>
                    </button>
                    <button
                      onClick={() => handleRemove(media.id)}
                      className="p-1.5 rounded-lg bg-[#09090B] hover:bg-[#722D35]/20 border border-white/10 hover:border-[#722D35] text-[#77777F] hover:text-[#EDEAE3] transition-colors cursor-pointer"
                      title="Remove from watchlist"
                      aria-label={`Remove ${media.title} from watchlist`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Empty State */
        <div className="p-12 sm:p-16 rounded-2xl bg-[#17171B]/40 border border-white/5 text-center space-y-4 max-w-lg mx-auto">
          <div className="w-14 h-14 rounded-full bg-[#222228] flex items-center justify-center mx-auto text-[#77777F]">
            <Bookmark className="w-7 h-7" />
          </div>
          <h3 className="font-cinzel text-xl font-bold text-[#EDEAE3]">
            {searchQuery.trim()
              ? "No matching titles in your watchlist"
              : "Your watchlist is waiting."}
          </h3>
          <p className="text-xs text-[#77777F] leading-relaxed">
            {searchQuery.trim()
              ? `No saved titles match "${searchQuery}".`
              : "Save movies and TV shows you plan to watch next."}
          </p>
          <Link
            href="/discover"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFCA9F] transition-all"
          >
            <Compass className="w-4 h-4" />
            <span>Discover</span>
          </Link>
        </div>
      )}
    </div>
  );
}
