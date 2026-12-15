"use client";

import { useState, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Compass, Sparkles, Star, Play } from "lucide-react";
import { MediaItem } from "@/types";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function normalizeBackdropUrl(url: string): string {
  if (!url.includes("image.tmdb.org/t/p/")) return url;
  return url.replace(/\/t\/p\/(original|w1920|w500)\//, "/t/p/w1280/");
}

function normalizeThumbUrl(url: string): string {
  if (!url.includes("image.tmdb.org/t/p/")) return url;
  return url.replace(/\/t\/p\/(original|w500|w780|w1280)\//, "/t/p/w185/");
}

interface CinemaHeroStageProps {
  items: MediaItem[];
}

export default function CinemaHeroStage({ items }: CinemaHeroStageProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false
  );

  useEffect(() => {
    const onVis = () => setIsTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    if (items.length <= 1 || reducedMotion || isTabHidden) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, 7000);
    return () => clearInterval(timer);
  }, [items.length, reducedMotion, isTabHidden]);

  const active = items[activeIndex] || items[0];
  if (!active) return null;

  const detailHref = active.type === "tv" ? `/tv/${active.slug}` : `/movie/${active.slug}`;
  const backdropSrc = normalizeBackdropUrl(active.backdropUrl || active.posterUrl);
  const isTmdbBackdrop = backdropSrc.includes("image.tmdb.org");

  return (
    <section className="relative w-full min-h-[470px] sm:min-h-[540px] lg:min-h-[590px] flex items-end overflow-hidden bg-[#07080A] border-b border-white/[0.06]">
      {/* Full-Bleed Widescreen Backdrop */}
      <div className="absolute inset-0">
        <Image
          key={active.id}
          src={backdropSrc}
          alt={active.title}
          fill
          priority
          unoptimized={isTmdbBackdrop}
          sizes="100vw"
          className={`object-cover object-center opacity-75 ${
            reducedMotion || isTabHidden ? "" : "cinnoir-ken-burns"
          }`}
        />
        {/* Multi-directional obsidian editorial scrims */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#07080A] via-[#07080A]/55 to-black/35" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07080A]/95 via-[#07080A]/65 to-transparent" />
      </div>

      {/* Foreground Editorial Composition */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-8 sm:pb-12">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          {/* Left: Featured Title + Platform Purpose */}
          <div className="max-w-2xl space-y-4">
            <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#F2EFE9]/85">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.08] backdrop-blur-md ring-1 ring-white/15 text-[11px] font-medium tracking-wide">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                {active.type === "tv" ? "Featured Series" : "Featured Film"}
              </span>
              <span className="text-[#969BA3] tabular-nums">{active.releaseYear || "TBA"}</span>
              {active.genres?.slice(0, 2).map((g) => (
                <span key={g} className="text-[#969BA3]">
                  · {g}
                </span>
              ))}
              {active.communityRating > 0 && (
                <span className="inline-flex items-center gap-1 text-[#F2EFE9] font-medium tabular-nums">
                  <Star className="w-3.5 h-3.5 fill-[#C8A96E] text-[#C8A96E]" />
                  {active.communityRating.toFixed(1)}
                </span>
              )}
            </div>

            <Link href={detailHref} prefetch={false} className="block group">
              <h1 className="font-cinzel text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#F2EFE9] group-hover:text-white transition-colors leading-[1.05] drop-shadow-[0_4px_24px_rgba(0,0,0,0.75)]">
                {active.title}
              </h1>
            </Link>

            {active.synopsis && (
              <p className="text-sm sm:text-[15px] text-[#F2EFE9]/80 line-clamp-2 leading-relaxed max-w-xl">
                {active.synopsis}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={detailHref}
                prefetch={false}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#F2EFE9] hover:bg-white text-[#07080A] text-sm font-semibold transition-all duration-150 shadow-lg"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Explore Title</span>
              </Link>
              <Link
                href="/find-my-type"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[var(--accent-deep)]/90 hover:bg-[var(--accent)] text-white text-sm font-semibold ring-1 ring-white/15 backdrop-blur-md transition-all duration-150"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Find My Type</span>
              </Link>
              <Link
                href="/discover"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-[#F2EFE9] text-sm font-medium ring-1 ring-white/10 backdrop-blur-md transition-all duration-150"
              >
                <Compass className="w-3.5 h-3.5 text-[#969BA3]" />
                <span>Catalogue</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#969BA3]" />
              </Link>
            </div>
          </div>

          {/* Right: Sleek Filmstrip Switcher */}
          {items.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
              {items.map((item, idx) => {
                const isSelected = idx === activeIndex;
                const thumbSrc = normalizeThumbUrl(item.posterUrl || item.backdropUrl);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Preview ${item.title}`}
                    className={`group relative shrink-0 w-12 sm:w-14 aspect-[2/3] rounded-lg overflow-hidden transition-all duration-200 cursor-pointer ${
                      isSelected
                        ? "ring-2 ring-[#F2EFE9] scale-105 shadow-[0_8px_24px_rgba(0,0,0,0.8)]"
                        : "ring-1 ring-white/15 opacity-55 hover:opacity-90"
                    }`}
                  >
                    <Image
                      src={thumbSrc}
                      alt={item.title}
                      fill
                      unoptimized={thumbSrc.includes("image.tmdb.org")}
                      sizes="60px"
                      className="object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
