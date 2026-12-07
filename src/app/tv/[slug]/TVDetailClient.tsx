"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Star,
  Play,
  Bookmark,
  Check,
  Clock,
  Calendar,
  Globe,
  Tv,
  Sparkles,
  Heart,
  X,
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Layers,
  MessageSquare,
  Radio,
  Flag,
  ExternalLink,
} from "lucide-react";
import { MediaItem, WatchlistStatus, TVSeason, TVEpisode, TVmazeShowInfo, TVmazeEpisode, UserReview } from "@/types";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import InteractiveStarRating from "@/components/media/InteractiveStarRating";
import RichReviewEditor, { SafeReviewMarkdown } from "@/components/media/RichReviewEditor";
import FriendsTitleActivity from "@/components/media/FriendsTitleActivity";
import MediaHorizontalRow from "@/components/media/MediaHorizontalRow";
import AwardsSection from "@/components/media/AwardsSection";
import AfterCreditsModal from "@/components/media/AfterCreditsModal";
import WatchProviderPanel from "@/components/media/WatchProviderPanel";
import ExternalRatingsPanel from "@/components/media/ExternalRatingsPanel";
import ReactionPicker from "@/components/community/ReactionPicker";
import ReportModal from "@/components/community/ReportModal";
import ReviewCommentsSection from "@/components/community/ReviewCommentsSection";
import SeasonRatingReviewPanel from "@/components/media/SeasonRatingReviewPanel";

interface TVDetailClientProps {
  show: MediaItem;
  relatedShows: MediaItem[];
}

