"use client";

import { useState, useEffect, useRef, useSyncExternalStore } from "react";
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

interface CinemaHeroStageProps {
  items: MediaItem[];
}

export default function CinemaHeroStage({ items }: CinemaHeroStageProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0, glowX: 50, glowY: 40 });
  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false,
  );
  const stageRef = useRef<HTMLDivElement>(null);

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
      className="relative overflow-hidden border-b border-[#24272B] bg-[#08090A]"
    >
      {/* Interactive Atmospheric Lighting (Controlled Blood Red & Gunmetal) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          background: `radial-gradient(620px circle at ${tilt.glowX}% ${tilt.glowY}%, rgba(121, 27, 36, 0.22), rgba(36, 39, 43, 0.12) 40%, transparent 72%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(228,229,231,0.03),transparent_55%)]"
      />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left: Brand & Value Proposition */}
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-[#111214] border border-[#24272B] text-[11px] font-medium tracking-wider uppercase text-[#92979E]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#791B24]" />
              <span>CINNOIR · Personal Cinema Intelligence</span>
            </div>

            <h1 className="font-sans text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#E4E5E7] leading-[1.08]">
              Discover, track, and connect through cinema.
            </h1>

            <p className="text-sm sm:text-base text-[#92979E] leading-relaxed max-w-xl">
              Build your private film and television vault, rate individual seasons, track live releases in NOIRTRACKER, and uncover recommendations calibrated to your actual taste.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/find-my-type"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#791B24] hover:bg-[#96232E] text-[#E4E5E7] text-sm font-semibold transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                <span>Find My Type</span>
              </Link>
              <Link
                href="/discover"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#111214] hover:bg-[#1A1D21] border border-[#24272B] text-[#E4E5E7] text-sm font-medium transition-colors"
              >
                <Compass className="w-4 h-4 text-[#92979E]" />
                <span>Explore Catalogue</span>
              </Link>
            </div>

            {/* Compact Feature Strip */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#24272B] max-w-lg">
              <div>
                <div className="text-xs font-semibold text-[#E4E5E7]">Season Ratings</div>
                <div className="text-[11px] text-[#92979E] mt-0.5">Rate each season independently</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#E4E5E7]">NOIRTRACKER</div>
                <div className="text-[11px] text-[#92979E] mt-0.5">Episodes &amp; release countdowns</div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#E4E5E7]">Taste DNA</div>
                <div className="text-[11px] text-[#92979E] mt-0.5">Real-history personalisation</div>
              </div>
            </div>
          </div>

          {/* Right: 3D Interactive Spotlight Stage */}
          <div className="lg:col-span-6">
            <div
              className="relative rounded-2xl overflow-hidden bg-[#111214] border border-[#24272B] shadow-[0_24px_64px_rgba(0,0,0,0.85)] transition-transform duration-300 ease-out"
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
                  <span className="px-2.5 py-1 rounded-md bg-[#08090A]/80 backdrop-blur-md border border-[#24272B] text-[11px] font-medium uppercase tracking-wider text-[#E4E5E7]">
                    {active.type === "tv" ? "Featured Series" : "Featured Film"}
                  </span>
                  {active.communityRating > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#08090A]/80 backdrop-blur-md border border-[#24272B] text-xs font-mono font-semibold text-[#E4E5E7]">
                      <Star className="w-3 h-3 fill-[#E4E5E7]" />
                      {active.communityRating.toFixed(1)}
                    </span>
                  )}
                </div>

                {/* Bottom Composition with Inset 2:3 Poster */}
                <div className="absolute bottom-4 left-4 right-4 flex items-end gap-4 z-10">
                  <Link
                    href={detailHref}
                    className="hidden sm:block relative w-20 aspect-[2/3] rounded-lg overflow-hidden border border-[#24272B] shrink-0 shadow-xl"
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
                    <div className="flex items-center gap-2 text-[11px] font-mono text-[#92979E]">
                      <span className="text-[#E4E5E7]">{active.releaseYear || "TBA"}</span>
                      {active.genres?.slice(0, 2).map((g) => (
                        <span key={g}>
                          · {g}
                        </span>
                      ))}
                    </div>
                    <Link href={detailHref} className="block group">
                      <h2 className="text-lg sm:text-xl font-bold text-[#E4E5E7] group-hover:text-white transition-colors truncate">
                        {active.title}
                      </h2>
                    </Link>
                    {active.synopsis && (
                      <p className="text-xs text-[#92979E] line-clamp-2 leading-relaxed">
                        {active.synopsis}
                      </p>
                    )}
                  </div>

                  <Link
                    href={detailHref}
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#111214]/90 hover:bg-[#791B24] border border-[#24272B] text-xs font-semibold text-[#E4E5E7] transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span className="hidden sm:inline">Open</span>
                    <ArrowUpRight className="w-3.5 h-3.5 sm:hidden" />
                  </Link>
                </div>
              </div>

              {/* Slide Selector Bar */}
              {items.length > 1 && (
                <div className="px-4 py-2.5 bg-[#08090A] border-t border-[#24272B] flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {items.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                          idx === activeIndex
                            ? "bg-[#791B24] text-[#E4E5E7] border border-[#791B24]"
                            : "text-[#92979E] hover:text-[#E4E5E7]"
                        }`}
                      >
                        {item.title}
                      </button>
                    ))}
                  </div>
                  <span className="text-[10px] font-mono text-[#92979E] shrink-0">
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
