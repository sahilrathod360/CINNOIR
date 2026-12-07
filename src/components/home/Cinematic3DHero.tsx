"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Star,
  ArrowRight,
  Bookmark,
  Check,
  Film,
  Tv,
  Compass,
} from "lucide-react";
import { MediaItem } from "@/types";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";

interface Cinematic3DHeroProps {
  featuredItems?: MediaItem[];
}

export default function Cinematic3DHero({ featuredItems = [] }: Cinematic3DHeroProps) {
  const isHydrated = useHydrated();
  const { currentUser, openAuth, watchlist, setWatchlistStatus, userSettings, cacheMedia } = useCinnoirStore();

  const slides = featuredItems.filter((item) => Boolean(item.backdropUrl && item.posterUrl)).slice(0, 6);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const reduceMotion =
    (isHydrated && userSettings.accessibility.reduceMotion) ||
    (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const goNext = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  const goPrev = useCallback(() => {
    if (slides.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  // Auto-rotate slideshow (pauses on hover or reduced motion)
  useEffect(() => {
    if (slides.length <= 1 || isPaused || reduceMotion) return;
    const timer = setInterval(goNext, 7000);
    return () => clearInterval(timer);
  }, [slides.length, isPaused, reduceMotion, goNext]);

  // Keyboard navigation (Left/Right arrows)
  useEffect(() => {
    if (slides.length <= 1) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable)) {
        return;
      }
      if (e.key === "ArrowLeft") goPrev();
      else if (e.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [slides.length, goPrev, goNext]);

  const activeMedia = slides[activeIndex];

  // Fallback minimalist hero only if TMDB feed is temporarily unavailable
  if (!activeMedia) {
    return (
      <section className="relative w-full min-h-[60vh] flex items-center justify-center border-b border-white/5 bg-[#09090B] px-6 py-20 text-center">
        <div className="max-w-3xl space-y-6">
          <span className="text-[11px] font-mono uppercase tracking-[0.25em] text-[#C5A46D]">
            CINNOIR REPERTORY
          </span>
          <h1 className="font-cinzel text-4xl sm:text-6xl font-bold text-[#EDEAE3]">
            EVERY STORY LEAVES A MARK.
          </h1>
          <p className="text-sm sm:text-base text-[#77777F] max-w-xl mx-auto">
            Discover curated cinema, track your episodic progress with NOIRTRACKER, and connect with fellow cinephiles.
          </p>
          <div className="flex flex-wrap justify-center gap-4 pt-2">
            <Link
              href="/discover"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#C5A46D] text-[#09090B] font-semibold text-xs uppercase tracking-wider"
            >
              <Compass className="w-4 h-4" />
              <span>Explore Discover</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const isBookmarked = isHydrated ? Boolean(watchlist[activeMedia.id]) : false;

  const handleToggleWatchlist = () => {
    cacheMedia(activeMedia);
    setWatchlistStatus(activeMedia.id, isBookmarked ? null : "want_to_watch");
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 45) {
      if (diff > 0) goNext();
      else goPrev();
    }
    touchStartX.current = null;
  };

  return (
    <section
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative w-full min-h-[66vh] sm:min-h-[82vh] flex flex-col justify-between pb-8 sm:pb-14 pt-6 sm:pt-10 overflow-hidden border-b border-white/10 bg-[var(--bg-primary)]"
    >
      {/* Full-Bleed Cinematic Backdrop with restrained Ken Burns motion */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <Image
          key={activeMedia.id}
          src={activeMedia.backdropUrl}
          alt={activeMedia.title}
          fill
          unoptimized={activeMedia.backdropUrl.includes("image.tmdb.org")}
          priority
          sizes="100vw"
          className={`object-cover object-center ${reduceMotion ? "" : "cinnoir-ken-burns"}`}
        />
        {/* Chiaroscuro Editorial Gradients + Theme Atmosphere */}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-primary)] via-[var(--bg-primary)]/70 to-black/45" />
        <div className="absolute inset-0 bg-gradient-to-r from-[var(--bg-primary)]/95 via-[var(--bg-primary)]/60 to-transparent" />
        <div className="absolute inset-0 cinnoir-atmosphere pointer-events-none" />
      </div>

      {/* Top Editorial Masthead & Auth / Discovery Entry */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 cinnoir-on-backdrop">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-white/10">
          <div className="space-y-1.5">
            <span className="inline-block text-[10px] font-mono uppercase tracking-[0.26em] text-[var(--accent)]">
              CINNOIR · FILM &amp; TELEVISION INTELLIGENCE
            </span>
            <p className="font-cinzel text-xl sm:text-2xl lg:text-3xl font-semibold tracking-wide text-[#EDEAE3]">
              Every Story Leaves a Mark.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isHydrated && !currentUser ? (
              <>
                <button
                  type="button"
                  onClick={() => openAuth("signin")}
                  className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-[#EDEAE3] transition-colors cursor-pointer"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuth("signup")}
                  className="px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-semibold transition-colors cursor-pointer"
                >
                  Create Account
                </button>
              </>
            ) : (
              <Link
                href="/find-my-type"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-[#EDEAE3] transition-colors"
              >
                <span>Open Find My Type</span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--accent)]" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Composition */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
          {/* Left: Featured Artwork Poster + Editorial Info */}
          <div className="flex flex-col sm:flex-row sm:items-end gap-6 max-w-3xl">
            {/* Poster Composition */}
            <Link
              href={`/${activeMedia.type}/${activeMedia.slug}`}
              className="hidden sm:block relative w-36 lg:w-44 aspect-[2/3] rounded-lg overflow-hidden shrink-0 cinnoir-poster-frame"
            >
              <Image
                src={activeMedia.posterUrl}
                alt={activeMedia.title}
                fill
                unoptimized={activeMedia.posterUrl.includes("image.tmdb.org")}
                sizes="176px"
                className="object-cover"
              />
            </Link>

            {/* Title, Metadata & Synopsis */}
            <div className="space-y-3 cinnoir-on-backdrop">
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#A1A1AA]">
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white/10 text-[#EDEAE3] text-[11px] font-medium">
                  {activeMedia.type === "tv" ? <Tv className="w-3 h-3" /> : <Film className="w-3 h-3" />}
                  <span>{activeMedia.type === "tv" ? "Series" : "Film"}</span>
                </span>

                <span>{activeMedia.releaseYear}</span>

                {activeMedia.communityRating > 0 && (
                  <span className="inline-flex items-center gap-1 text-[var(--accent)] tabular-nums font-medium">
                    <Star className="w-3.5 h-3.5 fill-current" />
                    <span>{(activeMedia.communityRating * 2).toFixed(1)} TMDB</span>
                  </span>
                )}
              </div>

              <h1 className="font-cinzel text-3xl sm:text-4xl lg:text-5xl font-bold text-[#EDEAE3] leading-[1.08] tracking-tight">
                {activeMedia.title}
              </h1>

              {activeMedia.genres && activeMedia.genres.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {activeMedia.genres.slice(0, 3).map((g) => (
                    <span
                      key={g}
                      className="px-2.5 py-0.5 rounded-md bg-white/10 text-[11px] text-[#EDEAE3]/90"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              )}

              <p className="text-xs sm:text-sm text-[#EDEAE3]/80 leading-relaxed line-clamp-3 max-w-2xl">
                {activeMedia.synopsis}
              </p>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-2">
                <Link
                  href={`/${activeMedia.type}/${activeMedia.slug}`}
                  className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] font-semibold text-xs uppercase tracking-wider transition-colors"
                >
                  <span>Explore Title</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <button
                  type="button"
                  onClick={handleToggleWatchlist}
                  className={`inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-lg border text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                    isBookmarked
                      ? "bg-[var(--accent)]/20 border-[var(--accent)] text-[var(--accent)]"
                      : "bg-[var(--bg-surface)]/90 border-white/15 text-[#EDEAE3] hover:border-[var(--accent)]"
                  }`}
                >
                  {isBookmarked ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                  <span>{isBookmarked ? "In Watchlist" : "Add to Watchlist"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Slideshow Navigation Controls & Dots */}
          {slides.length > 1 && (
            <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
              <span className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                {String(activeIndex + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
              </span>
              <div className="flex items-center gap-1.5">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`View featured title ${idx + 1}: ${s.title}`}
                    onClick={() => setActiveIndex(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === activeIndex ? "w-7 bg-[var(--accent)]" : "w-2 bg-white/30 hover:bg-white/60"
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous featured title"
                  onClick={goPrev}
                  className="p-2.5 rounded-lg bg-[var(--bg-surface)]/90 border border-white/15 text-[#EDEAE3] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next featured title"
                  onClick={goNext}
                  className="p-2.5 rounded-lg bg-[var(--bg-surface)]/90 border border-white/15 text-[#EDEAE3] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