export default function TVDetailClient({
  show,
  relatedShows,
}: TVDetailClientProps) {
  const {
    currentUser,
    userRatings,
    setRating,
    removeRating,
    watchlist,
    watchedMediaIds,
    watchedSeasons,
    toggleSeasonWatchedStandalone,
    setWatchlistStatus,
    reviews,
    addReview,
    toggleLikeReview,
    trackedShows,
    trackShow,
    untrackShow,
    toggleEpisodeWatched,
    markSeasonWatched,
    cacheMedia,
    showToast,
  } = useCinnoirStore();

  const [selectedScope, setSelectedScope] = useState<"series" | number>("series");
  const [selectedSeasonNumber, setSelectedSeasonNumber] = useState(1);
  const [isTrailerOpen, setIsTrailerOpen] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [isPublishingReview, setIsPublishingReview] = useState(false);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});
  const [dbReviews, setDbReviews] = useState<UserReview[]>([]);
  const [reportingTarget, setReportingTarget] = useState<{ id: string; type: "review" } | null>(null);
  const [afterCreditsOpen, setAfterCreditsOpen] = useState(false);

  const personalRating =
    userRatings[show.id]?.rating ??
    (show.tmdbId ? userRatings[String(show.tmdbId)]?.rating : undefined) ??
    0;

  // TVmaze Supplementary Data States
  const [tvmazeInfo, setTvmazeInfo] = useState<TVmazeShowInfo | null>(null);
  const [tvmazeEpisodes, setTvmazeEpisodes] = useState<Record<number, TVmazeEpisode[]>>({});

  const watchlistItem = watchlist[show.id] || (show.tmdbId ? watchlist[String(show.tmdbId)] : undefined);
  const currentStatus = watchlistItem?.status;
  const trackedShowRecord = trackedShows[show.id];
  const isTracked = Boolean(trackedShowRecord);
  const watchedSet = useMemo(() => new Set(trackedShowRecord?.watchedEpisodeIds || []), [trackedShowRecord?.watchedEpisodeIds]);
  const uniqueWatchedCount = useMemo(() => {
    if (!trackedShowRecord?.watchedEpisodeIds) return 0;
    const unique = new Set(
      trackedShowRecord.watchedEpisodeIds.map((id) => {
        const m = id.match(/s(\d+)[-_]?e(\d+)/i) || id.match(/ep?[-_]?(\d+)[-_](\d+)/i);
        return m ? `s${m[1]}-e${m[2]}`.toLowerCase() : id.toLowerCase();
      })
    );
    return unique.size;
  }, [trackedShowRecord?.watchedEpisodeIds]);

  const isEpisodeWatched = (epId: string, seasonNum: number, epNum: number) => {
    if (!trackedShowRecord?.watchedEpisodeIds) return false;
    const tag = `s${seasonNum}-e${epNum}`.toLowerCase();
    return (
      watchedSet.has(epId) ||
      watchedSet.has(tag) ||
      trackedShowRecord.watchedEpisodeIds.some(
        (id) => id === epId || id.toLowerCase().endsWith(tag) || id.toLowerCase() === tag
      )
    );
  };

  const handleToggleTracker = () => {
    cacheMedia(show);
    if (isTracked) {
      untrackShow(show.id);
    } else {
      trackShow(show.id, "watching");
    }
  };

  const handleToggleEpisode = (episodeId: string) => {
    cacheMedia(show);
    if (!isTracked) {
      trackShow(show.id, "watching");
    }
    toggleEpisodeWatched(show.id, episodeId);
  };

  // Fetch Supplementary TVmaze Show Schedule & Metadata
  useEffect(() => {
    let isMounted = true;
    const query = new URLSearchParams({
      title: show.title,
      year: String(show.releaseYear || ""),
    });
    if (show.imdbId) query.set("imdbId", show.imdbId);
    if (show.tvdbId) query.set("tvdbId", String(show.tvdbId));

    fetch(`/api/media/tv-schedule/${show.tmdbId}?${query.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && data?.showInfo) {
          setTvmazeInfo(data.showInfo);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [show.tmdbId, show.imdbId, show.tvdbId, show.title, show.releaseYear]);

  // Fetch Supplementary Season Episodes from TVmaze when season changes
  useEffect(() => {
    let isMounted = true;
    const query = new URLSearchParams({
      title: show.title,
      season: String(selectedSeasonNumber),
    });
    if (show.imdbId) query.set("imdbId", show.imdbId);
    if (show.tvdbId) query.set("tvdbId", String(show.tvdbId));

    fetch(`/api/media/tv-episodes/${show.tmdbId}?${query.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && Array.isArray(data?.episodes)) {
          setTvmazeEpisodes((prev) => ({
            ...prev,
            [selectedSeasonNumber]: data.episodes,
          }));
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [show.tmdbId, show.imdbId, show.tvdbId, show.title, selectedSeasonNumber]);

  // Load reviews from database
  useEffect(() => {
    fetch(`/api/reviews?mediaId=${encodeURIComponent(show.id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.reviews && Array.isArray(data.reviews)) {
          setDbReviews(
            data.reviews.map(
              (r: {
                id: string;
                media_id: string;
                rating: number;
                review_text: string;
                contains_spoilers: boolean;
                created_at: string;
                likes_count: number;
                is_liked_by_current_user?: boolean;
                profiles?: { username?: string; display_name?: string; avatar_url?: string | null };
              }) => ({
                id: r.id,
                mediaId: r.media_id,
                mediaTitle: show.title,
                mediaType: "tv" as const,
                mediaPoster: show.posterUrl,
                mediaYear: show.releaseYear,
                authorName: r.profiles?.display_name || r.profiles?.username || "Curator",
                authorUsername: r.profiles?.username || "curator",
                authorAvatar:
                  r.profiles?.avatar_url ||
                  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80",
                rating: r.rating as 1 | 2 | 3 | 4 | 5,
                reviewText: r.review_text,
                containsSpoilers: r.contains_spoilers,
                createdAt: r.created_at,
                likesCount: r.likes_count || 0,
                isLikedByCurrentUser: Boolean(r.is_liked_by_current_user),
              })
            )
          );
        }
      })
      .catch(() => {});
  }, [show.id, show.title, show.posterUrl, show.releaseYear]);

  // TV Reviews: merge store reviews and db reviews, deduplicated by id
  const showReviews = useMemo(() => {
    const local = reviews.filter((r) => r.mediaId === show.id);
    const seen = new Set(local.map((r) => r.id));
    const merged = [...local];
    for (const d of dbReviews) {
      if (!seen.has(d.id)) {
        merged.push(d);
        seen.add(d.id);
      }
    }
    return merged;
  }, [reviews, dbReviews, show.id]);

  // Genuine provider seasons and episodes
  const seasons: TVSeason[] = show.seasons && show.seasons.length > 0 ? show.seasons : [];
  const activeSeason =
    seasons.find((s) => s.seasonNumber === selectedSeasonNumber) || seasons[0] || null;

  const activeSeasonEpisodeIds = useMemo(
    () => (activeSeason?.episodes || []).map((ep) => ep.id),
    [activeSeason]
  );
  const isEntireSeasonWatched = useMemo(
    () =>
      activeSeasonEpisodeIds.length > 0 &&
      (activeSeason?.episodes || []).every((ep) =>
        isEpisodeWatched(ep.id, selectedSeasonNumber, ep.episodeNumber)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeSeasonEpisodeIds, activeSeason, selectedSeasonNumber, trackedShowRecord?.watchedEpisodeIds]
  );

  const isStandaloneSeasonWatched = Boolean(
    (watchedSeasons[show.id] || []).includes(selectedSeasonNumber)
  );
  const isSelectedSeasonWatched = isStandaloneSeasonWatched || isEntireSeasonWatched;

  const handleToggleSeasonWatched = () => {
    cacheMedia(show);
    const nextWatched = !isSelectedSeasonWatched;
    toggleSeasonWatchedStandalone(show.id, show.tmdbId, selectedSeasonNumber, nextWatched);
    // Only sync episode checkboxes if the user has explicitly started tracking in NOIRTRACKER
    if (isTracked && activeSeasonEpisodeIds.length > 0) {
      markSeasonWatched(show.id, activeSeasonEpisodeIds, nextWatched);
    }
  };

  const isAlreadyWatched = Boolean(
    watchedMediaIds[show.id] ||
      userRatings[show.id]?.rating ||
      trackedShows[show.id]?.status === "completed"
  );

  // Keyboard shortcut: 'W' toggles watchlist when not typing
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) {
        return;
      }
      if (e.key.toLowerCase() === "w") {
        e.preventDefault();
        handleStatusChange("want_to_watch");
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  const handleStatusChange = async (status: WatchlistStatus) => {
    if (status === "watched") {
      cacheMedia(show);
      setWatchlistStatus(show.id, "watched");
      try {
        await fetch("/api/user/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mediaId: show.id,
            status: "watched",
            tmdbId: show.tmdbId,
            mediaType: "tv",
            title: show.title,
            releaseYear: show.releaseYear,
            posterPath: show.posterUrl,
            backdropPath: show.backdropUrl,
          }),
        });
      } catch {
        // Optimistic update
      }
      return;
    }

    if (isAlreadyWatched) {
      showToast(
        "Already Watched",
        `${show.title} is already in your watched history and cannot be added to your Watchlist.`,
        "crimson"
      );
      return;
    }

    const nextStatus = currentStatus === "want_to_watch" ? null : "want_to_watch";
    setWatchlistStatus(show.id, nextStatus);

    try {
      if (nextStatus) {
        const res = await fetch("/api/user/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mediaId: show.id,
            status: "want_to_watch",
            tmdbId: show.tmdbId,
            mediaType: "tv",
            title: show.title,
            releaseYear: show.releaseYear,
            posterPath: show.posterUrl,
            backdropPath: show.backdropUrl,
          }),
        });
      } else {
        await fetch(`/api/user/watchlist?mediaId=${encodeURIComponent(show.id)}`, {
          method: "DELETE",
        });
      }
    } catch {
      // Optimistic update persists locally in store
    }
  };

  const handleReviewSubmit = async (payload: {
    title: string;
    text: string;
    rating: number;
    containsSpoilers: boolean;
  }) => {
    setIsPublishingReview(true);
    try {
      const formattedText = payload.title
        ? `## ${payload.title}\n\n${payload.text}`
        : payload.text;

      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaId: show.id,
          rating: payload.rating,
          reviewTitle: payload.title,
          reviewText: payload.text,
          containsSpoilers: payload.containsSpoilers,
          tmdbId: show.tmdbId,
          mediaType: "tv",
          title: show.title,
          releaseYear: show.releaseYear,
          posterPath: show.posterUrl,
          backdropPath: show.backdropUrl,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Sign in to publish your critique to the database.");
      }

      addReview({
        mediaId: show.id,
        mediaTitle: show.title,
        mediaType: "tv",
        mediaPoster: show.posterUrl,
        mediaYear: show.releaseYear,
        authorName: currentUser?.displayName || currentUser?.username || "Cinephile",
        authorUsername: currentUser?.username || "cinephile",
        authorAvatar: currentUser?.avatarUrl || "",
        rating: payload.rating as 1 | 2 | 3 | 4 | 5,
        reviewText: formattedText,
        containsSpoilers: payload.containsSpoilers,
      });

      setRating(show.id, payload.rating as 1 | 2 | 3 | 4 | 5);
      setShowReviewForm(false);
      showToast("Critique Published", "Your series review has been saved to your vault.", "gold");
    } finally {
      setIsPublishingReview(false);
    }
  };

  return (
    <div className="w-full min-h-screen bg-transparent pb-24 text-[#EDEAE3] relative z-1">
      {/* 1. CINEMATIC FULL-WIDTH HERO BACKDROP */}
      <div className="relative w-full h-[65vh] sm:h-[75vh] overflow-hidden bg-[#09090B]">
        <Image
          src={show.backdropUrl}
          alt={show.title}
          fill
          priority
          className="object-cover object-top opacity-50 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090B] via-transparent to-transparent w-full sm:w-1/2" />

        {/* Play Trailer Button */}
        {show.trailerUrl && (
          <button
            onClick={() => setIsTrailerOpen(true)}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex items-center gap-2.5 px-5 py-3 rounded-full bg-[#09090B]/90 hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] border border-white/20 hover:border-[#C5A46D] font-semibold text-xs tracking-wider uppercase transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Watch Trailer</span>
          </button>
        )}
      </div>

      {/* 2. LAYERED TV SHOW HEADER */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-44 sm:-mt-56 relative z-30">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12">
          {/* Left: Poster & Watchlist Actions */}
          <div className="md:col-span-4 lg:col-span-3 space-y-4">
            <div className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-[#17171B] border-2 border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.9)]">
              <Image
                src={
                  selectedScope !== "series" && activeSeason?.posterUrl
                    ? activeSeason.posterUrl
                    : show.posterUrl
                }
                alt={
                  selectedScope !== "series" && activeSeason?.title
                    ? `${show.title} — ${activeSeason.title}`
                    : show.title
                }
                fill
                priority
                className="object-cover"
              />
            </div>

            {/* Watchlist & Watched Controls (independent of NOIRTRACKER) */}
            <div className="p-4 rounded-xl bg-[#17171B]/90 border border-white/8 space-y-2.5">
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F] block">
                {selectedScope === "series"
                  ? "Series Library & Status"
                  : `Season ${selectedScope} Status`}
              </span>
              {selectedScope === "series" ? (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    onClick={() => handleStatusChange("want_to_watch")}
                    disabled={isAlreadyWatched}
                    title={
                      isAlreadyWatched
                        ? "Already watched — cannot be added to future Watchlist"
                        : "Save to your future Watchlist"
                    }
                    className={`py-2 px-3 rounded-lg border font-medium transition-all ${
                      isAlreadyWatched
                        ? "bg-[#222228]/50 border-white/5 text-[#77777F] cursor-not-allowed opacity-70"
                        : currentStatus === "want_to_watch"
                        ? "bg-[#C5A46D] text-[#09090B] border-[#C5A46D]"
                        : "bg-[#222228] border-white/5 text-[#EDEAE3] hover:border-white/20"
                    }`}
                  >
                    {isAlreadyWatched
                      ? "Already Watched"
                      : currentStatus === "want_to_watch"
                      ? "In Watchlist"
                      : "Add to Watchlist"}
                  </button>
                  <button
                    onClick={() => handleStatusChange("watched")}
                    className={`py-2 px-3 rounded-lg border font-medium transition-all cursor-pointer ${
                      isAlreadyWatched
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                        : "bg-[#222228] border-white/5 text-[#EDEAE3] hover:border-white/20"
                    }`}
                  >
                    {isAlreadyWatched ? "Watched" : "Mark as Watched"}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleToggleSeasonWatched}
                  className={`w-full py-2.5 px-3 rounded-lg border text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                    isSelectedSeasonWatched
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                      : "bg-[#222228] border-white/10 text-[#EDEAE3] hover:border-white/25"
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {isSelectedSeasonWatched
                      ? `Season ${selectedScope} Watched`
                      : `Mark Season ${selectedScope} Watched`}
                  </span>
                </button>
              )}
              {currentUser && (
                <button
                  type="button"
                  onClick={() => setAfterCreditsOpen(true)}
                  className="w-full py-1.5 px-3 rounded-lg bg-[#09090B] hover:bg-[#222228] border border-white/10 text-[11px] text-[#C5A46D] font-medium transition-colors cursor-pointer"
                >
                  After Credits (Optional Private Reflection)
                </button>
              )}
            </div>
            <AfterCreditsModal
              isOpen={afterCreditsOpen}
              onClose={() => setAfterCreditsOpen(false)}
              mediaId={show.id}
              mediaType="tv"
              title={show.title}
            />

            {/* NOIRTRACKER TV Tracking Strip */}
            <div className="p-4 rounded-xl bg-[#17171B]/90 border border-white/8 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-mono tracking-wider text-[#C5A46D] block">
                  NOIRTRACKER
                </span>
                {isTracked && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C5A46D]/20 text-[#C5A46D]">
                    {uniqueWatchedCount} Episodes Logged
                  </span>
                )}
              </div>
              <button
                onClick={handleToggleTracker}
                className={`w-full py-2.5 px-3 rounded-lg border font-semibold text-xs tracking-wider uppercase transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  isTracked
                    ? "bg-[#C5A46D] text-[#09090B] border-[#C5A46D] shadow-[0_0_15px_rgba(197,164,109,0.3)]"
                    : "bg-[#222228] border-white/10 text-[#EDEAE3] hover:border-[#C5A46D] hover:text-[#C5A46D]"
                }`}
              >
                <Tv className="w-4 h-4" />
                <span>{isTracked ? "Tracking in NOIRTRACKER" : "Start Tracking"}</span>
              </button>
              <Link
                href="/noirtracker"
                className="text-[10px] text-[#77777F] hover:text-[#EDEAE3] flex items-center justify-center gap-1 transition-colors pt-1"
              >
                <span>View in NOIRTRACKER</span>
                <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {/* Right: Title, Specs, Rating, Synopsis */}
          <div className="md:col-span-8 lg:col-span-9 space-y-8">
            <div>
              {show.tagline && (
                <p className="font-cinzel text-xs sm:text-sm tracking-[0.2em] text-[#C5A46D] uppercase mb-2 font-medium">
                  "{show.tagline}"
                </p>
              )}

              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="font-cinzel text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#EDEAE3]">
                    {show.title}
                  </h1>
                  {selectedScope !== "series" && activeSeason && (
                    <p className="text-sm font-medium text-[#C5A46D] mt-1">
                      {activeSeason.title || `Season ${selectedScope}`} · {activeSeason.episodeCount || activeSeason.episodes.length} Episodes
                    </p>
                  )}
                </div>

                {/* Primary Season / Scope Selector Dropdown */}
                {seasons.length > 0 && (
                  <div className="shrink-0">
                    <label htmlFor="primary-season-selector" className="sr-only">
                      Select Series or Season
                    </label>
                    <select
                      id="primary-season-selector"
                      value={selectedScope === "series" ? "series" : String(selectedScope)}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === "series") {
                          setSelectedScope("series");
                        } else {
                          const sNum = Number(val);
                          setSelectedScope(sNum);
                          setSelectedSeasonNumber(sNum);
                        }
                      }}
                      className="px-4 py-2.5 rounded-xl bg-[#17171B] border border-white/15 hover:border-[#C5A46D]/60 text-sm font-medium text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D] cursor-pointer min-w-[190px]"
                    >
                      <option value="series">Entire TV Show</option>
                      {seasons.map((s) => (
                        <option key={s.seasonNumber} value={String(s.seasonNumber)}>
                          {s.title && !/^season\s+\d+$/i.test(s.title)
                            ? `Season ${s.seasonNumber} — ${s.title}`
                            : `Season ${s.seasonNumber}`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Vital Specs */}
              <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs sm:text-sm text-[#77777F] mt-3">
                <span className="text-[#EDEAE3] font-semibold">{show.releaseYear}</span>
                <span>•</span>
                <span className="flex items-center gap-1 text-[#EDEAE3]">
                  <Tv className="w-3.5 h-3.5 text-[#C5A46D]" /> {show.seasonsCount || 1} Seasons
                </span>
                <span>•</span>
                <span>{show.episodesCount || 10} Episodes</span>
                <span>•</span>
                <span>{show.language}</span>
                <span>•</span>
                <span>{show.country}</span>
                <span>•</span>
                <span className="capitalize px-2 py-0.5 rounded bg-white/5 text-[#EDEAE3]">
                  {show.releaseStatus}
                </span>
                {show.imdbId && (
                  <>
                    <span>•</span>
                    <a
                      href={`https://www.imdb.com/title/${show.imdbId}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#F5C518]/15 hover:bg-[#F5C518]/25 border border-[#F5C518]/30 text-[#F5C518] text-xs font-mono font-bold transition-colors"
                      title="View show on IMDb"
                    >
                      <span>IMDb</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </>
                )}
              </div>

              {/* Genre Pills */}
              <div className="flex flex-wrap gap-2 mt-4">
                {show.genres.map((genre) => (
                  <Link
                    key={genre}
                    href={`/discover?genre=${encodeURIComponent(genre)}`}
                    className="px-3 py-1 rounded-full bg-[#17171B] border border-white/10 hover:border-[#C5A46D] text-xs font-medium text-[#EDEAE3] transition-colors"
                  >
                    {genre}
                  </Link>
                ))}
              </div>
            </div>

            {/* Interactive Rating Area (switches dynamically between Entire Series and Selected Season) */}
            {selectedScope === "series" ? (
              <div className="p-5 sm:p-6 rounded-2xl bg-[#17171B]/80 border border-white/8 space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                  <InteractiveStarRating
                    value={personalRating}
                    onChange={(r) => {
                      cacheMedia(show);
                      setRating(show.id, r as 1 | 2 | 3 | 4 | 5);
                    }}
                    onClear={() => removeRating(show.id)}
                    size="lg"
                    label="Your Series Rating (5-Star Scale)"
                  />

                  <div className="flex flex-wrap items-center gap-3">
                    <ExternalRatingsPanel
                      type="tv"
                      tmdbId={show.tmdbId}
                      imdbId={show.imdbId}
                      tmdbScore={show.communityRating}
                      title={show.title}
                      year={show.releaseYear}
                    />

                    <button
                      onClick={() => setShowReviewForm(!showReviewForm)}
                      className="px-4 py-2 rounded-lg bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] text-xs font-semibold transition-colors flex items-center gap-2 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{showReviewForm ? "Close Editor" : "Write Review"}</span>
                    </button>
                  </div>
                </div>

                {showReviewForm && (
                  <div className="pt-2 animate-fade-in">
                    <RichReviewEditor
                      mediaId={show.id}
                      initialRating={personalRating || 4}
                      onSubmit={handleReviewSubmit}
                      isSubmitting={isPublishingReview}
                    />
                  </div>
                )}
              </div>
            ) : (
              show.tmdbId &&
              activeSeason && (
                <SeasonRatingReviewPanel
                  tvTmdbId={show.tmdbId}
                  showTitle={show.title}
                  overallSeriesRating={personalRating > 0 ? personalRating : undefined}
                  activeSeason={activeSeason}
                  watchedEpisodeCount={
                    (activeSeason.episodes || []).filter((ep) =>
                      isEpisodeWatched(ep.id, selectedSeasonNumber, ep.episodeNumber)
                    ).length
                  }
                  totalEpisodeCount={(activeSeason.episodes || []).length}
                />
              )
            )}

            {/* TVmaze Supplementary Broadcast Schedule Card */}
            {tvmazeInfo && (
              <div className="p-4 rounded-2xl bg-[#17171B] border border-white/8 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-white/5">
                  <span className="font-cinzel text-xs font-bold text-[#EDEAE3] flex items-center gap-1.5 uppercase tracking-wider">
                    <Radio className="w-3.5 h-3.5 text-[#C5A46D]" />
                    <span>BROADCAST SCHEDULE & STATUS</span>
                  </span>
                  <span className="text-[10px] font-mono text-[#77777F] uppercase tracking-wider">
                    Verified via TVmaze
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="text-[10px] text-[#77777F] uppercase font-mono block">Status</span>
                    <span className="text-[#EDEAE3] font-semibold mt-0.5 flex items-center gap-1.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          tvmazeInfo.status === "Running" ? "bg-emerald-400" : "bg-[#77777F]"
                        }`}
                      />
                      {tvmazeInfo.status}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-[#77777F] uppercase font-mono block">Air Schedule</span>
                    <span className="text-[#EDEAE3] font-semibold mt-0.5 block truncate">
                      {tvmazeInfo.schedule.days.length > 0
                        ? `${tvmazeInfo.schedule.days.join(", ")}${
                            tvmazeInfo.schedule.time ? ` at ${tvmazeInfo.schedule.time}` : ""
                          }`
                        : "Streaming On Demand"}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-[#77777F] uppercase font-mono block">Original Network</span>
                    <span className="text-[#C5A46D] font-semibold mt-0.5 block truncate">
                      {tvmazeInfo.network || tvmazeInfo.webChannel || show.network || "Broadcast"}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Synopsis (updates to season overview when a season is selected) */}
            <div className="space-y-3">
              <h2 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                {selectedScope === "series"
                  ? "SERIES OVERVIEW"
                  : `${activeSeason?.title || `SEASON ${selectedScope}`} OVERVIEW`}
              </h2>
              <p className="text-sm sm:text-base text-[#EDEAE3]/80 leading-relaxed font-normal">
                {selectedScope !== "series" && activeSeason?.overview
                  ? activeSeason.overview
                  : show.synopsis}
              </p>
            </div>

            {/* Cast & Crew Section */}
            <div className="space-y-4 pt-4 border-t border-white/8">
              <h2 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                CREATORS & PRINCIPAL CAST
              </h2>

              {show.director && (
                <div className="text-xs text-[#77777F]">
                  Created by: <strong className="text-[#EDEAE3]">{show.director}</strong>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {show.cast.map((actor) => (
                  <div
                    key={actor.name}
                    className="p-3 rounded-xl bg-[#17171B] border border-white/5 flex flex-col justify-center"
                  >
                    <span className="text-xs font-semibold text-[#EDEAE3]">
                      {actor.name}
                    </span>
                    <span className="text-[11px] text-[#77777F] mt-0.5">
                      {actor.character}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* WHERE TO WATCH / STREAMING AVAILABILITY */}
        <div className="mt-12 pt-8 border-t border-white/8">
          <WatchProviderPanel mediaId={show.tmdbId} type="tv" imdbId={show.imdbId} title={show.title} />
        </div>

        <div className="mt-10">
          <FriendsTitleActivity mediaId={show.id} />
        </div>
      </div>

      {/* 3. SEASONS AND EPISODES BROWSER */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 pt-12 border-t border-white/8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-cinzel text-2xl font-bold text-[#EDEAE3]">
              SEASONS & EPISODES
            </h2>
            <p className="text-xs text-[#77777F] mt-1">
              Browse individual episode synopses, runtimes, and critical scores.
            </p>
          </div>

          {/* Season Selector Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {seasons.map((s) => (
              <button
                key={s.seasonNumber}
                onClick={() => {
                  setSelectedSeasonNumber(s.seasonNumber);
                  setSelectedScope(s.seasonNumber);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                  selectedSeasonNumber === s.seasonNumber
                    ? "bg-[#C5A46D] text-[#09090B] shadow-[0_0_15px_rgba(197,164,109,0.3)]"
                    : "bg-[#17171B] border border-white/10 text-[#77777F] hover:text-[#EDEAE3]"
                }`}
              >
                Season {s.seasonNumber}
              </button>
            ))}
            {activeSeason && (
              <button
                type="button"
                onClick={handleToggleSeasonWatched}
                className={`px-3 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                  isSelectedSeasonWatched
                    ? "bg-[#C5A46D]/20 border border-[#C5A46D] text-[#C5A46D]"
                    : "bg-[#17171B] border border-white/10 text-[#77777F] hover:text-[#EDEAE3] hover:border-white/20"
                }`}
                title={isSelectedSeasonWatched ? "Mark season as unwatched" : "Mark season as watched (does not add to NOIRTRACKER)"}
              >
                <Check className={`w-3.5 h-3.5 ${isSelectedSeasonWatched ? "stroke-[3]" : ""}`} />
                <span>{isSelectedSeasonWatched ? "Season Watched" : "Mark Season Watched"}</span>
              </button>
            )}
          </div>
        </div>

        {/* Season Overview */}
        <p className="text-xs text-[#77777F] italic">{activeSeason?.overview || ""}</p>

        {/* Season-Specific Rating & Review Panel (shown here when Entire TV Show is selected above) */}
        {selectedScope === "series" && show.tmdbId && activeSeason && (
          <SeasonRatingReviewPanel
            tvTmdbId={show.tmdbId}
            showTitle={show.title}
            overallSeriesRating={personalRating > 0 ? personalRating : undefined}
            activeSeason={activeSeason}
            watchedEpisodeCount={
              (activeSeason.episodes || []).filter((ep) =>
                isEpisodeWatched(ep.id, selectedSeasonNumber, ep.episodeNumber)
              ).length
            }
            totalEpisodeCount={(activeSeason.episodes || []).length}
          />
        )}

        {/* Episodes List Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {(activeSeason?.episodes || []).map((ep) => {
            const currentSeasonEpisodes = tvmazeEpisodes[selectedSeasonNumber] || [];
            const tvmazeEp = currentSeasonEpisodes.find((t) => t.number === ep.episodeNumber);
            const airTime = tvmazeEp?.airtime;
            const episodeSynopsis = ep.synopsis || tvmazeEp?.summary;
            const runtime = ep.runtimeMinutes || tvmazeEp?.runtime;

            return (
              <div
                key={ep.id}
                className="p-4 rounded-xl bg-[#17171B]/70 border border-white/6 hover:border-white/20 transition-all flex gap-4"
              >
                <div className="relative w-28 h-20 rounded-lg overflow-hidden shrink-0 bg-[#09090B]">
                  <Image
                    src={ep.stillUrl || tvmazeEp?.image?.medium || show.backdropUrl}
                    alt={ep.title}
                    fill
                    className="object-cover"
                  />
                  <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono text-[#C5A46D]">
                    E0{ep.episodeNumber}
                  </div>
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-[#EDEAE3] truncate">
                        {ep.title}
                      </h4>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] text-[#C5A46D] font-mono flex items-center gap-1">
                          <Star className="w-2.5 h-2.5 fill-[#C5A46D]" /> {ep.rating}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleToggleEpisode(ep.id)}
                          className={`px-2 py-1 rounded-md border text-[10px] font-mono transition-all flex items-center gap-1 cursor-pointer ${
                            isEpisodeWatched(ep.id, selectedSeasonNumber, ep.episodeNumber)
                              ? "bg-[#C5A46D] border-[#C5A46D] text-[#09090B] font-bold"
                              : "bg-[#09090B] border-white/15 text-[#77777F] hover:border-[#C5A46D] hover:text-[#C5A46D]"
                          }`}
                          title={isEpisodeWatched(ep.id, selectedSeasonNumber, ep.episodeNumber) ? "Mark unwatched" : "Mark as watched"}
                        >
                          <Check className={`w-3 h-3 ${isEpisodeWatched(ep.id, selectedSeasonNumber, ep.episodeNumber) ? "stroke-[3]" : ""}`} />
                          <span>{isEpisodeWatched(ep.id, selectedSeasonNumber, ep.episodeNumber) ? "Watched" : "Watch"}</span>
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-[#77777F] line-clamp-2 mt-1">
                      {episodeSynopsis}
                    </p>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-[#77777F] mt-2 pt-1 border-t border-white/5">
                    <div className="flex items-center gap-2">
                      <span>{runtime ? `${runtime} min` : "Runtime unavailable"}</span>
                      {ep.airDate && (
                        <>
                          <span>•</span>
                          <span>{ep.airDate}</span>
                        </>
                      )}
                      {airTime && (
                        <>
                          <span>•</span>
                          <span className="text-[#C5A46D] font-mono">{airTime}</span>
                        </>
                      )}
                    </div>
                    {tvmazeEp && (
                      <span className="text-[9px] font-mono text-[#C5A46D]/60 uppercase">
                        TVmaze
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 4. REVIEWS SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 pt-12 border-t border-white/8 space-y-6">
        <h2 className="font-cinzel text-2xl font-bold text-[#EDEAE3]">
          SERIES CRITIQUES ({showReviews.length})
        </h2>

        {showReviews.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {showReviews.map((rev) => {
              const isRevealed = revealedSpoilers[rev.id];
              return (
                <div
                  key={rev.id}
                  className="p-6 rounded-2xl bg-[#17171B]/70 border border-white/6 space-y-4 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between pb-3 border-b border-white/5">
                      <div className="flex items-center gap-3">
                        <div className="relative w-8 h-8 rounded-full overflow-hidden bg-[#222228]">
                          <Image
                            src={rev.authorAvatar}
                            alt={rev.authorName}
                            fill
                            className="object-cover"
                          />
                        </div>
                        <div>
                          <span className="text-xs font-semibold text-[#EDEAE3] block">
                            {rev.authorName}
                          </span>
                          <span className="text-[10px] text-[#77777F]">
                            @{rev.authorUsername}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 text-[#C5A46D] text-xs font-semibold">
                        <Star className="w-3.5 h-3.5 fill-[#C5A46D]" />
                        <span>{rev.rating} ★</span>
                      </div>
                    </div>

                    <div className="pt-3">
                      {rev.containsSpoilers && !isRevealed ? (
                        <div className="p-4 rounded-xl bg-[#722D35]/15 border border-[#722D35]/40 text-center space-y-2">
                          <div className="flex items-center justify-center gap-1.5 text-xs text-[#DFCA9F] font-semibold">
                            <AlertTriangle className="w-4 h-4 text-[#C5A46D]" />
                            <span>This review contains series plot spoilers</span>
                          </div>
                          <button
                            onClick={() =>
                              setRevealedSpoilers((p) => ({ ...p, [rev.id]: true }))
                            }
                            className="px-3 py-1 rounded bg-[#722D35] text-[#EDEAE3] text-xs font-medium hover:bg-[#943B45] transition-colors cursor-pointer"
                          >
                            Reveal Review
                          </button>
                        </div>
                      ) : (
                        <SafeReviewMarkdown content={rev.reviewText} />
                      )}
                    </div>
                  </div>

                  {/* Reactions, Report, Likes and Date */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-white/5 text-xs text-[#77777F]">
                    <div className="flex items-center gap-2">
                      <ReactionPicker targetType="review" targetId={rev.id} />
                      <button
                        onClick={() => setReportingTarget({ id: rev.id, type: "review" })}
                        className="p-1 rounded text-[#77777F] hover:text-[#9C323D] transition-colors cursor-pointer"
                        title="Flag review for moderation"
                      >
                        <Flag className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-3">
                      <span>
                        {new Date(rev.createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>

                      <button
                        onClick={() => toggleLikeReview(rev.id)}
                        className={`flex items-center gap-1.5 transition-colors cursor-pointer ${
                          rev.isLikedByCurrentUser
                            ? "text-[#C5A46D]"
                            : "hover:text-[#EDEAE3]"
                        }`}
                      >
                        <Heart
                          className={`w-3.5 h-3.5 ${
                            rev.isLikedByCurrentUser ? "fill-[#C5A46D]" : ""
                          }`}
                        />
                        <span>{rev.likesCount}</span>
                      </button>
                    </div>
                  </div>

                  {/* Comments / Replies Section */}
                  <ReviewCommentsSection reviewId={rev.id} />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-8 rounded-2xl bg-[#17171B]/30 border border-white/5 text-center space-y-2">
            <p className="text-xs text-[#77777F]">No series reviews written yet.</p>
            <button
              onClick={() => setShowReviewForm(true)}
              className="text-xs text-[#C5A46D] underline hover:text-[#DFCA9F]"
            >
              Write the first critical review for {show.title}
            </button>
          </div>
        )}
      </section>

      {/* 4.5 VERIFIED AWARDS & NOMINATIONS */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
        <AwardsSection entityType="tv" tmdbId={show.tmdbId || show.id} />
      </div>

      {/* 5. RELATED SHOWS CAROUSEL */}
      {relatedShows.length > 0 && (
        <div className="mt-12">
          <MediaHorizontalRow
            title="Related Television Works"
            subtitle="Series with comparable narrative density and thematic gravity"
            items={relatedShows}
          />
        </div>
      )}

      {/* TRAILER MODAL */}
      {isTrailerOpen && show.trailerUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-xl animate-fade-in">
          <div
            className="absolute inset-0"
            onClick={() => setIsTrailerOpen(false)}
          />
          <div className="relative w-full max-w-4xl aspect-video rounded-2xl overflow-hidden bg-black border border-white/20 shadow-2xl z-10">
            <button
              onClick={() => setIsTrailerOpen(false)}
              className="absolute top-4 right-4 z-20 p-2 rounded-full bg-black/70 text-white hover:text-[#C5A46D] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <iframe
              src={`${show.trailerUrl}?autoplay=1`}
              title={`${show.title} Trailer`}
              className="w-full h-full"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}
      {/* REPORT MODAL */}
      {reportingTarget && (
        <ReportModal
          targetType={reportingTarget.type}
          targetId={reportingTarget.id}
          isOpen={true}
          onClose={() => setReportingTarget(null)}
        />
      )}
    </div>
  );
}
