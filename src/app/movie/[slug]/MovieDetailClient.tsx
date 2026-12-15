"use client";

import { useState, useEffect, useMemo, useRef } from "react";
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
import { useHydrated } from "@/hooks/useHydrated";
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
import FranchiseCollectionSection from "@/components/media/FranchiseCollectionSection";
import CommunityReviewsSection from "@/components/media/CommunityReviewsSection";
import ReportModal from "@/components/community/ReportModal";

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

  const isHydrated = useHydrated();
  const personalRating = isHydrated
    ? userRatings[movie.id]?.rating ??
      (movie.tmdbId ? userRatings[String(movie.tmdbId)]?.rating : undefined) ??
      0
    : 0;

  const watchlistItem = isHydrated
    ? watchlist[movie.id] || (movie.tmdbId ? watchlist[String(movie.tmdbId)] : undefined)
    : undefined;
  const currentStatus = watchlistItem?.status;

  const isAlreadyWatched = isHydrated
    ? Boolean(
        watchedMediaIds[movie.id] || userRatings[movie.id]?.rating || trackedMovies[movie.id]?.isWatched
      )
    : false;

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

  const handleStatusChangeRef = useRef<((status: WatchlistStatus) => Promise<void>) | null>(null);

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
        handleStatusChangeRef.current?.("want_to_watch");
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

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

  useEffect(() => {
    handleStatusChangeRef.current = handleStatusChange;
  });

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
    <div className="w-full min-h-screen bg-transparent pb-24 text-[#F2EFE9]">
      {/* 1. CINEMATIC HERO BACKDROP */}
      <div className="relative w-full h-[46vh] sm:h-[54vh] min-h-[320px] max-h-[540px] overflow-hidden bg-[#07080A]">
        <Image
          src={(movie.backdropUrl || movie.posterUrl).replace("/t/p/original/", "/t/p/w1280/")}
          alt={movie.title}
          fill
          priority
          unoptimized={(movie.backdropUrl || movie.posterUrl).includes("image.tmdb.org")}
          sizes="100vw"
          className="object-cover object-top opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#07080A] via-[#07080A]/60 to-black/25" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07080A] via-[#07080A]/45 to-transparent" />
      </div>

      {/* 2. HERO COMPOSITE: POSTER, METADATA & PRIMARY ACTIONS */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-32 sm:-mt-40 relative z-20 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-10 items-end">
          {/* Poster */}
          <div className="md:col-span-4 lg:col-span-3">
            <div className="relative aspect-[2/3] w-44 sm:w-56 md:w-full rounded-2xl overflow-hidden bg-[#0E1013] ring-1 ring-white/[0.12] shadow-[0_24px_60px_rgba(0,0,0,0.9)]">
              <Image
                src={movie.posterUrl.replace("/t/p/original/", "/t/p/w500/")}
                alt={movie.title}
                fill
                priority
                unoptimized={movie.posterUrl.includes("image.tmdb.org")}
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
              {movie.titleLogoUrl ? (
                <div className="py-1">
                  <h1 className="sr-only">{movie.title}</h1>
                  <div className="relative h-12 sm:h-16 w-60 sm:w-80">
                    <Image
                      src={movie.titleLogoUrl}
                      alt={movie.title}
                      fill
                      priority
                      unoptimized={movie.titleLogoUrl.includes("image.tmdb.org")}
                      sizes="320px"
                      className="object-contain object-left drop-shadow-[0_4px_20px_rgba(0,0,0,0.85)]"
                    />
                  </div>
                </div>
              ) : (
                <h1 className="font-sans text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#E4E5E7] leading-[1.08]">
                  {movie.title}
                </h1>
              )}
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
                    className="px-3 py-1 rounded-full bg-white/[0.06] ring-1 ring-white/[0.1] hover:ring-white/25 text-xs text-[#F2EFE9] transition-all"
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

              {isHydrated && currentUser && (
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

        {/* Sticky Section Navigation */}
        <nav
          aria-label="Movie Sections"
          className="sticky top-14 sm:top-16 z-30 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-2.5 bg-[#08090A]/92 backdrop-blur-md border-y border-[#24272B] flex items-center gap-5 overflow-x-auto no-scrollbar text-xs font-medium text-[#92979E]"
        >
          <a href="#overview" className="hover:text-[#E4E5E7] whitespace-nowrap transition-colors">Overview</a>
          <a href="#cast" className="hover:text-[#E4E5E7] whitespace-nowrap transition-colors">Cast &amp; Crew</a>
          {(movie.videos?.length || movie.gallery?.backdrops?.length) && (
            <a href="#media" className="hover:text-[#E4E5E7] whitespace-nowrap transition-colors">Media</a>
          )}
          <a href="#reviews" className="hover:text-[#E4E5E7] whitespace-nowrap transition-colors">Reviews</a>
          {(relatedMovies.length > 0 || recommendationsList.length > 0) && (
            <a href="#related" className="hover:text-[#E4E5E7] whitespace-nowrap transition-colors">Related</a>
          )}
        </nav>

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

        {/* 4. OVERVIEW & ADDITIONAL MOVIE DETAILS */}
        <section id="overview" className="pt-8 border-t border-[#24272B] grid grid-cols-1 lg:grid-cols-12 gap-8 scroll-mt-28">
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
              <div className="flex justify-between py-1.5 border-b border-[#24272B]/60">
                <span>Director</span>
                <span className="text-[#E4E5E7]">{movie.director}</span>
              </div>
            )}
            {movie.budget && (
              <div className="flex justify-between py-1.5 border-b border-[#24272B]/60">
                <span>Budget</span>
                <span className="text-[#E4E5E7] font-mono">${movie.budget.toLocaleString("en-US")}</span>
              </div>
            )}
            {movie.revenue && (
              <div className="flex justify-between py-1.5 border-b border-[#24272B]/60">
                <span>Box Office</span>
                <span className="text-[#E4E5E7] font-mono">${movie.revenue.toLocaleString("en-US")}</span>
              </div>
            )}
            {movie.productionCompanies && movie.productionCompanies.length > 0 && (
              <div className="flex justify-between gap-4 py-1.5">
                <span className="shrink-0">Production</span>
                <span className="text-[#E4E5E7] text-right truncate">{movie.productionCompanies.join(", ")}</span>
              </div>
            )}
          </div>
        </section>

        {/* FRANCHISE COLLECTION */}
        <FranchiseCollectionSection currentTmdbId={movie.tmdbId} collection={movie.collection} />

        {/* 5. CAST & CREW WITH REAL PHOTOGRAPHS */}
        <div id="cast" className="pt-8 border-t border-[#24272B] scroll-mt-28">
          <CastAndCrewSection cast={movie.cast} crew={movie.crew} />
        </div>

        {/* 6. TRAILERS & VIDEOS + IMAGE GALLERY */}
        {(movie.videos?.length || movie.gallery?.backdrops?.length) && (
          <div id="media" className="pt-8 border-t border-[#24272B] scroll-mt-28">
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
        <CommunityReviewsSection
          title={movie.title}
          reviews={allMovieReviews}
          onWriteReview={() => setShowReviewForm(true)}
          onToggleLike={(id) => toggleLikeReview(id)}
          onReport={(id) => setReportingTarget({ id, type: "review" })}
        />

        {/* 10. SIMILAR MOVIES & 11. RELATED RECOMMENDATIONS */}
        <div id="related" className="space-y-10 scroll-mt-28">
          {relatedMovies.length > 0 && (
            <div className="pt-8 border-t border-[#24272B]">
              <MediaHorizontalRow
                title="Similar Movies"
                subtitle={`Closely aligned with ${movie.title} (${movie.genres.slice(0, 2).join(" / ")})`}
                items={relatedMovies}
              />
            </div>
          )}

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
