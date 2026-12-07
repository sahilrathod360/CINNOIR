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
  Globe,
  Tv,
  Heart,
  X,
  AlertTriangle,
  MessageSquare,
  Flag,
  ExternalLink,
  FolderPlus,
  NotebookPen,
  Calendar,
} from "lucide-react";
import { MediaItem, WatchlistStatus, TVSeason, TVmazeShowInfo, TVmazeEpisode, UserReview } from "@/types";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import InteractiveStarRating from "@/components/media/InteractiveStarRating";
import RichReviewEditor, { SafeReviewMarkdown } from "@/components/media/RichReviewEditor";
import FriendsTitleActivity from "@/components/media/FriendsTitleActivity";
import MediaHorizontalRow from "@/components/media/MediaHorizontalRow";
import AwardsSection from "@/components/media/AwardsSection";
import AfterCreditsModal from "@/components/media/AfterCreditsModal";
import WatchProviderPanel from "@/components/media/WatchProviderPanel";
import ExternalRatingsPanel from "@/components/media/ExternalRatingsPanel";
import SeasonRatingReviewPanel from "@/components/media/SeasonRatingReviewPanel";
import CastAndCrewSection from "@/components/media/CastAndCrewSection";
import VideosAndGallerySection from "@/components/media/VideosAndGallerySection";
import AddToCollectionModal from "@/components/media/AddToCollectionModal";
import ReactionPicker from "@/components/community/ReactionPicker";
import ReportModal from "@/components/community/ReportModal";
import ReviewCommentsSection from "@/components/community/ReviewCommentsSection";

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
  const [privateNoteOpen, setPrivateNoteOpen] = useState(false);
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);

  const personalRating =
    userRatings[show.id]?.rating ??
    (show.tmdbId ? userRatings[String(show.tmdbId)]?.rating : undefined) ??
    0;

  const [tvmazeInfo, setTvmazeInfo] = useState<TVmazeShowInfo | null>(null);
  const [tvmazeEpisodes, setTvmazeEpisodes] = useState<Record<number, TVmazeEpisode[]>>({});

  const watchlistItem = watchlist[show.id] || (show.tmdbId ? watchlist[String(show.tmdbId)] : undefined);
  const currentStatus = watchlistItem?.status;
  const trackedShowRecord = trackedShows[show.id];
  const isTracked = Boolean(trackedShowRecord);
  const watchedSet = useMemo(
    () => new Set(trackedShowRecord?.watchedEpisodeIds || []),
    [trackedShowRecord?.watchedEpisodeIds]
  );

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

  // Fetch supplementary TVmaze schedule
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
  }, [show.tmdbId, show.title, show.releaseYear, show.imdbId, show.tvdbId]);

  // Progressive TVmaze episode fetch per season
  useEffect(() => {
    if (!tvmazeInfo?.id) return;
    if (tvmazeEpisodes[selectedSeasonNumber]) return;
    let isMounted = true;
    fetch(`/api/media/tv-schedule/${show.tmdbId}?tvmazeId=${tvmazeInfo.id}&season=${selectedSeasonNumber}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && data?.episodes) {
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
  }, [tvmazeInfo?.id, selectedSeasonNumber, show.tmdbId, tvmazeEpisodes]);

  // Load community reviews
  useEffect(() => {
    fetch(`/api/reviews?mediaId=${encodeURIComponent(show.id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.reviews) {
          const formatted = data.reviews.map(
            (r: {
              id: string;
              media_id: string;
              rating?: number;
              review_text: string;
              contains_spoilers?: boolean;
              likes_count?: number;
              created_at: string;
              profiles?: { display_name?: string; username?: string; avatar_url?: string };
            }) => ({
              id: r.id,
              mediaId: r.media_id,
              mediaTitle: show.title,
              mediaType: "tv",
              mediaPoster: show.posterUrl,
              mediaYear: show.releaseYear,
              authorName: r.profiles?.display_name || r.profiles?.username || "Cinephile",
              authorUsername: r.profiles?.username || "cinephile",
              authorAvatar: r.profiles?.avatar_url || "",
              rating: r.rating || 4,
              reviewText: r.review_text,
              containsSpoilers: r.contains_spoilers,
              likesCount: r.likes_count || 0,
              createdAt: r.created_at,
            })
          );
          setDbReviews(formatted);
        }
      })
      .catch(() => {});
  }, [show.id, show.title, show.posterUrl, show.releaseYear]);

  const allShowReviews = useMemo(() => {
    const local = reviews.filter((r) => r.mediaId === show.id);
    const seen = new Set<string>();
    const combined: UserReview[] = [];
    for (const r of [...dbReviews, ...local]) {
      const key = r.id || `${r.authorUsername}:${r.reviewText}`;
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(r);
      }
    }
    return combined;
  }, [reviews, dbReviews, show.id]);

  // Dynamic season metadata + lazy TMDB episode loading when switching seasons
  const [loadedSeasons, setLoadedSeasons] = useState<Record<number, TVSeason>>({});
  const baseSeasons = useMemo<TVSeason[]>(() => {
    if (show.seasons && show.seasons.length > 0) return show.seasons;
    const count = Math.max(1, show.seasonsCount || 1);
    return Array.from({ length: count }, (_, idx) => ({
      seasonNumber: idx + 1,
      title: `Season ${idx + 1}`,
      overview: `Season ${idx + 1} of ${show.title}.`,
      episodeCount: 8,
      posterUrl: show.posterUrl,
      episodes: Array.from({ length: 8 }, (_, epIdx) => ({
        id: `${show.id}-s${idx + 1}-e${epIdx + 1}`,
        episodeNumber: epIdx + 1,
        seasonNumber: idx + 1,
        title: `Episode ${epIdx + 1}`,
        synopsis: `Episode ${epIdx + 1} of Season ${idx + 1}.`,
        runtimeMinutes: 48,
        stillUrl: show.backdropUrl,
        airDate: "",
        rating: 4.4,
      })),
    }));
  }, [show]);

  const seasons = useMemo(
    () => baseSeasons.map((s) => loadedSeasons[s.seasonNumber] || s),
    [baseSeasons, loadedSeasons]
  );

  const activeSeason =
    seasons.find((s) => s.seasonNumber === selectedSeasonNumber) || seasons[0] || null;

  useEffect(() => {
    if (!show.tmdbId || !activeSeason) return;
    if (loadedSeasons[selectedSeasonNumber]) return;
    // Fetch real episode details if current episodes are placeholders (empty airDate & generic title)
    const needsFetch =
      activeSeason.episodes.length === 0 ||
      activeSeason.episodes.every((ep) => !ep.airDate && /^Episode \d+$/i.test(ep.title));
    if (!needsFetch) return;

    let cancelled = false;
    fetch(`/api/media/tmdb/tv/${show.tmdbId}/season/${selectedSeasonNumber}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.season?.episodes) {
          setLoadedSeasons((prev) => ({
            ...prev,
            [selectedSeasonNumber]: {
              ...activeSeason,
              ...data.season,
              posterUrl: data.season.posterUrl || activeSeason.posterUrl,
              airDate: data.season.airDate || activeSeason.airDate,
            },
          }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [show.tmdbId, selectedSeasonNumber, activeSeason, loadedSeasons]);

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
    // Only sync episode checkboxes if the user ALREADY opted into tracking inside NOIRTRACKER
    if (isTracked && activeSeasonEpisodeIds.length > 0) {
      markSeasonWatched(show.id, activeSeasonEpisodeIds, nextWatched);
    }
  };

  const handleToggleEpisode = (episodeId: string) => {
    if (!isTracked) {
      showToast(
        "Episode Tracking Lives in NOIRTRACKER",
        "Add this series inside NOIRTRACKER to log individual episode checkoffs, or use Mark Season Watched.",
        "default"
      );
      return;
    }
    cacheMedia(show);
    toggleEpisodeWatched(show.id, episodeId);
  };

  const isAlreadyWatched = Boolean(
    watchedMediaIds[show.id] ||
      userRatings[show.id]?.rating ||
      trackedShows[show.id]?.status === "completed"
  );

  // Keyboard shortcut: 'W' toggles watchlist
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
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

    cacheMedia(show);
    const nextStatus = currentStatus === "want_to_watch" ? null : "want_to_watch";
    setWatchlistStatus(show.id, nextStatus);

    try {
      if (nextStatus) {
        const res = await fetch("/api/user/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mediaId: show.id,
            status: nextStatus,
            tmdbId: show.tmdbId,
            mediaType: "tv",
            title: show.title,
            releaseYear: show.releaseYear,
            posterPath: show.posterUrl,
            backdropPath: show.backdropUrl,
          }),
        });
        if (res.status === 409) {
          const data = await res.json().catch(() => null);
          setWatchlistStatus(show.id, null);
          showToast(
            "Already Watched",
            data?.error || "Watched titles cannot be added to your Watchlist.",
            "crimson"
          );
        }
      } else {
        await fetch(`/api/user/watchlist?mediaId=${encodeURIComponent(show.id)}`, {
          method: "DELETE",
        });
      }
    } catch {
      // Handled optimistically by store
    }
  };

  const handleReviewSubmit = async (payload: {
    rating: number;
    title: string;
    text: string;
    containsSpoilers: boolean;
  }) => {
    setIsPublishingReview(true);
    try {
      const formattedText = payload.title ? `**${payload.title}**\n\n${payload.text}` : payload.text;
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
        throw new Error(errData.error || "Sign in to publish your review.");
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
      showToast("Review Published", "Your series review has been saved.", "gold");
    } finally {
      setIsPublishingReview(false);
    }
  };

  const toggleRevealSpoiler = (id: string) => {
    setRevealedSpoilers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const recommendationsList = useMemo(() => {
    const recs = show.recommendations || [];
    const seen = new Set(relatedShows.map((r) => r.tmdbId || r.id));
    return recs.filter((r) => !seen.has(r.tmdbId || r.id));
  }, [show.recommendations, relatedShows]);

  const activePoster =
    selectedScope !== "series" && activeSeason?.posterUrl ? activeSeason.posterUrl : show.posterUrl;

  return (
    <div className="w-full min-h-screen bg-[#08090A] pb-24 text-[#E4E5E7]">
      {/* 1. CINEMATIC HERO BACKDROP */}
      <div className="relative w-full h-[46vh] sm:h-[54vh] min-h-[320px] max-h-[520px] overflow-hidden bg-[#08090A]">
        <Image
          src={show.backdropUrl || show.posterUrl}
          alt={show.title}
          fill
          priority
          sizes="100vw"
          className="object-cover object-top opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#08090A] via-[#08090A]/65 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#08090A] via-[#08090A]/40 to-transparent" />
      </div>

      {/* 2. HERO COMPOSITE: POSTER, METADATA, PRIMARY SEASON SELECTOR & ACTIONS */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-32 sm:-mt-40 relative z-20 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-10 items-end">
          {/* Dynamic Poster (updates to Season Poster when a season is selected) */}
          <div className="md:col-span-4 lg:col-span-3">
            <div className="relative aspect-[2/3] w-44 sm:w-56 md:w-full rounded-xl overflow-hidden bg-[#111214] border border-[#24272B] shadow-[0_24px_60px_rgba(0,0,0,0.9)]">
              <Image
                src={activePoster}
                alt={
                  selectedScope !== "series" && activeSeason?.title
                    ? `${show.title} — ${activeSeason.title}`
                    : show.title
                }
                fill
                priority
                sizes="(max-width: 768px) 224px, 280px"
                className="object-cover"
              />
            </div>
          </div>

          {/* Title, Season Selector, Metadata & Primary Actions */}
          <div className="md:col-span-8 lg:col-span-9 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                {show.tagline && (
                  <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#92979E]">
                    {show.tagline}
                  </p>
                )}
                <h1 className="font-sans text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#E4E5E7] leading-[1.08]">
                  {show.title}
                </h1>
                {show.originalTitle && show.originalTitle !== show.title && (
                  <p className="text-sm text-[#92979E]">{show.originalTitle}</p>
                )}
                {selectedScope !== "series" && activeSeason && (
                  <p className="text-sm font-semibold text-[#E4E5E7]">
                    {activeSeason.title || `Season ${selectedScope}`} ·{" "}
                    {activeSeason.episodeCount || activeSeason.episodes.length} Episodes
                    {activeSeason.airDate ? ` · Premiered ${activeSeason.airDate}` : ""}
                  </p>
                )}
              </div>

              {/* Primary Season Selector Dropdown */}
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
                    className="px-4 py-2.5 rounded-lg bg-[#111214] border border-[#24272B] hover:border-[#92979E]/60 text-sm font-medium text-[#E4E5E7] focus:outline-none focus:border-[#92979E] cursor-pointer min-w-[200px]"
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
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm text-[#92979E]">
              <span className="text-[#E4E5E7] font-semibold">{show.releaseYear || "TBA"}</span>
              {show.certification && (
                <>
                  <span>·</span>
                  <span className="px-2 py-0.5 rounded bg-[#111214] border border-[#24272B] text-[11px] font-mono text-[#E4E5E7]">
                    {show.certification}
                  </span>
                </>
              )}
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Tv className="w-3.5 h-3.5" /> {show.seasonsCount || seasons.length} Seasons
              </span>
              <span>·</span>
              <span>{show.episodesCount || 10} Episodes</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Globe className="w-3.5 h-3.5" /> {show.country}
              </span>
              <span>·</span>
              <span>{show.language}</span>
              <span>·</span>
              <span className="capitalize">{show.releaseStatus}</span>
              {show.director && (
                <>
                  <span>·</span>
                  <span>
                    Created by <strong className="text-[#E4E5E7] font-medium">{show.director}</strong>
                  </span>
                </>
              )}
            </div>

            {/* Genres & IMDb */}
            <div className="flex flex-wrap items-center gap-2">
              {show.genres.map((genre) => (
                <Link
                  key={genre}
                  href={`/discover?type=tv&genre=${encodeURIComponent(genre)}`}
                  className="px-2.5 py-1 rounded-md bg-[#111214] border border-[#24272B] hover:border-[#92979E]/60 text-xs text-[#E4E5E7] transition-colors"
                >
                  {genre}
                </Link>
              ))}
              {show.imdbId && (
                <a
                  href={`https://www.imdb.com/title/${show.imdbId}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#111214] border border-[#24272B] hover:border-[#92979E]/60 text-xs font-mono text-[#92979E] hover:text-[#E4E5E7] transition-colors"
                >
                  <span>IMDb</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {/* Primary Actions Bar (NO tracking initiation here) */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {show.trailerUrl && (
                <button
                  type="button"
                  onClick={() => setIsTrailerOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#791B24] hover:bg-[#96232E] text-[#E4E5E7] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Watch Trailer</span>
                </button>
              )}

              {selectedScope === "series" ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleStatusChange("want_to_watch")}
                    disabled={isAlreadyWatched}
                    title={
                      isAlreadyWatched
                        ? "Already watched — cannot be added to future Watchlist"
                        : "Save to Watchlist"
                    }
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                      isAlreadyWatched
                        ? "bg-[#111214]/60 border-[#24272B] text-[#92979E]/60 cursor-not-allowed"
                        : currentStatus === "want_to_watch"
                        ? "bg-[#E4E5E7] text-[#08090A] border-[#E4E5E7] cursor-pointer"
                        : "bg-[#111214] border-[#24272B] text-[#E4E5E7] hover:border-[#92979E]/60 cursor-pointer"
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>
                      {isAlreadyWatched
                        ? "Already Watched"
                        : currentStatus === "want_to_watch"
                        ? "In Watchlist"
                        : "Add to Watchlist"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleStatusChange("watched")}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      isAlreadyWatched
                        ? "bg-[#791B24]/25 border-[#791B24] text-[#E4E5E7]"
                        : "bg-[#111214] border-[#24272B] text-[#E4E5E7] hover:border-[#92979E]/60"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isAlreadyWatched ? "Watched" : "Mark as Watched"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowReviewForm((prev) => !prev)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#111214] border border-[#24272B] hover:border-[#92979E]/60 text-[#E4E5E7] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{showReviewForm ? "Close Editor" : "Write Review"}</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleToggleSeasonWatched}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    isSelectedSeasonWatched
                      ? "bg-[#791B24]/25 border-[#791B24] text-[#E4E5E7]"
                      : "bg-[#111214] border-[#24272B] text-[#E4E5E7] hover:border-[#92979E]/60"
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

              <button
                type="button"
                onClick={() => setCollectionModalOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#111214] border border-[#24272B] hover:border-[#92979E]/60 text-[#92979E] hover:text-[#E4E5E7] text-xs font-medium transition-colors cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>Add to Collection</span>
              </button>

              {currentUser && (
                <button
                  type="button"
                  onClick={() => setPrivateNoteOpen(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#111214] border border-[#24272B] hover:border-[#92979E]/60 text-[#92979E] hover:text-[#E4E5E7] text-xs font-medium transition-colors cursor-pointer"
                >
                  <NotebookPen className="w-3.5 h-3.5" />
                  <span>Private Note</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* 3. PERSONAL RATING / SEASON RATING & EXTERNAL RATINGS */}
        <section className="pt-8 border-t border-[#24272B] space-y-5">
          {selectedScope === "series" ? (
            <>
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <InteractiveStarRating
                  value={personalRating}
                  onChange={(r) => {
                    cacheMedia(show);
                    setRating(show.id, r as 1 | 2 | 3 | 4 | 5);
                  }}
                  onClear={() => removeRating(show.id)}
                  size="lg"
                  label="Your Series Rating"
                />

                <ExternalRatingsPanel
                  type="tv"
                  tmdbId={show.tmdbId}
                  imdbId={show.imdbId}
                  tmdbScore={show.communityRating}
                  title={show.title}
                  year={show.releaseYear}
                />
              </div>

              {showReviewForm && (
                <div className="pt-4 border-t border-[#24272B]">
                  <RichReviewEditor
                    mediaId={show.id}
                    initialRating={personalRating || 4}
                    onSubmit={handleReviewSubmit}
                    isSubmitting={isPublishingReview}
                  />
                </div>
              )}
            </>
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
        </section>

        {/* 4. OVERVIEW (dynamically reflects Series or Selected Season) */}
        <section className="pt-8 border-t border-[#24272B] grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-3">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#E4E5E7]">
              {selectedScope === "series"
                ? "Overview"
                : `${activeSeason?.title || `Season ${selectedScope}`} Overview`}
            </h2>
            <p className="text-sm sm:text-base text-[#E4E5E7]/85 leading-relaxed">
              {selectedScope !== "series" && activeSeason?.overview
                ? activeSeason.overview
                : show.synopsis}
            </p>
          </div>
          <div className="lg:col-span-4 space-y-2 text-xs text-[#92979E] border-l border-[#24272B] pl-0 lg:pl-6">
            <div className="flex justify-between py-1.5 border-b border-[#24272B]/60">
              <span>First Aired</span>
              <span className="text-[#E4E5E7] font-mono">{show.firstAirDate || show.releaseYear || "TBA"}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#24272B]/60">
              <span>Network</span>
              <span className="text-[#E4E5E7]">{tvmazeInfo?.network || tvmazeInfo?.webChannel || show.network || "Series"}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#24272B]/60">
              <span>Original Language</span>
              <span className="text-[#E4E5E7] font-mono">{show.language}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span>Country</span>
              <span className="text-[#E4E5E7]">{show.country}</span>
            </div>
          </div>
        </section>

        {/* 5. SEASONS & EPISODES */}
        <section className="pt-8 border-t border-[#24272B] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#E4E5E7]">
                Seasons &amp; Episodes
              </h2>
              <p className="text-xs text-[#92979E] mt-0.5">
                {activeSeason?.title || `Season ${selectedSeasonNumber}`} ·{" "}
                {activeSeason?.episodeCount || activeSeason?.episodes.length || 0} episodes
                {activeSeason?.airDate ? ` · Premiered ${activeSeason.airDate}` : ""}
              </p>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {seasons.map((s) => (
                <button
                  key={s.seasonNumber}
                  type="button"
                  onClick={() => {
                    setSelectedSeasonNumber(s.seasonNumber);
                    setSelectedScope(s.seasonNumber);
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedSeasonNumber === s.seasonNumber
                      ? "bg-[#791B24] text-[#E4E5E7]"
                      : "bg-[#111214] border border-[#24272B] text-[#92979E] hover:text-[#E4E5E7]"
                  }`}
                >
                  Season {s.seasonNumber}
                </button>
              ))}
              {activeSeason && (
                <button
                  type="button"
                  onClick={handleToggleSeasonWatched}
                  className={`px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                    isSelectedSeasonWatched
                      ? "bg-[#791B24]/25 border-[#791B24] text-[#E4E5E7]"
                      : "bg-[#111214] border-[#24272B] text-[#92979E] hover:text-[#E4E5E7]"
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isSelectedSeasonWatched ? "Season Watched" : "Mark Season Watched"}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(activeSeason?.episodes || []).map((ep) => {
              const currentSeasonEpisodes = tvmazeEpisodes[selectedSeasonNumber] || [];
              const tvmazeEp = currentSeasonEpisodes.find((t) => t.number === ep.episodeNumber);
              const episodeSynopsis = ep.synopsis || tvmazeEp?.summary;
              const runtime = ep.runtimeMinutes || tvmazeEp?.runtime;
              const airDate = ep.airDate || tvmazeEp?.airdate;

              return (
                <div
                  key={ep.id}
                  className="p-3.5 rounded-xl bg-[#111214] border border-[#24272B] flex gap-3.5"
                >
                  <div className="relative w-28 aspect-video rounded-lg overflow-hidden shrink-0 bg-[#08090A] self-start">
                    <Image
                      src={ep.stillUrl || tvmazeEp?.image?.medium || show.backdropUrl}
                      alt={ep.title}
                      fill
                      loading="lazy"
                      sizes="112px"
                      className="object-cover"
                    />
                    <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono text-[#E4E5E7]">
                      E{String(ep.episodeNumber).padStart(2, "0")}
                    </span>
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-semibold text-[#E4E5E7] truncate">
                        {ep.title}
                      </h4>
                      {isTracked && (
                        <button
                          type="button"
                          onClick={() => handleToggleEpisode(ep.id)}
                          className={`px-2 py-0.5 rounded border text-[10px] font-mono shrink-0 cursor-pointer ${
                            isEpisodeWatched(ep.id, selectedSeasonNumber, ep.episodeNumber)
                              ? "bg-[#791B24] border-[#791B24] text-[#E4E5E7]"
                              : "bg-[#08090A] border-[#24272B] text-[#92979E] hover:text-[#E4E5E7]"
                          }`}
                        >
                          {isEpisodeWatched(ep.id, selectedSeasonNumber, ep.episodeNumber)
                            ? "Watched"
                            : "Watch"}
                        </button>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono text-[#92979E]">
                      {airDate && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-2.5 h-2.5" /> {airDate}
                        </span>
                      )}
                      {runtime && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" /> {runtime}m
                        </span>
                      )}
                      {ep.rating > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-[#E4E5E7]">
                          <Star className="w-2.5 h-2.5 fill-[#E4E5E7]" /> {ep.rating}
                        </span>
                      )}
                    </div>

                    {episodeSynopsis && (
                      <p className="text-[11px] text-[#92979E] line-clamp-2 leading-relaxed">
                        {episodeSynopsis.replace(/<[^>]+>/g, "")}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 6. CAST & CREW WITH REAL PHOTOGRAPHS */}
        <div className="pt-8 border-t border-[#24272B]">
          <CastAndCrewSection cast={show.cast} crew={show.crew} />
        </div>

        {/* 7. TRAILERS & VIDEOS + IMAGE GALLERY */}
        {(show.videos?.length || show.gallery?.backdrops?.length) && (
          <div className="pt-8 border-t border-[#24272B]">
            <VideosAndGallerySection
              title={show.title}
              videos={show.videos}
              gallery={show.gallery}
            />
          </div>
        )}

        {/* 8. WHERE TO WATCH */}
        <div className="pt-8 border-t border-[#24272B]">
          <WatchProviderPanel
            mediaId={show.tmdbId}
            type="tv"
            imdbId={show.imdbId}
            title={show.title}
          />
        </div>

        {/* 9. FRIENDS ACTIVITY & AWARDS */}
        <FriendsTitleActivity mediaId={show.id} />
        {show.tmdbId && <AwardsSection entityType="tv" tmdbId={show.tmdbId} />}

        {/* 10. COMMUNITY REVIEWS */}
        <section className="pt-8 border-t border-[#24272B] space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#E4E5E7]">
              Community Reviews ({allShowReviews.length})
            </h2>
            <button
              type="button"
              onClick={() => {
                setSelectedScope("series");
                setShowReviewForm(true);
              }}
              className="text-xs font-semibold text-[#E4E5E7] hover:text-white underline underline-offset-4 cursor-pointer"
            >
              Write Review
            </button>
          </div>

          {allShowReviews.length === 0 ? (
            <p className="text-xs text-[#92979E] py-4">
              No series reviews yet for {show.title}.
            </p>
          ) : (
            <div className="divide-y divide-[#24272B]">
              {allShowReviews.map((review) => {
                const isSpoilerRevealed = revealedSpoilers[review.id];
                return (
                  <article key={review.id} className="py-5 space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#111214] border border-[#24272B] flex items-center justify-center text-xs font-bold text-[#E4E5E7] shrink-0">
                          {review.authorName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/profile/${review.authorUsername}`}
                            className="text-sm font-semibold text-[#E4E5E7] hover:underline truncate block"
                          >
                            {review.authorName}
                          </Link>
                          <div className="text-[11px] text-[#92979E]">
                            @{review.authorUsername} · {new Date(review.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>

                      <div className="inline-flex items-center gap-1 text-xs font-mono text-[#E4E5E7] shrink-0">
                        <Star className="w-3.5 h-3.5 fill-[#E4E5E7]" />
                        <span>{review.rating}.0</span>
                      </div>
                    </div>

                    {review.containsSpoilers && !isSpoilerRevealed ? (
                      <div className="p-3 rounded-lg bg-[#111214] border border-[#24272B] flex items-center justify-between gap-3">
                        <span className="inline-flex items-center gap-2 text-xs text-[#92979E]">
                          <AlertTriangle className="w-3.5 h-3.5 text-[#791B24]" />
                          Contains plot spoilers
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleRevealSpoiler(review.id)}
                          className="text-xs font-semibold text-[#E4E5E7] hover:underline cursor-pointer"
                        >
                          Reveal
                        </button>
                      </div>
                    ) : (
                      <div className="text-sm text-[#E4E5E7]/85 leading-relaxed">
                        <SafeReviewMarkdown content={review.reviewText} />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleLikeReview(review.id)}
                          className="inline-flex items-center gap-1.5 text-xs text-[#92979E] hover:text-[#E4E5E7] transition-colors cursor-pointer"
                        >
                          <Heart className="w-3.5 h-3.5" />
                          <span>{review.likesCount}</span>
                        </button>
                        <ReactionPicker targetType="review" targetId={review.id} />
                      </div>
                      <button
                        type="button"
                        onClick={() => setReportingTarget({ id: review.id, type: "review" })}
                        className="inline-flex items-center gap-1 text-[11px] text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                      >
                        <Flag className="w-3 h-3" />
                        <span>Report</span>
                      </button>
                    </div>
                    <ReviewCommentsSection reviewId={review.id} />
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* 11. SIMILAR SERIES */}
        {relatedShows.length > 0 && (
          <div className="pt-8 border-t border-[#24272B]">
            <MediaHorizontalRow
              title="Similar Television"
              subtitle={`Closely aligned with ${show.title}`}
              items={relatedShows}
            />
          </div>
        )}

        {/* 12. RELATED RECOMMENDATIONS */}
        {recommendationsList.length > 0 && (
          <div className="pt-8 border-t border-[#24272B]">
            <MediaHorizontalRow
              title="Recommended Next"
              subtitle="Based on genre, tone, and viewer overlap"
              items={recommendationsList}
            />
          </div>
        )}
      </div>

      {/* Modals */}
      <AfterCreditsModal
        isOpen={privateNoteOpen}
        onClose={() => setPrivateNoteOpen(false)}
        mediaId={show.id}
        mediaType="tv"
        title={show.title}
      />

      <AddToCollectionModal
        isOpen={collectionModalOpen}
        onClose={() => setCollectionModalOpen(false)}
        mediaId={show.id}
        title={show.title}
      />

      <ReportModal
        isOpen={Boolean(reportingTarget)}
        onClose={() => setReportingTarget(null)}
        targetType="review"
        targetId={reportingTarget?.id || ""}
      />

      {isTrailerOpen && show.trailerUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <div className="relative w-full max-w-4xl aspect-video rounded-xl overflow-hidden bg-[#08090A] border border-[#24272B]">
            <button
              type="button"
              onClick={() => setIsTrailerOpen(false)}
              className="absolute top-3 right-3 z-20 p-2 rounded-lg bg-[#111214]/90 text-[#E4E5E7] hover:bg-[#791B24] transition-colors cursor-pointer"
              aria-label="Close trailer"
            >
              <X className="w-4 h-4" />
            </button>
            <iframe
              src={show.trailerUrl}
              title={`${show.title} Trailer`}
              className="w-full h-full"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  );
}
