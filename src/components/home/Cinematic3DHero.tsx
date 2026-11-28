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
  const { watchlist, setWatchlistStatus, userSettings, cacheMedia } = useCinnoirStore();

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
      className="relative w-full min-h-[60vh] sm:min-h-[76vh] flex items-end pb-8 sm:pb-14 pt-20 sm:pt-28 overflow-hidden border-b border-white/8 bg-[#09090B]"
    >
      {/* Full-Bleed Cinematic Backdrop (renders active slide only for zero-lag mobile decoding) */}
      <div className="absolute inset-0 z-0">
        <Image
          key={activeMedia.id}
          src={activeMedia.backdropUrl}
          alt={activeMedia.title}
          fill
          unoptimized={activeMedia.backdropUrl.includes("image.tmdb.org")}
          priority
          sizes="100vw"
          className="object-cover object-center"
        />
        {/* Controlled Chiaroscuro Gradients */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/65 to-[#09090B]/30" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#09090B]/95 via-[#09090B]/55 to-transparent" />
      </div>

      {/* Main Content Composition */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
          {/* Left: Featured Artwork Poster + Editorial Info */}
          <div className="flex flex-col sm:flex-row sm:items-end gap-6 max-w-3xl">
            {/* Poster Composition */}
            <Link
              href={`/${activeMedia.type}/${activeMedia.slug}`}
              className="hidden sm:block relative w-40 lg:w-48 aspect-[2/3] rounded-2xl overflow-hidden border border-[#C5A46D]/40 shadow-[0_24px_60px_rgba(0,0,0,0.9),0_0_25px_rgba(197,164,109,0.18)] shrink-0 group ring-1 ring-white/10"
            >
              <Image
                src={activeMedia.posterUrl}
                alt={activeMedia.title}
                fill
                unoptimized={activeMedia.posterUrl.includes("image.tmdb.org")}
                sizes="192px"
                className="object-cover group-hover:scale-105 transition-transform duration-500"
              />
            </Link>

            {/* Title, Metadata & Synopsis */}
            <div className="space-y-4 cinnoir-on-backdrop">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#C5A46D]/20 border border-[#C5A46D]/40 text-[#C5A46D] text-[10px] font-mono uppercase tracking-widest">
                  {activeMedia.type === "tv" ? <Tv className="w-3 h-3" /> : <Film className="w-3 h-3" />}
                  <span>{activeMedia.type === "tv" ? "Featured Series" : "Featured Film"}</span>
                </span>

                <span className="text-xs font-mono text-[#EDEAE3]/80">{activeMedia.releaseYear}</span>

                {activeMedia.communityRating > 0 && (
                  <span className="inline-flex items-center gap-1 text-xs font-mono text-[#C5A46D]">
                    <Star className="w-3.5 h-3.5 fill-[#C5A46D]" />
                    <span>{(activeMedia.communityRating * 2).toFixed(1)} TMDB</span>
                  </span>
                )}
              </div>

              <h1 className="font-cinzel text-3xl sm:text-5xl lg:text-6xl font-bold text-[#EDEAE3] leading-[1.08] tracking-tight">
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
                  className="inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs uppercase tracking-wider transition-colors"
                >
                  <span>Explore Title</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <button
                  type="button"
                  onClick={handleToggleWatchlist}
                  className={`inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl border text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                    isBookmarked
                      ? "bg-[#C5A46D]/20 border-[#C5A46D] text-[#C5A46D]"
                      : "bg-[#17171B]/90 border-white/15 text-[#EDEAE3] hover:border-[#C5A46D]"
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
              <div className="flex items-center gap-1.5">
                {slides.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`View featured title ${idx + 1}: ${s.title}`}
                    onClick={() => setActiveIndex(idx)}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      idx === activeIndex ? "w-7 bg-[#C5A46D]" : "w-2 bg-white/30 hover:bg-white/60"
                    }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous featured title"
                  onClick={goPrev}
                  className="p-2.5 rounded-xl bg-[#17171B]/90 border border-white/15 text-[#EDEAE3] hover:border-[#C5A46D] hover:text-[#C5A46D] transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next featured title"
                  onClick={goNext}
                  className="p-2.5 rounded-xl bg-[#17171B]/90 border border-white/15 text-[#EDEAE3] hover:border-[#C5A46D] hover:text-[#C5A46D] transition-colors cursor-pointer"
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
