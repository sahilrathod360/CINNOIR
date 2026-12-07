"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Play,
  Bookmark,
  Check,
  Clock,
  Globe,
  Film,
  Heart,
  X,
  AlertTriangle,
  MessageSquare,
  Flag,
  ExternalLink,
  FolderPlus,
  NotebookPen,
  Star,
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
import ExternalRatingsPanel from "@/components/media/ExternalRatingsPanel";
import CastAndCrewSection from "@/components/media/CastAndCrewSection";
import VideosAndGallerySection from "@/components/media/VideosAndGallerySection";
import AddToCollectionModal from "@/components/media/AddToCollectionModal";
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
    watchedMediaIds,
    setWatchlistStatus,
    reviews,
    addReview,
    toggleLikeReview,
    trackedMovies,
    cacheMedia,
    showToast,
  } = useCinnoirStore();

  const [isTrailerOpen, setIsTrailerOpen] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [isPublishingReview, setIsPublishingReview] = useState(false);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});
  const [dbReviews, setDbReviews] = useState<UserReview[]>([]);
  const [reportingTarget, setReportingTarget] = useState<{ id: string; type: "review" } | null>(null);
  const [privateNoteOpen, setPrivateNoteOpen] = useState(false);
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);

  const personalRating =
    userRatings[movie.id]?.rating ??
    (movie.tmdbId ? userRatings[String(movie.tmdbId)]?.rating : undefined) ??
    0;

  const watchlistItem =
    watchlist[movie.id] || (movie.tmdbId ? watchlist[String(movie.tmdbId)] : undefined);
  const currentStatus = watchlistItem?.status;

  const isAlreadyWatched = Boolean(
    watchedMediaIds[movie.id] || userRatings[movie.id]?.rating || trackedMovies[movie.id]?.isWatched
  );

  // Load reviews from database
  useEffect(() => {
    fetch(`/api/reviews?mediaId=${encodeURIComponent(movie.id)}`)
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
              mediaTitle: movie.title,
              mediaType: "movie",
              mediaPoster: movie.posterUrl,
              mediaYear: movie.releaseYear,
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
  }, [movie.id, movie.title, movie.posterUrl, movie.releaseYear]);

  const allMovieReviews = useMemo(() => {
    const local = reviews.filter((r) => r.mediaId === movie.id);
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
  }, [reviews, dbReviews, movie.id]);

  // Keyboard shortcut: 'W' toggles watchlist when not typing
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
      cacheMedia(movie);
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

    cacheMedia(movie);
    const nextStatus = currentStatus === "want_to_watch" ? null : "want_to_watch";
    setWatchlistStatus(movie.id, nextStatus);

    try {
      if (nextStatus) {
        const res = await fetch("/api/user/watchlist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mediaId: movie.id,
            status: nextStatus,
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
        throw new Error(errData.error || "Sign in to publish your review.");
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
      showToast("Review Published", "Your review has been saved.", "gold");
    } finally {
      setIsPublishingReview(false);
    }
  };

  const toggleRevealSpoiler = (id: string) => {
    setRevealedSpoilers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const formatRuntime = (mins?: number) => {
    if (!mins) return null;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const recommendationsList = useMemo(() => {
    const recs = movie.recommendations || [];
    const seen = new Set(relatedMovies.map((r) => r.tmdbId || r.id));
    return recs.filter((r) => !seen.has(r.tmdbId || r.id));
  }, [movie.recommendations, relatedMovies]);

  return (
    <div className="w-full min-h-screen bg-[#08090A] pb-24 text-[#E4E5E7]">
      {/* 1. CINEMATIC HERO BACKDROP */}
      <div className="relative w-full h-[46vh] sm:h-[54vh] min-h-[320px] max-h-[520px] overflow-hidden bg-[#08090A]">
        <Image
          src={movie.backdropUrl || movie.posterUrl}
          alt={movie.title}
          fill
          priority
          sizes="100vw"
          className="object-cover object-top opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#08090A] via-[#08090A]/65 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#08090A] via-[#08090A]/40 to-transparent" />
      </div>

      {/* 2. HERO COMPOSITE: POSTER, METADATA & PRIMARY ACTIONS */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-32 sm:-mt-40 relative z-20 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-10 items-end">
          {/* Poster */}
          <div className="md:col-span-4 lg:col-span-3">
            <div className="relative aspect-[2/3] w-44 sm:w-56 md:w-full rounded-xl overflow-hidden bg-[#111214] border border-[#24272B] shadow-[0_24px_60px_rgba(0,0,0,0.9)]">
              <Image
                src={movie.posterUrl}
                alt={movie.title}
                fill
                priority
                sizes="(max-width: 768px) 224px, 280px"
                className="object-cover"
              />
            </div>
          </div>

          {/* Title, Metadata & Primary Actions */}
          <div className="md:col-span-8 lg:col-span-9 space-y-5">
            <div className="space-y-2">
              {movie.tagline && (
                <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#92979E]">
                  {movie.tagline}
                </p>
              )}
              <h1 className="font-sans text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#E4E5E7] leading-[1.08]">
                {movie.title}
              </h1>
              {movie.originalTitle && movie.originalTitle !== movie.title && (
                <p className="text-sm text-[#92979E]">{movie.originalTitle}</p>
              )}

              {/* Vital Specs */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs sm:text-sm text-[#92979E] pt-1">
                <span className="text-[#E4E5E7] font-semibold">{movie.releaseYear || "TBA"}</span>
                {movie.certification && (
                  <>
                    <span>·</span>
                    <span className="px-2 py-0.5 rounded bg-[#111214] border border-[#24272B] text-[11px] font-mono text-[#E4E5E7]">
                      {movie.certification}
                    </span>
                  </>
                )}
                {formatRuntime(movie.runtime) && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {formatRuntime(movie.runtime)}
                    </span>
                  </>
                )}
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Globe className="w-3.5 h-3.5" /> {movie.country}
                </span>
                <span>·</span>
                <span>{movie.language}</span>
                <span>·</span>
                <span className="capitalize">{movie.releaseStatus.replace("_", " ")}</span>
                {movie.director && (
                  <>
                    <span>·</span>
                    <span>
                      Directed by <strong className="text-[#E4E5E7] font-medium">{movie.director}</strong>
                    </span>
                  </>
                )}
              </div>

              {/* Genres */}
              <div className="flex flex-wrap items-center gap-2 pt-2">
                {movie.genres.map((genre) => (
                  <Link
                    key={genre}
                    href={`/discover?type=movie&genre=${encodeURIComponent(genre)}`}
                    className="px-2.5 py-1 rounded-md bg-[#111214] border border-[#24272B] hover:border-[#92979E]/60 text-xs text-[#E4E5E7] transition-colors"
                  >
                    {genre}
                  </Link>
                ))}
                {movie.imdbId && (
                  <a
                    href={`https://www.imdb.com/title/${movie.imdbId}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#111214] border border-[#24272B] hover:border-[#92979E]/60 text-xs font-mono text-[#92979E] hover:text-[#E4E5E7] transition-colors"
                  >
                    <span>IMDb</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>

            {/* Primary Actions Bar */}
            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              {movie.trailerUrl && (
                <button
                  type="button"
                  onClick={() => setIsTrailerOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#791B24] hover:bg-[#96232E] text-[#E4E5E7] text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Watch Trailer</span>
                </button>
              )}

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

        {/* 3. PERSONAL RATING & EXTERNAL RATINGS */}
        <section className="pt-8 border-t border-[#24272B] space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <InteractiveStarRating
              value={personalRating}
              onChange={(r) => {
                cacheMedia(movie);
                setRating(movie.id, r as 1 | 2 | 3 | 4 | 5);
              }}
              onClear={() => removeRating(movie.id)}
              size="lg"
              label="Your Rating"
            />

            <ExternalRatingsPanel
              type="movie"
              tmdbId={movie.tmdbId}
              imdbId={movie.imdbId}
              tmdbScore={movie.communityRating}
              title={movie.title}
              year={movie.releaseYear}
            />
          </div>

          {showReviewForm && (
            <div className="pt-4 border-t border-[#24272B]">
              <RichReviewEditor
                mediaId={movie.id}
                initialRating={personalRating || 4}
                onSubmit={handleReviewSubmit}
                isSubmitting={isPublishingReview}
              />
            </div>
          )}
        </section>

        {/* 4. OVERVIEW */}
        <section className="pt-8 border-t border-[#24272B] grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-3">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#E4E5E7]">
              Overview
            </h2>
            <p className="text-sm sm:text-base text-[#E4E5E7]/85 leading-relaxed">
              {movie.synopsis}
            </p>
          </div>
          <div className="lg:col-span-4 space-y-2 text-xs text-[#92979E] border-l border-[#24272B] pl-0 lg:pl-6">
            <div className="flex justify-between py-1.5 border-b border-[#24272B]/60">
              <span>Release Date</span>
              <span className="text-[#E4E5E7] font-mono">{movie.releaseDate || movie.releaseYear || "TBA"}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#24272B]/60">
              <span>Original Language</span>
              <span className="text-[#E4E5E7] font-mono">{movie.language}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-[#24272B]/60">
              <span>Country</span>
              <span className="text-[#E4E5E7]">{movie.country}</span>
            </div>
            {movie.director && (
              <div className="flex justify-between py-1.5">
                <span>Director</span>
                <span className="text-[#E4E5E7]">{movie.director}</span>
              </div>
            )}
          </div>
        </section>

        {/* 5. CAST & CREW WITH REAL PHOTOGRAPHS */}
        <div className="pt-8 border-t border-[#24272B]">
          <CastAndCrewSection cast={movie.cast} crew={movie.crew} />
        </div>

        {/* 6. TRAILERS & VIDEOS + IMAGE GALLERY */}
        {(movie.videos?.length || movie.gallery?.backdrops?.length) && (
          <div className="pt-8 border-t border-[#24272B]">
            <VideosAndGallerySection
              title={movie.title}
              videos={movie.videos}
              gallery={movie.gallery}
            />
          </div>
        )}

        {/* 7. WHERE TO WATCH */}
        <div className="pt-8 border-t border-[#24272B]">
          <WatchProviderPanel
            mediaId={movie.tmdbId}
            type="movie"
            imdbId={movie.imdbId}
            title={movie.title}
          />
        </div>

        {/* 8. FRIENDS ACTIVITY & AWARDS */}
        <FriendsTitleActivity mediaId={movie.id} />
        {movie.tmdbId && <AwardsSection entityType="movie" tmdbId={movie.tmdbId} />}

        {/* 9. COMMUNITY REVIEWS */}
        <section className="pt-8 border-t border-[#24272B] space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#E4E5E7]">
              Community Reviews ({allMovieReviews.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowReviewForm(true)}
              className="text-xs font-semibold text-[#E4E5E7] hover:text-white underline underline-offset-4 cursor-pointer"
            >
              Write Review
            </button>
          </div>

          {allMovieReviews.length === 0 ? (
            <p className="text-xs text-[#92979E] py-4">
              No reviews yet for {movie.title}. Be the first to share your thoughts.
            </p>
          ) : (
            <div className="divide-y divide-[#24272B]">
              {allMovieReviews.map((review) => {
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

        {/* 10. SIMILAR MOVIES */}
        {relatedMovies.length > 0 && (
          <div className="pt-8 border-t border-[#24272B]">
            <MediaHorizontalRow
              title="Similar Movies"
              subtitle={`Closely aligned with ${movie.title}`}
              items={relatedMovies}
            />
          </div>
        )}

        {/* 11. RELATED RECOMMENDATIONS */}
        {recommendationsList.length > 0 && (
          <div className="pt-8 border-t border-[#24272B]">
            <MediaHorizontalRow
              title="Recommended Next"
              subtitle="Based on genre, narrative tone, and viewer overlap"
              items={recommendationsList}
            />
          </div>
        )}
      </div>

      {/* Modals */}
      <AfterCreditsModal
        isOpen={privateNoteOpen}
        onClose={() => setPrivateNoteOpen(false)}
        mediaId={movie.id}
        mediaType="movie"
        title={movie.title}
      />

      <AddToCollectionModal
        isOpen={collectionModalOpen}
        onClose={() => setCollectionModalOpen(false)}
        mediaId={movie.id}
        title={movie.title}
      />

      <ReportModal
        isOpen={Boolean(reportingTarget)}
        onClose={() => setReportingTarget(null)}
        targetType="review"
        targetId={reportingTarget?.id || ""}
      />

      {isTrailerOpen && movie.trailerUrl && (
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
              src={movie.trailerUrl}
              title={`${movie.title} Trailer`}
              className="w-full h-full"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  );
}
