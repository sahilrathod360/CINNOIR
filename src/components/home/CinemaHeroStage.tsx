"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Compass, Sparkles, Star, Play } from "lucide-react";
import { MediaItem } from "@/types";

interface CinemaHeroStageProps {
  items: MediaItem[];
}

export default function CinemaHeroStage({ items }: CinemaHeroStageProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0, glowX: 50, glowY: 40 });
  const [reducedMotion, setReducedMotion] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (items.length <= 1 || reducedMotion) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [items.length, reducedMotion]);

  const active = items[activeIndex] || items[0];

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      x: (0.5 - py) * 7,
      y: (px - 0.5) * 9,
      glowX: Math.round(px * 100),
      glowY: Math.round(py * 100),
    });
  };

  const handlePointerLeave = () => {
    setTilt({ x: 0, y: 0, glowX: 50, glowY: 40 });
  };

  if (!active) return null;

  const detailHref = active.type === "tv" ? `/tv/${active.slug}` : `/movie/${active.slug}`;

  return (
    <section
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative overflow-hidden border-b border-white/8 bg-[#09090B]"
    >
      {/* Interactive Atmospheric Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          background: `radial-gradient(620px circle at ${tilt.glowX}% ${tilt.glowY}%, rgba(200, 75, 91, 0.14), rgba(212, 180, 131, 0.05) 38%, transparent 72%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(255,255,255,0.03),transparent_55%)]"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left: Brand & Value Proposition */}
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#131317] border border-white/10 text-[11px] font-medium tracking-wider uppercase text-[#D4B483]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C84B5B]" />
              <span>CINNOIR · Personal Cinema Intelligence</span>
            </div>

            <h1 className="font-sans text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#F2ECE4] leading-[1.08]">
              Discover, track, and connect through cinema.
            </h1>

            <p className="text-sm sm:text-base text-[#9A8F94] leading-relaxed max-w-xl">
              Build your private film and television vault, rate individual seasons, track live releases in NOIRTRACKER, and uncover recommendations calibrated to your actual taste.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/find-my-type"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C84B5B] hover:bg-[#DF6A78] text-white text-sm font-semibold transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>Find My Type</span>
              </Link>
              <Link
                href="/discover"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#16161B] hover:bg-[#1E1E25] border border-white/12 text-[#F2ECE4] text-sm font-medium transition-colors"
              >
                <Compass className="w-4 h-4 text-[#D4B483]" />
                <span>Explore Catalogue</span>
              </Link>
            </div>

            {/* Compact Feature Strip */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/8 max-w-lg">
              <div>
                <div className="text-xs font-semibold text-[#F2ECE4]">Season Ratings</div>
                <div className="text-[11px] text-[#8E8E98] mt-0.5">Rate each season independently</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#F2ECE4]">NOIRTRACKER</div>
                <div className="text-[11px] text-[#8E8E98] mt-0.5">Episodes &amp; release countdowns</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#F2ECE4]">Taste DNA</div>
                <div className="text-[11px] text-[#8E8E98] mt-0.5">Real-history personalisation</div>
              </div>
            </div>
          </div>

          {/* Right: 3D Interactive Spotlight Stage */}
          <div className="lg:col-span-6">
            <div
              className="relative rounded-2xl overflow-hidden bg-[#121216] border border-white/12 shadow-[0_24px_64px_rgba(0,0,0,0.75)] transition-transform duration-300 ease-out"
              style={
                reducedMotion
                  ? undefined
                  : {
                      transform: `perspective(1200px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
                    }
              }
            >
              {/* Subtle metallic top sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent z-20"
              />

              {/* 16:9 Backdrop */}
              <div className="relative aspect-[16/10] w-full bg-[#0D0D11]">
                <Image
                  src={active.backdropUrl || active.posterUrl}
                  alt={active.title}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover transition-opacity duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B090A] via-[#0B090A]/45 to-transparent" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0B090A]/80 via-transparent to-transparent" />

                {/* Top Meta Badge */}
                <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 z-10">
                  <span className="px-2.5 py-1 rounded-md bg-black/70 backdrop-blur-md border border-white/10 text-[11px] font-medium uppercase tracking-wider text-[#F2ECE4]">
                    {active.type === "tv" ? "Featured Series" : "Featured Film"}
                  </span>
                  {active.communityRating > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-black/70 backdrop-blur-md border border-white/10 text-xs font-mono font-semibold text-[#D4B483]">
                      <Star className="w-3 h-3 fill-[#D4B483]" />
                      {active.communityRating.toFixed(1)}
                    </span>
                  )}
                </div>

                {/* Bottom Composition with Inset 2:3 Poster */}
                <div className="absolute bottom-4 left-4 right-4 flex items-end gap-4 z-10">
                  <Link
                    href={detailHref}
                    className="hidden sm:block relative w-20 aspect-[2/3] rounded-lg overflow-hidden border border-white/20 shrink-0 shadow-xl"
                  >
                    <Image
                      src={active.posterUrl}
                      alt={active.title}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </Link>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 text-[11px] font-mono text-[#D4B483]">
                      <span>{active.releaseYear || "TBA"}</span>
                      {active.genres?.slice(0, 2).map((g) => (
                        <span key={g} className="text-[#9A8F94]">
                          · {g}
                        </span>
                      ))}
                    </div>
                    <Link href={detailHref} className="block group">
                      <h2 className="text-lg sm:text-xl font-bold text-[#F2ECE4] group-hover:text-[#D4B483] transition-colors truncate">
                        {active.title}
                      </h2>
                    </Link>
                    {active.synopsis && (
                      <p className="text-xs text-[#C8C3BE] line-clamp-2 leading-relaxed">
                        {active.synopsis}
                      </p>
                    )}
                  </div>

                  <Link
                    href={detailHref}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-white/10 hover:bg-[#C84B5B] border border-white/15 text-xs font-semibold text-[#F2ECE4] transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span className="hidden sm:inline">Open</span>
                    <ArrowUpRight className="w-3.5 h-3.5 sm:hidden" />
                  </Link>
                </div>
              </div>

              {/* Slide Selector Bar */}
              {items.length > 1 && (
                <div className="px-4 py-2.5 bg-[#111115] border-t border-white/8 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {items.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          idx === activeIndex
                            ? "bg-[#C84B5B]/20 text-[#F2ECE4] border border-[#C84B5B]/50"
                            : "text-[#8E8E98] hover:text-[#F2ECE4]"
                        }`}
                      >
                        {item.title}
                      </button>
                    ))}
                  </div>
                  <span className="text-[10px] font-mono text-[#77777F] shrink-0">
                    0{activeIndex + 1}/0{items.length}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
