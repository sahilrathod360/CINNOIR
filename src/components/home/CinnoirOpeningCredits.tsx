"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Film, Compass, Library, Sparkles, ArrowRight, Clapperboard } from "lucide-react";
import type { MediaItem } from "@/types";

const DOOMSDAY_END_IST = new Date("2026-12-17T23:59:59+05:30").getTime();

export default function CinnoirOpeningCredits({ items }: { items: MediaItem[] }) {
  const posters = items.filter((m) => Boolean(m.posterUrl)).slice(0, 6);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showDoomsdayPromo, setShowDoomsdayPromo] = useState(false);

  useEffect(() => {
    const update = () => {
      const remaining = DOOMSDAY_END_IST - Date.now();
      setShowDoomsdayPromo(remaining > 0);
      if (remaining > 0) timer = setTimeout(update, Math.min(remaining, 2147483647));
    };
    let timer = setTimeout(update, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (posters.length <= 1) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % posters.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [posters.length]);

  const featured = posters[activeIndex] || posters[0];

  return (
    <section className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4">
      <div className="relative rounded-3xl bg-[#0D0D11] border border-[#C5A46D]/25 overflow-hidden p-6 sm:p-10 lg:p-12 shadow-[0_20px_60px_rgba(0,0,0,0.75)]">
        {/* Subtle Film-Strip Perforations (top & bottom decorative cinema motif) */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-2.5 bg-[repeating-linear-gradient(90deg,rgba(197,164,109,0.22)_0_10px,transparent_10px_22px)] opacity-50"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-2.5 bg-[repeating-linear-gradient(90deg,rgba(197,164,109,0.22)_0_10px,transparent_10px_22px)] opacity-50"
        />

        {/* Ambient Glow */}
        <div
          aria-hidden="true"
          className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[#C5A46D]/10 blur-3xl pointer-events-none"
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center relative z-10">
          {/* Left Editorial Composition */}
          <div className="lg:col-span-7 space-y-5 min-w-0">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/10 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-mono uppercase tracking-[0.22em]">
              <Clapperboard className="w-3.5 h-3.5" />
              <span>The CINNOIR Opening Credits</span>
            </div>

            <h2 className="font-cinzel text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#EDEAE3] leading-[1.12]">
              Every Great Film Begins Before the First Frame.
            </h2>

            <p className="text-sm sm:text-base text-[#A1A1AA] max-w-2xl leading-relaxed">
              Curate your private screening archive, decode your true narrative instincts, and track every obsession across cinema and television — grounded in verified TMDB craft, never algorithmic noise.
            </p>

            {/* Primary Entry Points */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/discover"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] text-xs font-bold uppercase tracking-wider transition-colors"
              >
                <Compass className="w-4 h-4" />
                <span>Explore Discover</span>
              </Link>
              <Link
                href="/find-my-type"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#17171B] hover:bg-[#222228] border border-white/15 text-[#EDEAE3] text-xs font-semibold transition-colors"
              >
                <Sparkles className="w-4 h-4 text-[#C5A46D]" />
                <span>Find My Type</span>
              </Link>
              <Link
                href="/profile?tab=library"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#09090B] hover:bg-[#17171B] border border-white/10 text-[#A1A1AA] hover:text-[#EDEAE3] text-xs font-medium transition-colors"
              >
                <Library className="w-4 h-4 text-[#C5A46D]" />
                <span>Your Library</span>
              </Link>
            </div>

            {/* Active Temporary Event Entry Point */}
            {showDoomsdayPromo && (
              <Link
                href="/road-to-doomsday"
                className="cinnoir-on-backdrop mt-2 inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#1A261E] via-[#131815] to-[#17171B] border border-emerald-500/35 hover:border-emerald-400/60 transition-all group"
              >
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono uppercase tracking-wider">
                  Event
                </span>
                <span className="text-xs font-medium text-[#EDEAE3] group-hover:text-emerald-300 transition-colors">
                  Road to Doomsday: Preparation Tracker &amp; 17 Dec Countdown
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-emerald-400 group-hover:translate-x-0.5 transition-transform" />
              </Link>
            )}
          </div>

          {/* Right Layered Real TMDB Poster Depth Showcase */}
          <div className="lg:col-span-5 flex flex-col items-center lg:items-end gap-4 min-w-0">
            {posters.length > 0 ? (
              <>
                <div className="relative w-full max-w-[340px] h-[250px] sm:h-[280px] flex items-center justify-center">
                  {posters.slice(0, 3).map((item, idx) => {
                    const offsetIdx = (activeIndex + idx) % posters.length;
                    const posterItem = posters[offsetIdx];
                    const isFront = idx === 0;
                    const posClasses =
                      idx === 0
                        ? "z-30 translate-x-0 scale-100 opacity-100 border-[#C5A46D]/60 shadow-[0_20px_50px_rgba(0,0,0,0.85)]"
                        : idx === 1
                        ? "z-20 -translate-x-10 sm:-translate-x-14 scale-90 opacity-70 -rotate-3 border-white/15"
                        : "z-10 translate-x-10 sm:translate-x-14 scale-90 opacity-70 rotate-3 border-white/15";

                    return (
                      <Link
                        key={`${posterItem.id}-${idx}`}
                        href={`/${posterItem.type}/${posterItem.slug}`}
                        className={`absolute w-[150px] sm:w-[172px] aspect-[2/3] rounded-2xl overflow-hidden border bg-[#17171B] transition-all duration-700 motion-reduce:transition-none ${posClasses}`}
                        tabIndex={isFront ? 0 : -1}
                      >
                        <Image
                          src={posterItem.posterUrl}
                          alt={posterItem.title}
                          fill
                          loading={isFront ? "eager" : "lazy"}
                          sizes="172px"
                          className="object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                        {isFront && (
                          <div className="absolute bottom-2.5 inset-x-2.5">
                            <span className="text-[9px] font-mono uppercase tracking-wider text-[#C5A46D] block">
                              {posterItem.type} • {posterItem.releaseYear}
                            </span>
                            <span className="text-xs font-semibold text-[#EDEAE3] line-clamp-1">
                              {posterItem.title}
                            </span>
                          </div>
                        )}
                      </Link>
                    );
                  })}
                </div>

                {featured && (
                  <div className="flex items-center gap-2 text-[11px] font-mono text-[#77777F]">
                    <Film className="w-3.5 h-3.5 text-[#C5A46D]" />
                    <span className="truncate max-w-[240px]">
                      Featured Credit: <strong className="text-[#EDEAE3]">{featured.title}</strong>
                    </span>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
