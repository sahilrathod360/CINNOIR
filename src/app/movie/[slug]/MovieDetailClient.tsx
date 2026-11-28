"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Star,
  Play,
  Bookmark,
  Check,
  Eye,
  Clock,
  Calendar,
  Globe,
  Film,
  Sparkles,
  Heart,
  Share2,
  X,
  AlertTriangle,
  ChevronRight,
  MessageSquare,
  Flag,
  ExternalLink,
} from "lucide-react";
import { MediaItem, WatchlistStatus, UserReview } from "@/types";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import InteractiveStarRating from "@/components/media/InteractiveStarRating";
import RichReviewEditor, { SafeReviewMarkdown } from "@/components/media/RichReviewEditor";
import FriendsTitleActivity from "@/components/media/FriendsTitleActivity";
import MediaHorizontalRow from "@/components/media/MediaHorizontalRow";
import AwardsSection from "@/components/media/AwardsSection";
import AfterCreditsModal from "@/components/media/AfterCreditsModal";
import WatchProviderPanel from "@/components/media/WatchProviderPanel";
import ReactionPicker from "@/components/community/ReactionPicker";
import ReportModal from "@/components/community/ReportModal";
import ReviewCommentsSection from "@/components/community/ReviewCommentsSection";

interface MovieDetailClientProps {
  movie: MediaItem;
  relatedMovies: MediaItem[];
}

