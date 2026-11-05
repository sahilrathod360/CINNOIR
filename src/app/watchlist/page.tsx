"use client";

import { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import {
  Bookmark,
  Star,
  Search,
  Trash2,
  Compass,
} from "lucide-react";
import { useCinnoirStore, StoredWatchlistItem } from "@/store/useCinnoirStore";
import { WatchlistStatus, MediaType, MediaItem } from "@/types";
import MediaPosterCard from "@/components/media/MediaPosterCard";

const STATUS_TABS: { id: WatchlistStatus | "all"; label: string }[] = [
  { id: "all", label: "All Library" },
  { id: "want_to_watch", label: "Want to Watch" },
  { id: "watching", label: "Watching" },
  { id: "watched", label: "Watched" },
  { id: "dropped", label: "Dropped" },
];

type WatchlistSort = "added_desc" | "rating_desc" | "title_asc";

export default function WatchlistPage() {
  const {
    watchlist,
    setWatchlistStatus,
    updateWatchlistMeta,
    mediaCatalog,
    cacheMedia,
  } = useCinnoirStore();

  const [activeTab, setActiveTab] = useState<WatchlistStatus | "all">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | MediaType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<WatchlistSort>("added_desc");

  // Fetch Supabase watchlist on mount for authenticated users
  useEffect(() => {
    fetch("/api/user/watchlist")
      .then((res) => (res.ok ? res.json() : null))
      .then(async (data) => {
        if (data?.items && Array.isArray(data.items)) {
          for (const item of data.items) {
            const rawStatus = item.status;
            const mappedStatus: WatchlistStatus =
              rawStatus === "plan_to_watch"
                ? "want_to_watch"
                : rawStatus === "completed"
                ? "watched"
                : (rawStatus as WatchlistStatus);

            setWatchlistStatus(item.media_id, mappedStatus);
            if (item.priority || item.note) {
              updateWatchlistMeta(item.media_id, {
                priority: (item.priority as 1 | 2 | 3) || 2,
                note: item.note || undefined,
              });
            }

            // Hydrate media details if not currently cached
            if (!mediaCatalog[item.media_id]) {
              const isTv = item.media_id.includes("tv");
              const rawId = item.media_id
                .replace(/^tmdb-(movie|tv)-/, "")
                .replace(/^[mtv]-/, "");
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
      })
      .catch(() => {});
  }, [setWatchlistStatus, updateWatchlistMeta, mediaCatalog, cacheMedia]);

  const handleRemove = async (mediaId: string) => {
    setWatchlistStatus(mediaId, null);
    try {
      await fetch(`/api/user/watchlist?mediaId=${encodeURIComponent(mediaId)}`, {
        method: "DELETE",
      });
    } catch {
      // Optimistic update
    }
  };

  const handleStatusChange = async (mediaId: string, nextStatus: WatchlistStatus) => {
    setWatchlistStatus(mediaId, nextStatus);
    try {
      await fetch("/api/user/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaId,
          status:
            nextStatus === "want_to_watch"
              ? "plan_to_watch"
              : nextStatus === "watched"
              ? "completed"
              : nextStatus,
          priority: watchlist[mediaId]?.priority || 2,
          note: watchlist[mediaId]?.note || undefined,
        }),
      });
    } catch {
      // Optimistic update
    }
  };

  const handleMetaUpdate = async (
    mediaId: string,
    meta: Partial<Pick<StoredWatchlistItem, "priority" | "note">>
  ) => {
    updateWatchlistMeta(mediaId, meta);
    try {
      const current = watchlist[mediaId];
      await fetch("/api/user/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaId,
          status: current?.status || "want_to_watch",
          priority: meta.priority ?? current?.priority ?? 2,
          note: meta.note ?? current?.note ?? undefined,
        }),
      });
    } catch {
      // Optimistic update
    }
  };

  // Collect media items present in watchlist
  const watchlistEntries = useMemo(() => {
    const entries: {
      media: MediaItem;
      status: WatchlistStatus;
      addedAt: string;
      priority: 1 | 2 | 3;
      note: string;
    }[] = [];

    Object.entries(watchlist).forEach(([mediaId, item]) => {
      const media = mediaCatalog[mediaId];
      if (media) {
        entries.push({
          media,
          status: item.status,
          addedAt: item.addedAt,
          priority: item.priority || 2,
          note: item.note || "",
        });
      }
    });

    return entries;
  }, [watchlist, mediaCatalog]);

  // Filter & Sort
  const filteredEntries = useMemo(() => {
    return watchlistEntries
      .filter((entry) => {
        // Tab Status
        if (activeTab !== "all" && entry.status !== activeTab) return false;

        // Type Filter
        if (typeFilter !== "all" && entry.media.type !== typeFilter) return false;

        // Search Query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          if (!entry.media.title.toLowerCase().includes(q)) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === "added_desc") {
          return new Date(b.addedAt).getTime() - new Date(a.addedAt).getTime();
        }
        if (sortBy === "rating_desc") {
          return b.media.communityRating - a.media.communityRating;
        }
        if (sortBy === "title_asc") {
          return a.media.title.localeCompare(b.media.title);
        }
        return (a.priority || 2) - (b.priority || 2);
      });
  }, [watchlistEntries, activeTab, typeFilter, searchQuery, sortBy]);

  // Tab counts
  const tabCounts = useMemo(() => {
    const counts: Record<string, number> = { all: watchlistEntries.length };
    watchlistEntries.forEach((e) => {
      counts[e.status] = (counts[e.status] || 0) + 1;
    });
    return counts;
  }, [watchlistEntries]);

  return (
    <div className="w-full min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 relative z-1">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-semibold tracking-widest uppercase mb-3">
            <Bookmark className="w-3.5 h-3.5" />
            <span>PERSONAL VIEWING ARCHIVE</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl md:text-5xl font-bold text-[#EDEAE3]">
            YOUR WATCHLIST
          </h1>
          <p className="text-sm text-[#77777F] mt-1.5 max-w-xl">
            Track prospective viewings, record progress across seasons, and curate your celluloid library.
          </p>
        </div>

        {/* Media Type Toggle */}
        <div className="flex items-center p-1 rounded-xl bg-[#17171B] border border-white/8">
          <button
            onClick={() => setTypeFilter("all")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
              typeFilter === "all"
                ? "bg-[#C5A46D] text-[#09090B]"
                : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            All Formats
          </button>
          <button
            onClick={() => setTypeFilter("movie")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
              typeFilter === "movie"
                ? "bg-[#C5A46D] text-[#09090B]"
                : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            Movies
          </button>
          <button
            onClick={() => setTypeFilter("tv")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
              typeFilter === "tv"
                ? "bg-[#C5A46D] text-[#09090B]"
                : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            TV Series
          </button>
        </div>
      </div>

      {/* Status Category Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {STATUS_TABS.map((tab) => {
          const count = tabCounts[tab.id] || 0;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[#EDEAE3] text-[#09090B] shadow-md"
                  : "bg-[#17171B] border border-white/5 text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full ${
                  activeTab === tab.id
                    ? "bg-[#09090B]/20 text-[#09090B]"
                    : "bg-white/5 text-[#77777F]"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Sort Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-[#17171B]/80 border border-white/8">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search your library..."
            className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end text-xs">
          <span className="text-[#77777F] shrink-0">Sort By:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as WatchlistSort)}
            className="px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D] cursor-pointer"
          >
            <option value="added_desc">Date Added (Newest)</option>
            <option value="rating_desc">Highest Community Rating</option>
            <option value="title_asc">Title (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Grid of Library Cards */}
      {filteredEntries.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
          {filteredEntries.map(({ media, status }) => (
            <div key={media.id} className="relative group">
              <MediaPosterCard media={media} />

              {/* Status Switcher Quick Ribbon below card */}
              <div className="mt-2 space-y-2 rounded-lg border border-white/5 bg-[#17171B] p-2 text-[10px]">
                <div className="flex items-center justify-between">
                  <select
                    value={status}
                    onChange={(e) => handleStatusChange(media.id, e.target.value as WatchlistStatus)}
                    className="font-medium bg-transparent text-[#C5A46D] border-none focus:outline-none cursor-pointer text-[10px]"
                  >
                    <option value="want_to_watch">Want to Watch</option>
                    <option value="watching">Watching</option>
                    <option value="watched">Watched</option>
                    <option value="dropped">Dropped</option>
                  </select>
                  <button
                    onClick={() => handleRemove(media.id)}
                    className="p-0.5 text-[#77777F] transition-colors hover:text-[#9C323D] cursor-pointer"
                    title="Remove from watchlist"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <select
                  aria-label={`Priority for ${media.title}`}
                  value={watchlist[media.id]?.priority || 2}
                  onChange={(event) =>
                    handleMetaUpdate(media.id, {
                      priority: Number(event.target.value) as 1 | 2 | 3,
                    })
                  }
                  className="w-full rounded bg-[#09090B] px-2 py-1 text-[#EDEAE3] cursor-pointer"
                >
                  <option value="1">Priority: High</option>
                  <option value="2">Priority: Normal</option>
                  <option value="3">Priority: Low</option>
                </select>
                <input
                  aria-label={`Note for ${media.title}`}
                  defaultValue={watchlist[media.id]?.note || ""}
                  onBlur={(event) =>
                    handleMetaUpdate(media.id, { note: event.target.value.trim() })
                  }
                  placeholder="Personal note (press Tab to save)..."
                  className="w-full rounded bg-[#09090B] px-2 py-1 text-[#EDEAE3] placeholder:text-[#77777F]"
                />
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="p-12 sm:p-16 rounded-2xl bg-[#17171B]/40 border border-white/5 text-center space-y-4 max-w-lg mx-auto">
          <div className="w-14 h-14 rounded-full bg-[#222228] flex items-center justify-center mx-auto text-[#77777F]">
            <Bookmark className="w-7 h-7" />
          </div>
          <h3 className="font-cinzel text-xl font-bold text-[#EDEAE3]">
            Your Watchlist Is Empty
          </h3>
          <p className="text-xs text-[#77777F] leading-relaxed">
            {searchQuery
              ? `No saved titles match "${searchQuery}".`
              : "You haven't saved any movies or television series to this shelf yet. Browse the CINNOIR discovery catalog to curate your collection."}
          </p>
          <Link
            href="/discover"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFCA9F] transition-all"
          >
            <Compass className="w-4 h-4" />
            <span>Discover Cinema</span>
          </Link>
        </div>
      )}
    </div>
  );
}
