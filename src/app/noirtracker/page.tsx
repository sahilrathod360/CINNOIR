"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import useSWR from "swr";
import Image from "next/image";
import Link from "next/link";
import {
  Calendar,
  Clock,
  Tv,
  Film,
  CheckCircle2,
  Bell,
  BellOff,
  Plus,
  Trash2,
  Play,
  Layers,
  ChevronDown,
  ChevronUp,
  Star,
  Sparkles,
  ArrowRight,
  Filter,
  Check,
  Search,
  Loader2,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { MediaItem, TVSeason, TVEpisode } from "@/types";
import DynamicCountdown from "@/components/noirtracker/DynamicCountdown";
import CompletionDialog, { CompletionPromptState } from "@/components/noirtracker/CompletionDialog";
import MediaImage from "@/components/media/MediaImage";
import { formatReleaseDate } from "@/lib/dateUtils";

type NoirTab = "overview" | "tv_tracker" | "movie_countdown" | "schedule" | "archive";
type EpisodeScheduleItem = {
  id: string;
  stillUrl?: string;
  showPoster: string;
  episodeTitle: string;
  network?: string;
  showTitle: string;
  seasonNumber: number;
  episodeNumber: number;
  airDate: string;
  synopsis?: string;
};

export default function NoirTrackerPage() {
  const viewer = useCinnoirStore(state => state.currentUser?.id);
  return <TrackerSession key={viewer ?? "guest"} viewer={viewer} />;
}

function TrackerSession({ viewer }: { viewer?: string }) {
  const {
    trackedShows,
    trackedMovies,
    toggleEpisodeWatched,
    markSeasonWatched,
    untrackShow,
    trackShow,
    toggleMovieReminder,
    setMovieWatched,
    untrackMovie,
    trackMovie,
    getShowProgress,
    getNextUnwatchedEpisode,
    mediaCatalog,
    cacheMedia,
  } = useCinnoirStore();

  const [activeTab, setActiveTab] = useState<NoirTab>("overview");
  const [expandedShowId, setExpandedShowId] = useState<string | null>(null);
  const [addTrackerModalOpen, setAddTrackerModalOpen] = useState(false);
  const [liveEpisodes, setLiveEpisodes] = useState<EpisodeScheduleItem[]>([]);
  const [modalQuery, setModalQuery] = useState("");
  const [modalResults, setModalResults] = useState<MediaItem[]>([]);
  const [isSearchingModal, setIsSearchingModal] = useState(false);
  const [trackingId, setTrackingId] = useState<string | null>(null);
  const [completionPrompt, setCompletionPrompt] = useState<CompletionPromptState | null>(null);

  // Upcoming content tracking control
  const [trackUpcomingOnly, setTrackUpcomingOnly] = useState<boolean>(false);
  const [onlyUpcomingMovies, setOnlyUpcomingMovies] = useState(true);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const initial = window.setTimeout(update, 0);
    const clock = window.setInterval(update, 60000);
    return () => { window.clearTimeout(initial); window.clearInterval(clock); };
  }, []);
  const isItemUpcoming = (item: MediaItem) => item.releaseDate && now !== null
    ? Date.parse(item.releaseDate) > now : item.releaseStatus === "upcoming";

  const { data: upcoming, isLoading: isLoadingUpcomingSuggestions } = useSWR<{ results: MediaItem[] }>(
    addTrackerModalOpen ? "/api/media/category?category=upcoming&type=all" : null
  );
  const upcomingSuggestions = upcoming?.results ?? [];

  // checkAuth already reads the tracker into the store. Replaying mutation
  // actions here sent writes for every saved item on a read-only page visit.
  const hydratedRef = useRef<Set<string>>(new Set());
  const trackedShowKeys = Object.keys(trackedShows).sort().join(",");
  const trackedMovieKeys = Object.keys(trackedMovies).sort().join(",");
  type SeasonScore = { tv_tmdb_id: number; season_number: number; rating: number | null };
  const { data: seasonRatingsSwr } = useSWR<{ ratings: SeasonScore[] }>(
    viewer ? ["/api/user/season-ratings", viewer] : null,
    async ([url]: [string, string]) => {
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(12000) });
      if (!res.ok) throw new Error("Season ratings unavailable");
      return res.json();
    },
    { revalidateOnFocus: true, dedupingInterval: 5000 }
  );
  const seasonRatingsByShow = useMemo(() => {
    const grouped: Record<number, SeasonScore[]> = {};
    for (const row of seasonRatingsSwr?.ratings ?? []) {
      (grouped[row.tv_tmdb_id] ??= []).push(row);
    }
    return grouped;
  }, [seasonRatingsSwr]);

  useEffect(() => {
    Object.keys(trackedShows).forEach(async (id) => {
      if (hydratedRef.current.has(`tv-${id}`)) return;
      const existing = mediaCatalog[id];
      if (!existing || !existing.seasons || existing.seasons.length === 0) {
        hydratedRef.current.add(`tv-${id}`);
        try {
          const rawId = existing?.tmdbId || id.replace(/^(tmdb-)?tv-/, "");
          const res = await fetch(`/api/media/tv-details/${rawId}`);
          if (res.ok) {
            const data = await res.json();
            if (data.show) {
              cacheMedia(data.show);
            }
          }
        } catch (err) {
          console.warn("Failed hydrating tracked show:", id, err);
        }
      }
    });

    Object.keys(trackedMovies).forEach(async (id) => {
      if (hydratedRef.current.has(`movie-${id}`)) return;
      const existing = mediaCatalog[id];
      if (!existing || !existing.releaseDate) {
        hydratedRef.current.add(`movie-${id}`);
        try {
          const rawId = existing?.tmdbId || id.replace(/^(tmdb-)?(movie|m)-/, "");
          const res = await fetch(`/api/media/movie-details/${rawId}`);
          if (res.ok) {
            const data = await res.json();
            if (data.movie) {
              cacheMedia(data.movie);
            }
          }
        } catch (err) {
          console.warn("Failed hydrating tracked movie:", id, err);
        }
      }
    });
  }, [trackedShowKeys, trackedMovieKeys]);

  const handleTrackItem = async (item: MediaItem) => {
    setTrackingId(item.id);
    try {
      if (item.type === "tv") {
        const rawId = item.tmdbId || item.id.replace("tmdb-tv-", "").replace("tv-", "");
        const res = await fetch(`/api/media/tv-details/${rawId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.show) {
            cacheMedia(data.show);
            trackShow(data.show.id);
          } else {
            cacheMedia(item);
            trackShow(item.id);
          }
        } else {
          cacheMedia(item);
          trackShow(item.id);
        }
      } else {
        const rawId = item.tmdbId || item.id.replace("tmdb-movie-", "").replace("m-", "");
        const res = await fetch(`/api/media/movie-details/${rawId}`);
        if (res.ok) {
          const data = await res.json();
          if (data.movie) {
            cacheMedia(data.movie);
            trackMovie(data.movie.id, data.movie.releaseDate, data.movie.releaseType, data.movie.country);
          } else {
            cacheMedia(item);
            trackMovie(item.id, item.releaseDate, item.releaseType, item.country);
          }
        } else {
          cacheMedia(item);
          trackMovie(item.id, item.releaseDate, item.releaseType, item.country);
        }
      }
    } catch {
      cacheMedia(item);
      if (item.type === "movie") {
        trackMovie(item.id, item.releaseDate, item.releaseType, item.country);
      } else {
        trackShow(item.id);
      }
    } finally {
      setTrackingId(null);
      setAddTrackerModalOpen(false);
      setModalQuery("");
      setModalResults([]);
      setIsSearchingModal(false);
    }
  };

  const isEpisodeWatched = (
    watchedIds: string[] | undefined,
    seasonNumber: number,
    episodeNumber: number,
    epId: string
  ) => {
    if (!watchedIds || watchedIds.length === 0) return false;
    const canonical = `s${seasonNumber}-e${episodeNumber}`.toLowerCase();
    const epIdLower = epId.toLowerCase();
    return watchedIds.some((id) => {
      const lower = id.toLowerCase();
      if (lower === canonical || lower === epIdLower) return true;
      const m = lower.match(/s(\d+)[-_]?e(\d+)/i) || lower.match(/ep?[-_]?(\d+)[-_](\d+)/i);
      return m ? `s${m[1]}-e${m[2]}` === canonical : false;
    });
  };

  const evaluateTvCompletion = (mediaId: string, seasonNumber: number, nextWatchedTags: string[]) => {
    const media = mediaCatalog[mediaId];
    if (!media || media.type !== "tv") return;
    const seasons = (media.seasons || []).filter((s) => s.seasonNumber > 0 && (s.episodes?.length || 0) > 0);
    if (seasons.length === 0) return;

    const watchedSet = new Set(nextWatchedTags.map((t) => t.toLowerCase()));
    const targetSeason = seasons.find((s) => s.seasonNumber === seasonNumber);
    const seasonDone =
      targetSeason &&
      (targetSeason.episodes || []).every((ep) => watchedSet.has(`s${seasonNumber}-e${ep.episodeNumber}`));
    if (!seasonDone) return;

    const allSeasonsDone = seasons.every((s) =>
      (s.episodes || []).every((ep) => watchedSet.has(`s${s.seasonNumber}-e${ep.episodeNumber}`))
    );
    const isOngoing =
      media.releaseStatus === "airing" ||
      media.releaseStatus === "upcoming" ||
      media.tvmazeStatus === "Running";
    const isEnded = !isOngoing;

    if (allSeasonsDone && isEnded) {
      setCompletionPrompt({ scope: "series", media, isOngoingSeries: false });
    } else {
      setCompletionPrompt({
        scope: "season",
        media,
        seasonNumber,
        isOngoingSeries: !isEnded,
      });
    }
  };

  const handleToggleEpisode = (mediaId: string, seasonNumber: number, episodeNumber: number, epId: string) => {
    const canonicalTag = `s${seasonNumber}-e${episodeNumber}`;
    const prevWatched = trackedShows[mediaId]?.watchedEpisodeIds || [];
    const wasWatched = isEpisodeWatched(prevWatched, seasonNumber, episodeNumber, epId);
    void toggleEpisodeWatched(mediaId, canonicalTag || epId);
    if (!wasWatched) {
      evaluateTvCompletion(mediaId, seasonNumber, [...prevWatched, canonicalTag]);
    }
  };

  const handleUntrackShow = (mediaId: string) => {
    untrackShow(mediaId);
  };

  const handleMarkSeason = (
    mediaId: string,
    seasonNumber: number,
    episodeIds: string[],
    watched: boolean
  ) => {
    const prevWatched = trackedShows[mediaId]?.watchedEpisodeIds || [];
    void markSeasonWatched(mediaId, episodeIds, watched);
    if (watched) {
      const addedTags = episodeIds.map((id) => {
        const m = id.match(/s(\d+)[-_]?e(\d+)/i) || id.match(/ep?[-_]?(\d+)[-_](\d+)/i);
        return m ? `s${m[1]}-e${m[2]}` : id;
      });
      evaluateTvCompletion(mediaId, seasonNumber, Array.from(new Set([...prevWatched, ...addedTags])));
    }
  };

  const handleToggleMovieReminder = (mediaId: string) => {
    toggleMovieReminder(mediaId);
  };

  const handleSetMovieWatched = (mediaId: string, watched: boolean) => {
    setMovieWatched(mediaId, watched);
    if (watched) {
      const media = mediaCatalog[mediaId];
      if (media) {
        setCompletionPrompt({ scope: "movie", media });
      }
    }
  };

  const handleUntrackMovie = (mediaId: string) => {
    untrackMovie(mediaId);
  };

  // Fetch real broadcast episodes schedule from TMDB via homepage data or proxy
  useEffect(() => {
    async function loadSchedule() {
      try {
        const res = await fetch("/api/media/upcoming-episodes");
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.results)) {
            setLiveEpisodes(data.results);
          }
        }
      } catch (error) {
        console.warn("Unable to load confirmed episode schedule:", error);
      }
    }
    loadSchedule();
  }, []);

  useEffect(() => {
    if (!addTrackerModalOpen || !modalQuery.trim()) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/media/search?query=${encodeURIComponent(modalQuery.trim())}`, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        });
        const data = res.ok ? await res.json() : null;
        if (!controller.signal.aborted) setModalResults(data?.results ?? []);
      } catch {
        if (!controller.signal.aborted) setModalResults([]);
      } finally {
        if (!controller.signal.aborted) setIsSearchingModal(false);
      }
    }, 280);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [modalQuery, addTrackerModalOpen]);

  // Collect tracked TV shows
  const trackedShowList = useMemo(() => {
    return Object.entries(trackedShows)
      .map(([id, record]) => {
        const media = mediaCatalog[id];
        if (!media) return null;
        const progress = getShowProgress(id);
        return {
          media,
          record,
          progress,
        };
      })
      .filter(Boolean) as {
      media: MediaItem;
      record: typeof trackedShows[string];
      progress: ReturnType<typeof getShowProgress>;
    }[];
  }, [trackedShows, mediaCatalog, getShowProgress]);

  // Collect tracked Movies
  const trackedMovieList = useMemo(() => {
    return Object.entries(trackedMovies)
      .map(([id, record]) => {
        const media = mediaCatalog[id];
        if (!media) return null;
        return {
          media,
          record,
        };
      })
      .filter(Boolean) as {
      media: MediaItem;
      record: typeof trackedMovies[string];
    }[];
  }, [trackedMovies, mediaCatalog]);

  // Global metrics (deduplicated by canonical season-episode tag per show)
  const totalEpisodesWatched = useMemo(() => {
    let count = 0;
    Object.values(trackedShows).forEach((s) => {
      const uniqueTags = new Set(
        (s.watchedEpisodeIds || []).map((id) => {
          const m = id.match(/s(\d+)[-_]?e(\d+)/i) || id.match(/ep?[-_]?(\d+)[-_](\d+)/i);
          return m ? `s${m[1]}-e${m[2]}`.toLowerCase() : id.toLowerCase();
        })
      );
      count += uniqueTags.size;
    });
    return count;
  }, [trackedShows]);

  const activeShowsCount = useMemo(() => {
    return Object.values(trackedShows).filter((s) => s.status === "watching").length;
  }, [trackedShows]);

  return (
    <div className="w-full min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10 relative z-1">
      {/* 1. TOP HERO HEADER */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-semibold tracking-widest uppercase mb-3">
            <Calendar className="w-3.5 h-3.5" />
            <span>CINNOIR SIGNATURE TRACKING ENGINE</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-5xl font-bold text-[#EDEAE3]">
            NOIRTRACKER
          </h1>
          <p className="text-sm text-[#77777F] mt-2 max-w-2xl leading-relaxed">
            Precision entertainment tracking. Monitor individual television episodes, anticipate upcoming theatrical release countdowns, and stay synchronized with broadcast schedules.
          </p>
        </div>

        {/* Global Track Action & Modal trigger */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setAddTrackerModalOpen(true)}
            className="px-5 py-3 rounded-xl bg-[#791B24] hover:bg-[#96232E] text-[#E4E5E7] font-semibold text-xs tracking-wider uppercase hover:shadow-[0_0_25px_rgba(197,164,109,0.35)] transition-all flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Track New Title</span>
          </button>
        </div>
      </div>

      {/* 2. STATS STRIP */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 rounded-2xl bg-[#17171B] border border-white/8 text-xs">
        <div>
          <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F] block">
            Series In Progress
          </span>
          <span className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3] mt-0.5 block">
            {activeShowsCount} Shows
          </span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F] block">
            Episodes Completed
          </span>
          <span className="font-cinzel text-xl sm:text-2xl font-bold text-[#C5A46D] mt-0.5 block">
            {totalEpisodesWatched} Episodes
          </span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F] block">
            Tracked Premieres
          </span>
          <span className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3] mt-0.5 block">
            {trackedMovieList.length} Releases
          </span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F] block">
            Scheduled Air Dates
          </span>
          <span className="font-cinzel text-xl sm:text-2xl font-bold text-[#E4E5E7] mt-0.5 block">
            {liveEpisodes.length} Airing Soon
          </span>
        </div>
      </div>

      {/* 3. TABS NAVIGATION */}
      <div className="flex items-center gap-2 border-b border-white/8 pb-1 overflow-x-auto no-scrollbar">
        {[
          { id: "overview", label: "Dashboard & Next Up", icon: Sparkles },
          { id: "tv_tracker", label: `TV Episode Tracker (${trackedShowList.length})`, icon: Tv },
          { id: "movie_countdown", label: `Release Countdowns (${trackedMovieList.length})`, icon: Clock },
          { id: "schedule", label: `Episode Air Schedule (${liveEpisodes.length})`, icon: Calendar },
          { id: "archive", label: "Completed & Paused", icon: Layers },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as NoirTab)}
              className={`flex items-center gap-2 px-5 py-3 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                activeTab === tab.id
                  ? "bg-[#17171B] text-[#C5A46D] border border-[#C5A46D]/30 shadow-[0_0_15px_rgba(197,164,109,0.1)]"
                  : "text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 4. TAB CONTENTS */}

      {/* TAB 1: OVERVIEW & NEXT UP QUEUE */}
      {activeTab === "overview" && (
        <div className="space-y-10 animate-fade-in">
          {trackedShowList.length === 0 && trackedMovieList.length === 0 ? (
            <div className="p-12 sm:p-16 rounded-2xl bg-[#17171B]/50 border border-white/6 text-center space-y-4 max-w-xl mx-auto my-8">
              <div className="w-16 h-16 rounded-2xl bg-[#09090B] border border-white/10 flex items-center justify-center mx-auto text-[#C5A46D] shadow-[0_0_20px_rgba(197,164,109,0.15)]">
                <Sparkles className="w-8 h-8" />
              </div>
              <h3 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3]">
                YOUR PERSONAL TRACKER IS EMPTY
              </h3>
              <p className="text-xs sm:text-sm text-[#77777F] leading-relaxed">
                You have not selected any movies or television shows yet. Add titles from Discover or search below to begin monitoring live release countdowns and episodic progress.
              </p>
              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setAddTrackerModalOpen(true)}
                  className="px-6 py-3 rounded-xl bg-[#791B24] hover:bg-[#96232E] text-[#E4E5E7] font-semibold text-xs tracking-wider uppercase transition-all shadow-[0_0_20px_rgba(197,164,109,0.3)] hover:opacity-95 flex items-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Track Your First Title</span>
                </button>
                <Link
                  href="/discover"
                  className="px-6 py-3 rounded-xl bg-[#222228] hover:bg-[#303038] text-[#EDEAE3] font-semibold text-xs tracking-wider uppercase transition-all flex items-center gap-2"
                >
                  <Search className="w-4 h-4 text-[#C5A46D]" />
                  <span>Explore Cinema</span>
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* NEXT UNWATCHED EPISODE HERO SPOTLIGHT */}
              {trackedShowList.some((s) => s.progress.nextEpisode) && (
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#C5A46D] animate-ping" />
                      <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                        NEXT UNWATCHED EPISODE QUEUE
                      </h3>
                    </div>
                    <span className="text-xs text-[#77777F] font-mono">
                      Automatically calculated from your progress
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {trackedShowList
                      .filter((s) => s.progress.nextEpisode)
                      .map(({ media, record, progress }) => {
                        const next = progress.nextEpisode!;
                        return (
                          <div
                            key={media.id}
                            className="p-6 rounded-2xl bg-gradient-to-br from-[#17171B] via-[#141418] to-[#09090B] border border-[#C5A46D]/30 flex flex-col justify-between space-y-4 shadow-[0_15px_40px_rgba(0,0,0,0.6)]"
                          >
                            <div className="flex gap-4">
                              <div className="relative w-24 h-36 rounded-xl overflow-hidden shrink-0 bg-[#09090B] border border-white/10">
                                <MediaImage
                                  src={media.posterUrl}
                                  alt={media.title}
                                  fill
                                  className="object-cover"
                                  mediaType={media.type}
                                />
                              </div>

                              <div className="flex-1 min-w-0 space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#C5A46D]/15 text-[#C5A46D] border border-[#C5A46D]/30">
                                    UP NEXT
                                  </span>
                                  <span className="text-xs font-mono text-[#77777F]">
                                    S{next.seasonNumber} E{next.episodeNumber}
                                  </span>
                                </div>

                                <h4 className="font-cinzel text-lg font-bold text-[#EDEAE3] truncate">
                                  {media.title}
                                </h4>
                                <div className="text-xs font-semibold text-[#E4E5E7] truncate">
                                  &quot;{next.episodeTitle}&quot;
                                </div>
                                <p className="text-[11px] text-[#77777F] line-clamp-2 leading-relaxed">
                                  {next.synopsis}
                                </p>
                              </div>
                            </div>

                            {/* Progress Bar & Quick Tick */}
                            <div className="pt-3 border-t border-white/5 space-y-2">
                              <div className="flex items-center justify-between text-xs text-[#77777F]">
                                <span>
                                  Watched {progress.watchedCount} / {progress.totalCount} episodes
                                </span>
                                <span className="font-mono text-[#C5A46D]">{progress.percentage}%</span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-[#09090B] overflow-hidden">
                                <div
                                  className="h-full bg-[#791B24]"
                                  style={{ width: `${progress.percentage}%` }}
                                />
                              </div>

                              <div className="flex items-center justify-between pt-2">
                                <button
                                  onClick={() => handleToggleEpisode(media.id, next.seasonNumber, next.episodeNumber, next.episodeId)}
                                  className="px-4 py-2 rounded-xl bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] text-xs font-semibold uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Mark S{next.seasonNumber} E{next.episodeNumber} As Watched</span>
                                </button>

                                <Link
                                  href={`/tv/${media.slug}`}
                                  className="text-xs text-[#77777F] hover:text-[#EDEAE3] flex items-center gap-1"
                                >
                                  <span>View Show</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </section>
              )}

              {/* UPCOMING THEATRICAL RELEASES QUICK STRIP */}
              {trackedMovieList.length > 0 && (
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                      UPCOMING MOVIE COUNTDOWNS
                    </h3>
                    <button
                      onClick={() => setActiveTab("movie_countdown")}
                      className="text-xs text-[#C5A46D] hover:underline font-mono"
                    >
                      View All Countdowns →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {trackedMovieList.map(({ media, record }) => (
                      <div
                        key={media.id}
                        className="p-5 rounded-2xl bg-[#17171B] border border-white/8 flex items-center gap-4"
                      >
                        <div className="relative w-16 h-24 rounded-lg overflow-hidden shrink-0 bg-[#09090B]">
                          <MediaImage
                            src={media.posterUrl}
                            alt={media.title}
                            fill
                            className="object-cover"
                            mediaType="movie"
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-2">
                          <div>
                            <span className="text-[10px] uppercase font-mono text-[#77777F]">
                              {record.releaseType} • {record.country}
                            </span>
                            <h4 className="font-cinzel text-base font-bold text-[#EDEAE3] truncate">
                              {media.title}
                            </h4>
                          </div>
                          <DynamicCountdown targetDate={record.releaseDate} compact={false} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 2: TV EPISODE TRACKER */}
      {activeTab === "tv_tracker" && (
        <div className="space-y-8 animate-fade-in">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-cinzel text-xl font-bold text-[#EDEAE3]">
                FOLLOWED TELEVISION SERIES
              </h3>
              <p className="text-xs text-[#77777F] mt-0.5">
                Tick individual episodes as you watch them. The system immediately updates your progress and computes your next episode.
              </p>
            </div>
          </div>

          {trackedShowList.length === 0 ? (
            <div className="p-12 sm:p-16 rounded-2xl bg-[#17171B]/50 border border-white/6 text-center space-y-4 max-w-md mx-auto my-6">
              <div className="w-14 h-14 rounded-2xl bg-[#09090B] border border-white/10 flex items-center justify-center mx-auto text-[#C5A46D]">
                <Tv className="w-7 h-7" />
              </div>
              <h4 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                No TV Shows in Tracker
              </h4>
              <p className="text-xs text-[#77777F] leading-relaxed">
                Add your favorite television dramas to check off episodes as you watch and track sequential progression.
              </p>
              <button
                type="button"
                onClick={() => setAddTrackerModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-semibold uppercase tracking-wider transition-all hover:opacity-90 cursor-pointer"
              >
                + Track A TV Show
              </button>
            </div>
          ) : (
            trackedShowList.map(({ media, record, progress }) => {
            const isExpanded = expandedShowId === media.id;

            return (
              <div
                key={media.id}
                className="rounded-2xl bg-[#17171B] border border-white/8 overflow-hidden transition-all"
              >
                {/* Show Summary Header Bar */}
                <div className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6 border-b border-white/5">
                  <div className="flex items-center gap-4">
                    <div className="relative w-16 h-24 rounded-xl overflow-hidden shrink-0 bg-[#09090B] border border-white/10">
                      <MediaImage
                        src={media.posterUrl}
                        alt={media.title}
                        fill
                        className="object-cover"
                        mediaType="tv"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Link
                          href={`/tv/${media.slug || (media.tmdbId ? `tmdb-${media.tmdbId}` : media.id)}`}
                          className="font-cinzel text-xl font-bold text-[#EDEAE3] hover:text-[#C5A46D] transition-colors"
                        >
                          {media.title}
                        </Link>
                        <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/5 text-[#77777F]">
                          {media.network || "TV"}
                        </span>
                      </div>
                      <div className="text-xs text-[#77777F]">
                        {media.seasonsCount || 1} Seasons • {progress.watchedCount}/{progress.totalCount} Episodes Watched
                      </div>

                      {media.tmdbId && seasonRatingsByShow[media.tmdbId]?.some((sr) => sr.rating != null) && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          {seasonRatingsByShow[media.tmdbId]
                            .filter((sr) => sr.rating != null)
                            .sort((a, b) => a.season_number - b.season_number)
                            .map((sr) => (
                              <Link
                                key={sr.season_number}
                                href={`/tv/${media.slug || `tmdb-${media.tmdbId}`}`}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#C5A46D]/10 border border-[#C5A46D]/25 text-[10px] font-mono text-[#C5A46D] hover:border-[#C5A46D]/60 transition-colors"
                                title={`Season ${sr.season_number} personal rating`}
                              >
                                <span>S{sr.season_number}</span>
                                <Star className="w-2.5 h-2.5 fill-[#C5A46D]" />
                                <span>{Number(sr.rating).toFixed(1)}</span>
                              </Link>
                            ))}
                        </div>
                      )}

                      {progress.nextEpisode && (
                        <div className="text-xs text-[#C5A46D] font-medium pt-1">
                          Next: Season {progress.nextEpisode.seasonNumber} Episode {progress.nextEpisode.episodeNumber} — &quot;{progress.nextEpisode.episodeTitle}&quot;
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Actions & Progress Circle/Bar */}
                  <div className="flex items-center gap-4 self-end sm:self-center">
                    <div className="text-right">
                      <div className="font-mono text-lg font-bold text-[#C5A46D]">
                        {progress.percentage}%
                      </div>
                      <div className="text-[10px] uppercase tracking-wider text-[#77777F]">
                        Completed
                      </div>
                    </div>

                    <button
                      onClick={() => setExpandedShowId(isExpanded ? null : media.id)}
                      className="p-3 rounded-xl bg-[#222228] hover:bg-[#303038] text-[#EDEAE3] transition-colors flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider cursor-pointer"
                    >
                      <span>{isExpanded ? "Hide Episodes" : "Manage Episodes"}</span>
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>

                    <button
                      onClick={() => handleUntrackShow(media.id)}
                      className="p-3 rounded-xl bg-[#222228] hover:bg-[#722D35] text-[#77777F] hover:text-[#EDEAE3] transition-colors"
                      title="Untrack series"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Collapsible Seasons & Episodes Checklist */}
                {isExpanded && media.seasons && (
                  <div className="p-6 bg-[#09090B]/60 space-y-6 animate-fade-in">
                    {media.seasons.map((season) => {
                      const seasonEpIds = season.episodes.map((e) => `s${season.seasonNumber}-e${e.episodeNumber}`);
                      const seasonWatchedCount = season.episodes.filter((ep) =>
                        isEpisodeWatched(record.watchedEpisodeIds, season.seasonNumber, ep.episodeNumber, ep.id)
                      ).length;
                      const allSeasonWatched = season.episodes.length > 0 && seasonWatchedCount === season.episodes.length;
                      const seasonPercentage = season.episodes.length > 0 ? Math.round((seasonWatchedCount / season.episodes.length) * 100) : 0;

                      return (
                        <div key={season.seasonNumber} className="space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-white/5 gap-2">
                            <div className="flex items-center gap-3">
                              <span className="font-cinzel text-sm font-bold text-[#EDEAE3]">
                                {season.title}
                              </span>
                              <span className="text-xs font-mono text-[#C5A46D]">
                                {seasonWatchedCount}/{season.episodes.length} Watched ({seasonPercentage}%)
                              </span>
                              <div className="hidden sm:block w-24 h-1.5 rounded-full bg-[#09090B] overflow-hidden">
                                <div
                                  className="h-full bg-[#791B24] transition-all duration-300"
                                  style={{ width: `${seasonPercentage}%` }}
                                />
                              </div>
                            </div>

                            <button
                              onClick={() =>
                                handleMarkSeason(media.id, season.seasonNumber, seasonEpIds, !allSeasonWatched)
                              }
                              className="text-xs text-[#C5A46D] hover:underline font-mono cursor-pointer"
                            >
                              {allSeasonWatched ? "Mark Season Unwatched" : "Mark Whole Season Watched"}
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {season.episodes.map((ep) => {
                              const isWatched = isEpisodeWatched(
                                record.watchedEpisodeIds,
                                season.seasonNumber,
                                ep.episodeNumber,
                                ep.id
                              );
                              return (
                                <div
                                  key={ep.id}
                                  onClick={() => handleToggleEpisode(media.id, season.seasonNumber, ep.episodeNumber, ep.id)}
                                  className={`p-3.5 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                                    isWatched
                                      ? "bg-[#17171B] border-[#C5A46D]/40 text-[#EDEAE3]"
                                      : "bg-[#17171B]/50 border-white/5 text-[#77777F] hover:border-white/20"
                                  }`}
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div
                                      className={`w-5 h-5 rounded flex items-center justify-center border shrink-0 transition-colors ${
                                        isWatched
                                          ? "bg-[#C5A46D] border-[#C5A46D] text-[#09090B]"
                                          : "border-white/20 bg-[#09090B]"
                                      }`}
                                    >
                                      {isWatched && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                    </div>

                                    <div className="min-w-0">
                                      <div className="flex items-center gap-2">
                                        <span className="text-[11px] font-mono text-[#C5A46D]">
                                          E{ep.episodeNumber}
                                        </span>
                                        <span
                                          className={`text-xs font-semibold truncate ${
                                            isWatched ? "text-[#EDEAE3]" : "text-[#77777F]"
                                          }`}
                                        >
                                          {ep.title}
                                        </span>
                                      </div>
                                      <div className="text-[10px] text-[#77777F] truncate">
                                        {ep.runtimeMinutes ? `${ep.runtimeMinutes} min • ` : ""}{ep.airDate}
                                      </div>
                                    </div>
                                  </div>

                                  <span className="text-[10px] font-mono shrink-0 ml-2">
                                    {isWatched ? "Watched" : "Unwatched"}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }))}
        </div>
      )}

      {/* TAB 3: MOVIE RELEASE COUNTDOWNS */}
      {activeTab === "movie_countdown" && (
        <div className="space-y-6 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-cinzel text-xl font-bold text-[#EDEAE3]">
                UPCOMING THEATRICAL & DIGITAL PREMIERES
              </h3>
              <p className="text-xs text-[#77777F] mt-0.5">
                Dynamic live countdowns calculated directly from verified official premiere dates.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setOnlyUpcomingMovies(!onlyUpcomingMovies)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-mono transition-all flex items-center gap-1.5 cursor-pointer self-start sm:self-auto ${
                onlyUpcomingMovies
                  ? "bg-[#C5A46D]/20 border-[#C5A46D] text-[#C5A46D]"
                  : "bg-[#17171B] border-white/10 text-[#77777F]"
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>{onlyUpcomingMovies ? "Upcoming Premieres Only" : "Show All Tracked"}</span>
            </button>
          </div>

          {trackedMovieList.length === 0 ? (
            <div className="p-12 sm:p-16 rounded-2xl bg-[#17171B]/50 border border-white/6 text-center space-y-4 max-w-md mx-auto my-6">
              <div className="w-14 h-14 rounded-2xl bg-[#09090B] border border-white/10 flex items-center justify-center mx-auto text-[#C5A46D]">
                <Clock className="w-7 h-7" />
              </div>
              <h4 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                No Movie Countdowns Active
              </h4>
              <p className="text-xs text-[#77777F] leading-relaxed">
                Add upcoming releases to watch live countdown clocks tick toward their confirmed premiere day.
              </p>
              <button
                type="button"
                onClick={() => setAddTrackerModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-semibold uppercase tracking-wider transition-all hover:opacity-90 cursor-pointer"
              >
                + Track A Movie Premiere
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {trackedMovieList
                .filter(({ media, record }) => {
                  if (!onlyUpcomingMovies) return true;
                  const target = new Date(record.releaseDate || media.releaseDate || "").getTime();
                  return now !== null && target > now;
                })
                .map(({ media, record }) => (
                <div
                  key={media.id}
                  className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4 flex flex-col justify-between"
                >
                  <div className="flex gap-4">
                    <div className="relative w-20 h-30 rounded-xl overflow-hidden shrink-0 bg-[#09090B] border border-white/10">
                      <MediaImage
                        src={media.posterUrl}
                        alt={media.title}
                        fill
                        className="object-cover"
                        mediaType="movie"
                      />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-white/5 text-[#C5A46D]">
                        {record.releaseType} PREMIERE
                      </span>
                      <h4 className="font-cinzel text-lg font-bold text-[#EDEAE3] truncate">
                        {media.title}
                      </h4>
                      <p className="text-xs text-[#77777F]">
                        Release Date: {formatReleaseDate(record.releaseDate)}
                      </p>
                      <p className="text-[11px] text-[#77777F] line-clamp-2">
                        {media.synopsis}
                      </p>
                    </div>
                  </div>

                  {/* Dynamic Countdown */}
                  <div className="pt-3 border-t border-white/5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F]">
                        Time Until Premiere:
                      </span>
                      <button
                        onClick={() => handleToggleMovieReminder(media.id)}
                        className={`text-xs flex items-center gap-1.5 px-3 py-1 rounded-lg border transition-all ${
                          record.reminderEnabled
                            ? "bg-[#C5A46D]/20 border-[#C5A46D] text-[#C5A46D]"
                            : "bg-[#222228] border-white/5 text-[#77777F]"
                        }`}
                      >
                        {record.reminderEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                        <span>{record.reminderEnabled ? "Reminder Active" : "Set Reminder"}</span>
                      </button>
                    </div>

                    <DynamicCountdown targetDate={record.releaseDate} />

                    <div className="flex items-center justify-between pt-2">
                      <button
                        onClick={() => handleSetMovieWatched(media.id, !record.isWatched)}
                        className="text-xs text-[#77777F] hover:text-[#EDEAE3] underline cursor-pointer"
                      >
                        {record.isWatched ? "Mark Unwatched" : "Mark as Watched"}
                      </button>

                      <button
                        onClick={() => handleUntrackMovie(media.id)}
                        className="text-xs text-[#77777F] hover:text-[#9C323D] flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: UPCOMING EPISODE SCHEDULE */}
      {activeTab === "schedule" && (
        <div className="space-y-6 animate-fade-in">
          <div>
            <h3 className="font-cinzel text-xl font-bold text-[#EDEAE3]">
              UPCOMING EPISODE BROADCAST SCHEDULE
            </h3>
            <p className="text-xs text-[#77777F] mt-0.5">
              Verified episodic broadcast dates across streaming platforms and television networks.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {liveEpisodes.map((item) => (
              <div
                key={item.id}
                className="p-5 rounded-2xl bg-[#17171B] border border-white/8 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#09090B]">
                    <MediaImage
                      src={item.stillUrl || item.showPoster}
                      alt={item.episodeTitle}
                      fill
                      className="object-cover"
                      mediaType="tv"
                    />
                    <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/80 backdrop-blur-md text-[10px] font-mono text-[#C5A46D] z-10">
                      {item.network || "TV"}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-mono uppercase text-[#77777F] block">
                      {item.showTitle} • S{item.seasonNumber} E{item.episodeNumber}
                    </span>
                    <h4 className="font-cinzel text-base font-bold text-[#EDEAE3]">
                      &quot;{item.episodeTitle}&quot;
                    </h4>
                    <p className="text-xs text-[#77777F] line-clamp-2 mt-1">
                      {item.synopsis}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/5 space-y-2">
                  <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F] block">
                    Broadcast Countdown:
                  </span>
                  <DynamicCountdown targetDate={item.airDate} compact={true} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: ARCHIVE & PAUSED */}
      {activeTab === "archive" && (
        <div className="p-12 rounded-2xl bg-[#17171B]/50 border border-white/8 text-center space-y-3">
          <Layers className="w-10 h-10 text-[#77777F] mx-auto" />
          <h4 className="font-cinzel text-base font-bold text-[#EDEAE3]">
            ARCHIVED & COMPLETED TITLES
          </h4>
          <p className="text-xs text-[#77777F] max-w-md mx-auto">
            When you complete 100% of a television series or mark an upcoming release as watched, it moves here for historic record keeping.
          </p>
        </div>
      )}

      {/* MODAL: ADD NEW TITLE TO NOIRTRACKER */}
      {addTrackerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl animate-fade-in">
          <div
            className="absolute inset-0"
            onClick={() => setAddTrackerModalOpen(false)}
          />
          <div className="relative w-full max-w-xl rounded-2xl bg-[#17171B] border border-white/10 p-6 z-10 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-white/8">
              <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                ADD TITLE TO NOIRTRACKER
              </h3>
              <button
                onClick={() => setAddTrackerModalOpen(false)}
                className="text-xs text-[#77777F] hover:text-[#EDEAE3]"
              >
                Close
              </button>
            </div>

            {/* Upcoming Content Only Toggle */}
            <div className="p-3.5 rounded-xl bg-[#09090B] border border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#C5A46D]/15 flex items-center justify-center text-[#C5A46D] shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-[#EDEAE3] block">
                    Track Upcoming Content Only
                  </span>
                  <span className="text-[11px] text-[#77777F] block">
                    Restricts tracking exclusively to pending theatrical releases &amp; upcoming series premieres
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTrackUpcomingOnly(!trackUpcomingOnly)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  trackUpcomingOnly ? "bg-[#C5A46D]" : "bg-[#222228]"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-[#09090B] shadow ring-0 transition duration-200 ease-in-out ${
                    trackUpcomingOnly ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F]" />
              <input
                type="text"
                value={modalQuery}
                onChange={(e) => {
                  setModalResults([]);
                  setIsSearchingModal(Boolean(e.target.value.trim()));
                  setModalQuery(e.target.value);
                }}
                placeholder={
                  trackUpcomingOnly
                    ? "Search TMDB for upcoming films or series pending release..."
                    : "Search TMDB for any film or series to track..."
                }
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
              />
              {isSearchingModal && (
                <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#C5A46D] animate-spin" />
              )}
            </div>

            <p className="text-xs text-[#77777F] flex items-center justify-between">
              <span>
                {modalQuery.trim()
                  ? "TMDB Search Results:"
                  : trackUpcomingOnly
                  ? "Upcoming Anticipated Titles (Pending Release):"
                  : "Curated Quick Add:"}
              </span>
              <span className="text-[10px] text-[#C5A46D] font-mono">
                {modalQuery.trim() ? "Live Search" : trackUpcomingOnly ? "Pending Premieres" : "Catalog"}
              </span>
            </p>

            <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
              {modalQuery.trim() && modalResults.length === 0 && !isSearchingModal && (
                <p className="py-8 text-center text-xs text-[#77777F]">
                  No TMDB titles found. Try another title or spelling.
                </p>
              )}

              {/* Quick-add upcoming titles when query is empty */}
              {!modalQuery.trim() && trackUpcomingOnly && (
                <>
                  {isLoadingUpcomingSuggestions && (
                    <div className="py-8 text-center text-xs text-[#77777F] flex items-center justify-center gap-2">
                      <Loader2 className="w-4 h-4 text-[#C5A46D] animate-spin" />
                      <span>Loading upcoming pending releases...</span>
                    </div>
                  )}
                  {upcomingSuggestions.map((item) => {
                    const isTrackedMovie = !!trackedMovies[item.id];
                    const isTrackedShow = !!trackedShows[item.id];
                    const isTracked = isTrackedMovie || isTrackedShow;

                    return (
                      <div
                        key={item.id}
                        className="p-3 rounded-xl bg-[#09090B] border border-white/5 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative w-10 h-14 rounded overflow-hidden shrink-0 bg-[#17171B]">
                            <MediaImage
                              src={item.posterUrl}
                              alt={item.title}
                              fill
                              className="object-cover"
                              mediaType={item.type}
                            />
                          </div>
                          <div className="min-w-0">
                            <span className="font-semibold text-[#EDEAE3] block truncate">
                              {item.title}
                            </span>
                            <span className="text-[10px] font-mono text-[#C5A46D]">
                              Release: {item.releaseDate || item.releaseYear} • {item.type.toUpperCase()}
                            </span>
                          </div>
                        </div>

                        {isTracked ? (
                          <span className="text-[11px] font-mono text-[#C5A46D] px-2.5 py-1 rounded bg-[#C5A46D]/15 flex items-center gap-1 shrink-0">
                            <Check className="w-3 h-3 text-[#C5A46D]" />
                            <span>Tracked</span>
                          </span>
                        ) : (
                          <button
                            onClick={() => handleTrackItem(item)}
                            disabled={trackingId === item.id}
                            className="px-3 py-1.5 rounded-lg bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                          >
                            {trackingId === item.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <span>+ Track Upcoming</span>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </>
              )}

              {/* Searched TMDB results */}
              {modalQuery.trim() &&
                modalResults.map((item) => {
                  const isTrackedMovie = !!trackedMovies[item.id];
                  const isTrackedShow = !!trackedShows[item.id];
                  const isTracked = isTrackedMovie || isTrackedShow;
                  const isUpcoming = isItemUpcoming(item);
                  const isRestrictedByUpcomingMode = trackUpcomingOnly && !isUpcoming;

                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-[#09090B] border border-white/5 flex items-center justify-between text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative w-10 h-14 rounded overflow-hidden shrink-0 bg-[#17171B]">
                          <MediaImage
                            src={item.posterUrl}
                            alt={item.title}
                            fill
                            className="object-cover"
                            mediaType={item.type}
                          />
                        </div>
                        <div className="min-w-0">
                          <span className="font-semibold text-[#EDEAE3] block truncate">
                            {item.title}
                          </span>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[10px] text-[#77777F] font-mono">
                              {item.releaseYear} • {item.type.toUpperCase()}
                            </span>
                            {isRestrictedByUpcomingMode && (
                              <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-white/5 text-[#77777F]">
                                Already Released
                              </span>
                            )}
                            {isUpcoming && (
                              <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#C5A46D]/15 text-[#C5A46D]">
                                Upcoming Premiere
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {isTracked ? (
                        <span className="text-[11px] font-mono text-[#C5A46D] px-2.5 py-1 rounded bg-[#C5A46D]/15 flex items-center gap-1 shrink-0">
                          <Check className="w-3 h-3 text-[#C5A46D]" />
                          <span>Tracked</span>
                        </span>
                      ) : isRestrictedByUpcomingMode ? (
                        <button
                          onClick={() => {
                            setTrackUpcomingOnly(false);
                            handleTrackItem(item);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] font-mono text-[10px] cursor-pointer shrink-0 border border-white/5 transition-all"
                          title="Click to track this title"
                        >
                          + Track
                        </button>
                      ) : (
                        <button
                          onClick={() => handleTrackItem(item)}
                          disabled={trackingId === item.id}
                          className="px-3 py-1.5 rounded-lg bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                        >
                          {trackingId === item.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <span>+ Track</span>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      <CompletionDialog
        prompt={completionPrompt}
        onClose={() => setCompletionPrompt(null)}
      />
    </div>
  );
}