export default function MovieDetailClient({
  movie,
  relatedMovies,
}: MovieDetailClientProps) {
  const {
    currentUser,
    userRatings,
    setRating,
    removeRating,
    watchlist,
    setWatchlistStatus,
    reviews,
    addReview,
    toggleLikeReview,
    trackedMovies,
    trackMovie,
    untrackMovie,
    setMovieWatched,
    cacheMedia,
    showToast,
  } = useCinnoirStore();

  const [isTrailerOpen, setIsTrailerOpen] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [isPublishingReview, setIsPublishingReview] = useState(false);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});
  const [dbReviews, setDbReviews] = useState<UserReview[]>([]);
  const [reportingTarget, setReportingTarget] = useState<{ id: string; type: "review" } | null>(null);
  const [afterCreditsOpen, setAfterCreditsOpen] = useState(false);

  const personalRating =
    userRatings[movie.id]?.rating ??
    (movie.tmdbId ? userRatings[String(movie.tmdbId)]?.rating : undefined) ??
    0;

  const watchlistItem = watchlist[movie.id] || (movie.tmdbId ? watchlist[String(movie.tmdbId)] : undefined);
  const currentStatus = watchlistItem?.status;
  const isTracked = Boolean(trackedMovies[movie.id]);

  const handleToggleTracker = () => {
    cacheMedia(movie);
    if (isTracked) {
      untrackMovie(movie.id);
    } else {
      trackMovie(
        movie.id,
        movie.releaseDate,
        movie.releaseType || "theatrical",
        movie.country || "United States"
      );
    }
  };

  // Load reviews from database
  useEffect(() => {
    fetch(`/api/reviews?mediaId=${encodeURIComponent(movie.id)}`)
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
                profiles?: { username?: string; display_name?: string; avatar_url?: string | null };
              }) => ({
                id: r.id,
                mediaId: r.media_id,
                mediaTitle: movie.title,
                mediaType: "movie" as const,
                mediaPoster: movie.posterUrl,
                mediaYear: movie.releaseYear,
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
                isLikedByCurrentUser: false,
              })
            )
          );
        }
      })
      .catch(() => {});
  }, [movie.id, movie.title, movie.posterUrl, movie.releaseYear]);

  // Merge store reviews and db reviews, deduplicated by id
  const movieReviews = useMemo(() => {
    const local = reviews.filter((r) => r.mediaId === movie.id);
    const seen = new Set(local.map((r) => r.id));
    const merged = [...local];
    for (const d of dbReviews) {
      if (!seen.has(d.id)) {
        merged.push(d);
        seen.add(d.id);
      }
    }
    return merged;
  }, [reviews, dbReviews, movie.id]);

  const isAlreadyWatched = Boolean(
    userRatings[movie.id]?.rating || trackedMovies[movie.id]?.isWatched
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
      setMovieWatched(movie.id, true);
      setWatchlistStatus(movie.id, "watched");
      return;
    }

    if (isAlreadyWatched) {
      showToast(
        "Already Watched",
        `${movie.title} is already in your watched history and cannot be added to your Watchlist.`,
        "crimson"
      );
      return;
    }

    const nextStatus = currentStatus === "want_to_watch" ? null : "want_to_watch";
    setWatchlistStatus(movie.id, nextStatus);

    try {
      if (nextStatus) {
        const res = await fetch("/api/user/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mediaId: movie.id,
            status: "want_to_watch",
            tmdbId: movie.tmdbId,
            mediaType: "movie",
            title: movie.title,
            releaseYear: movie.releaseYear,
            posterPath: movie.posterUrl,
            backdropPath: movie.backdropUrl,
          }),
        });
        if (res.status === 409) {
          const data = await res.json().catch(() => null);
          setWatchlistStatus(movie.id, null);
          showToast(
            "Already Watched",
            data?.error || "Watched titles cannot be added to your Watchlist.",
            "crimson"
          );
        }
      } else {
        await fetch(`/api/user/watchlist?mediaId=${encodeURIComponent(movie.id)}`, {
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
          mediaId: movie.id,
          rating: payload.rating,
          reviewTitle: payload.title,
          reviewText: payload.text,
          containsSpoilers: payload.containsSpoilers,
          tmdbId: movie.tmdbId,
          mediaType: "movie",
          title: movie.title,
          releaseYear: movie.releaseYear,
          posterPath: movie.posterUrl,
          backdropPath: movie.backdropUrl,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Sign in to publish your critique to the database.");
      }

      addReview({
        mediaId: movie.id,
        mediaTitle: movie.title,
        mediaType: "movie",
        mediaPoster: movie.posterUrl,
        mediaYear: movie.releaseYear,
        authorName: currentUser?.displayName || currentUser?.username || "Cinephile",
        authorUsername: currentUser?.username || "cinephile",
        authorAvatar: currentUser?.avatarUrl || "",
        rating: payload.rating as 1 | 2 | 3 | 4 | 5,
        reviewText: formattedText,
        containsSpoilers: payload.containsSpoilers,
      });

      setRating(movie.id, payload.rating as 1 | 2 | 3 | 4 | 5);
      setShowReviewForm(false);
      showToast("Critique Published", "Your review has been saved to your vault.", "gold");
    } finally {
      setIsPublishingReview(false);
    }
  };

  const toggleSpoilerReveal = (id: string) => {
    setRevealedSpoilers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="w-full min-h-screen bg-transparent pb-24 text-[#EDEAE3] relative z-1">
      {/* 1. CINEMATIC FULL-WIDTH HERO BACKDROP */}
      <div className="relative w-full h-[65vh] sm:h-[75vh] overflow-hidden bg-[#09090B]">
        <Image
          src={movie.backdropUrl}
          alt={movie.title}
          fill
          priority
          className="object-cover object-top opacity-50 scale-105"
        />
        {/* Cinematic Scrims */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090B] via-transparent to-transparent w-full sm:w-1/2" />

        {/* Play Trailer Floating Button */}
        {movie.trailerUrl && (
          <button
            onClick={() => setIsTrailerOpen(true)}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 flex items-center gap-3 px-6 py-3.5 rounded-full bg-[#17171B]/80 hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] backdrop-blur-xl border border-white/20 hover:border-[#C5A46D] font-semibold text-xs tracking-widest uppercase transition-all duration-300 hover:scale-105 shadow-[0_0_40px_rgba(0,0,0,0.8)] cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Watch Trailer</span>
          </button>
        )}
      </div>

      {/* 2. LAYERED MOVIE HEADER & DETAILS */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-44 sm:-mt-56 relative z-30">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12">
          {/* Left: Layered Poster & Quick Action Strip */}
          <div className="md:col-span-4 lg:col-span-3 space-y-4">
            <div className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-[#17171B] border-2 border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.9)]">
              <Image
                src={movie.posterUrl}
                alt={movie.title}
                fill
                priority
                className="object-cover"
              />
            </div>

            {/* Watchlist Status Action Buttons */}
            <div className="p-4 rounded-xl bg-[#17171B]/90 border border-white/8 space-y-2.5">
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F] block">
                Watchlist &amp; Status
              </span>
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
                  className={`py-2 px-3 rounded-lg border font-medium transition-all ${
                    isAlreadyWatched
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                      : "bg-[#222228] border-white/5 text-[#EDEAE3] hover:border-white/20"
                  }`}
                >
                  {isAlreadyWatched ? "Watched" : "Mark as Watched"}
                </button>
              </div>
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
              mediaId={movie.id}
              mediaType="movie"
              title={movie.title}
            />

            {/* NOIRTRACKER Quick Tracking Strip */}
            <div className="p-4 rounded-xl bg-[#17171B]/90 border border-white/8 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-mono tracking-wider text-[#C5A46D] block">
                  NOIRTRACKER
                </span>
                {isTracked && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C5A46D]/20 text-[#C5A46D]">
                    Tracking Release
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
                <Clock className="w-4 h-4" />
                <span>{isTracked ? "Tracked in NOIRTRACKER" : "+ Track in NOIRTRACKER"}</span>
              </button>
              <Link
                href="/noirtracker"
                className="text-[10px] text-[#77777F] hover:text-[#EDEAE3] flex items-center justify-center gap-1 transition-colors pt-1"
              >
                <span>View in Countdown Vault</span>
                <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
          </div>

          {/* Right: Title, Metadata, Rating Interaction, and Synopsis */}
          <div className="md:col-span-8 lg:col-span-9 space-y-8">
            <div>
              {/* Tagline */}
              {movie.tagline && (
                <p className="font-cinzel text-xs sm:text-sm tracking-[0.2em] text-[#C5A46D] uppercase mb-2 font-medium">
                  "{movie.tagline}"
                </p>
              )}

              {/* Title */}
              <h1 className="font-cinzel text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#EDEAE3]">
                {movie.title}
              </h1>

              {/* Vital Specs Bar */}
              <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs sm:text-sm text-[#77777F] mt-3">
                <span className="text-[#EDEAE3] font-semibold">{movie.releaseYear}</span>
                <span>•</span>
                {movie.runtime && (
                  <>
                    <span className="flex items-center gap-1 text-[#EDEAE3]">
                      <Clock className="w-3.5 h-3.5 text-[#C5A46D]" /> {movie.runtime} min
                    </span>
                    <span>•</span>
                  </>
                )}
                <span>{movie.language}</span>
                <span>•</span>
                <span>{movie.country}</span>
                <span>•</span>
                <span className="capitalize px-2 py-0.5 rounded bg-white/5 text-[#EDEAE3]">
                  {movie.releaseStatus.replace("_", " ")}
                </span>
                {movie.imdbId && (
                  <>
                    <span>•</span>
                    <a
                      href={`https://www.imdb.com/title/${movie.imdbId}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#F5C518]/15 hover:bg-[#F5C518]/25 border border-[#F5C518]/30 text-[#F5C518] text-xs font-mono font-bold transition-colors"
                      title="View title on IMDb"
                    >
                      <span>IMDb</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </>
                )}
              </div>

              {/* Genre Pills */}
              <div className="flex flex-wrap gap-2 mt-4">
                {movie.genres.map((genre) => (
                  <Link
                    key={genre}
                    href={`/discover?genre=${encodeURIComponent(genre)}`}
                    className="px-3 py-1 rounded-full bg-[#17171B] border border-white/10 hover:border-[#C5A46D] text-xs font-medium text-[#EDEAE3] transition-colors"
                  >
                    {genre}
                  </Link>
                ))}
                {movie.subgenres.map((sg) => (
                  <span
                    key={sg}
                    className="px-3 py-1 rounded-full bg-[#222228]/60 border border-white/5 text-xs text-[#77777F]"
                  >
                    #{sg}
                  </span>
                ))}
              </div>
            </div>

            {/* Interactive User Rating Area & External/Community Scores */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#17171B]/80 border border-white/8 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
                <InteractiveStarRating
                  value={personalRating}
                  onChange={(r) => {
                    cacheMedia(movie);
                    setRating(movie.id, r as 1 | 2 | 3 | 4 | 5);
                  }}
                  onClear={() => removeRating(movie.id)}
                  size="lg"
                  label="Your Personal Rating (5-Star Scale)"
                />

                {/* Clearly Separated External & Community Ratings */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="px-3.5 py-2 rounded-xl bg-[#09090B]/70 border border-white/8 text-xs">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#77777F] block">
                      TMDB Score
                    </span>
                    <span className="font-mono font-bold text-[#EDEAE3]">
                      {movie.communityRating ? `${Number(movie.communityRating * 2).toFixed(1)} / 10` : "N/A"}
                    </span>
                  </div>

                  <div className="px-3.5 py-2 rounded-xl bg-[#09090B]/70 border border-white/8 text-xs">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#77777F] block">
                      IMDb Rating
                    </span>
                    {movie.imdbId ? (
                      <a
                        href={`https://www.imdb.com/title/${movie.imdbId}/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono font-semibold text-[#F5C518] hover:underline inline-flex items-center gap-1"
                        title="Official IMDb API requires commercial licensing; click to view verified IMDb score directly"
                      >
                        <span>View on IMDb</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <span className="font-mono text-[#77777F]">Unavailable</span>
                    )}
                  </div>

                  <button
                    onClick={() => setShowReviewForm(!showReviewForm)}
                    className="px-4 py-2.5 rounded-xl bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] text-xs font-semibold uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{showReviewForm ? "Close Editor" : "Write Critique"}</span>
                  </button>
                </div>
              </div>

              {/* Rich-Text Review Editor */}
              {showReviewForm && (
                <div className="pt-2 animate-fade-in">
                  <RichReviewEditor
                    mediaId={movie.id}
                    initialRating={personalRating || 4}
                    onSubmit={handleReviewSubmit}
                    isSubmitting={isPublishingReview}
                  />
                </div>
              )}
            </div>

            {/* Synopsis */}
            <div className="space-y-3">
              <h2 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                SYNOPSIS
              </h2>
              <p className="text-sm sm:text-base text-[#EDEAE3]/80 leading-relaxed font-normal">
                {movie.synopsis}
              </p>
            </div>

            {/* Storytelling Tags & Recurring Themes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-[#17171B]/50 border border-white/5 space-y-2">
                <span className="text-[10px] uppercase font-mono tracking-wider text-[#C5A46D]">
                  Narrative Mechanics
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {movie.storytellingPreferences.map((sp) => (
                    <span
                      key={sp}
                      className="text-xs px-2.5 py-1 rounded-md bg-[#222228] text-[#EDEAE3]"
                    >
                      {sp}
                    </span>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#17171B]/50 border border-white/5 space-y-2">
                <span className="text-[10px] uppercase font-mono tracking-wider text-[#C5A46D]">
                  Thematic Focus
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {movie.themes.map((th) => (
                    <span
                      key={th}
                      className="text-xs px-2.5 py-1 rounded-md bg-[#222228] text-[#EDEAE3]"
                    >
                      {th}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Cast & Crew Section */}
            <div className="space-y-4 pt-4 border-t border-white/8">
              <h2 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                PRINCIPAL CREATORS & CAST
              </h2>

              {/* Director */}
              {movie.director && (
                <div className="text-xs text-[#77777F]">
                  Directed by: <strong className="text-[#EDEAE3]">{movie.director}</strong>
                </div>
              )}

              {/* Cast Members Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {movie.cast.map((actor) => (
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

            {/* NOIRTRACKER Quick Tracking Strip */}
            <div className="p-4 rounded-xl bg-[#17171B]/90 border border-white/8 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-mono tracking-wider text-[#C5A46D] block">
                  NOIRTRACKER
                </span>
                {isTracked && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#C5A46D]/20 text-[#C5A46D]">
                    Tracking Release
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
                <Clock className="w-4 h-4" />
                <span>{isTracked ? "Tracked in NOIRTRACKER" : "+ Track in NOIRTRACKER"}</span>
              </button>
              <Link
                href="/noirtracker"
                className="text-[10px] text-[#77777F] hover:text-[#EDEAE3] flex items-center justify-center gap-1 transition-colors pt-1"
              >
                <span>View in Countdown Vault</span>
                <ChevronRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        </div>

        {/* 3. WHERE TO WATCH / STREAMING AVAILABILITY */}
        <div className="mt-12 pt-8 border-t border-white/8">
          <WatchProviderPanel mediaId={movie.tmdbId} type="movie" imdbId={movie.imdbId} title={movie.title} />
        </div>

        {/* 3.5 FRIENDS RATINGS & CIRCLE */}
        <div className="mt-10">
          <FriendsTitleActivity mediaId={movie.id} />
        </div>
      </div>

      {/* 4. COMMUNITY REVIEWS SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16 pt-12 border-t border-white/8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-cinzel text-2xl font-bold text-[#EDEAE3]">
              COMMUNITY REVIEWS ({movieReviews.length})
            </h2>
            <p className="text-xs text-[#77777F] mt-1">
              Discussions and critical analyses by fellow cinephiles.
            </p>
          </div>
        </div>

        {movieReviews.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {movieReviews.map((rev) => {
              const isRevealed = revealedSpoilers[rev.id];
              return (
                <div
                  key={rev.id}
                  className="p-6 rounded-2xl bg-[#17171B]/70 border border-white/6 space-y-4 flex flex-col justify-between"
                >
                  <div>
                    {/* Author & Rating */}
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

                    {/* Review text with spoiler warning guard */}
                    <div className="pt-3">
                      {rev.containsSpoilers && !isRevealed ? (
                        <div className="p-4 rounded-xl bg-[#722D35]/15 border border-[#722D35]/40 text-center space-y-2">
                          <div className="flex items-center justify-center gap-1.5 text-xs text-[#DFCA9F] font-semibold">
                            <AlertTriangle className="w-4 h-4 text-[#C5A46D]" />
                            <span>This review contains major plot spoilers</span>
                          </div>
                          <button
                            onClick={() => toggleSpoilerReveal(rev.id)}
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
            <p className="text-xs text-[#77777F]">No community reviews written yet.</p>
            <button
              onClick={() => setShowReviewForm(true)}
              className="text-xs text-[#C5A46D] underline hover:text-[#DFCA9F]"
            >
              Be the first to record a review for {movie.title}
            </button>
          </div>
        )}
      </section>

      {/* 3.5 VERIFIED AWARDS & NOMINATIONS */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12">
        <AwardsSection entityType="movie" tmdbId={movie.tmdbId || movie.id} />
      </div>

      {/* 4. RELATED MOVIES CAROUSEL */}
      {relatedMovies.length > 0 && (
        <div className="mt-12">
          <MediaHorizontalRow
            title="Related Cinema & Similar Visions"
            subtitle="Titles sharing tone, psychological resonance, or narrative complexity"
            items={relatedMovies}
          />
        </div>
      )}

      {/* TRAILER MODAL */}
      {isTrailerOpen && movie.trailerUrl && (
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
              src={`${movie.trailerUrl}?autoplay=1`}
              title={`${movie.title} Trailer`}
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
