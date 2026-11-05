"use client";

import Link from "next/link";
import Image from "next/image";
import {
  Calendar,
  Clock,
  Tv,
  Film,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  Check,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { MOCK_MEDIA } from "@/data/mockData";
import DynamicCountdown from "@/components/noirtracker/DynamicCountdown";
import { useHydrated } from "@/hooks/useHydrated";

const INITIAL_SEVERANCE_PROGRESS = {
  watchedCount: 13,
  totalCount: 15,
  percentage: 87,
  nextEpisode: {
    episodeId: "tv-1-s2e5",
    seasonNumber: 2,
    episodeNumber: 5,
    episodeTitle: "The Grim Barbarity of Optics and Design",
    synopsis: "The severed team faces unprecedented restrictions as internal communications are intercepted.",
    airDate: "2025-02-14",
  },
};

export default function HomeNoirTrackerShowcase() {
  const isHydrated = useHydrated();
  const { toggleEpisodeWatched, getShowProgress } = useCinnoirStore();
  const liveProgress = getShowProgress("tv-1");
  const severanceProgress = isHydrated ? liveProgress : INITIAL_SEVERANCE_PROGRESS;
  const severanceShow = MOCK_MEDIA.find((m) => m.id === "tv-1");

  return (
    <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      {/* Editorial Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-semibold tracking-widest uppercase mb-3">
            <Calendar className="w-3.5 h-3.5" />
            <span>SIGNATURE PRECISION ENGINE</span>
          </div>
          <h2 className="font-cinzel text-3xl sm:text-4xl font-bold text-[#EDEAE3]">
            NOIRTRACKER: THE ENTERTAINMENT MONITOR
          </h2>
          <p className="text-sm text-[#77777F] mt-1.5 max-w-xl">
            Never lose your place across multi-season arcs. Track individual episodes with a single click and anticipate worldwide theatrical premieres with live dynamic countdowns.
          </p>
        </div>

        <Link
          href="/noirtracker"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#DFCA9F] to-[#C5A46D] text-[#09090B] font-semibold text-xs tracking-wider uppercase hover:shadow-[0_0_25px_rgba(197,164,109,0.35)] transition-all shrink-0"
        >
          <span>Open Full Dashboard</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Interactive Two-Column Feature Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Live TV Episode Progress Card */}
        <div className="lg:col-span-7 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#17171B] via-[#141418] to-[#09090B] border border-[#C5A46D]/30 shadow-[0_20px_50px_rgba(0,0,0,0.8)] space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-white/5">
            <span className="text-[10px] uppercase font-mono tracking-wider text-[#C5A46D]">
              EPISODIC MONITOR PREVIEW
            </span>
            <span className="text-xs font-mono text-[#77777F]">
              Live Progress: {severanceProgress.watchedCount}/{severanceProgress.totalCount} Eps
            </span>
          </div>

          <div className="flex gap-4">
            <div className="relative w-20 h-28 sm:w-24 sm:h-36 rounded-xl overflow-hidden shrink-0 bg-[#09090B] border border-white/10">
              <Image
                src={severanceShow?.posterUrl || ""}
                alt="Severance"
                fill
                className="object-cover"
              />
            </div>

            <div className="flex-1 min-w-0 space-y-1.5">
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white/5 text-[#77777F]">
                Apple TV+ • In Progress
              </span>
              <h3 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3]">
                Severance: Season 2
              </h3>
              {severanceProgress.nextEpisode ? (
                <div className="text-xs font-semibold text-[#DFCA9F]">
                  Next to Watch: Season {severanceProgress.nextEpisode.seasonNumber} Episode{" "}
                  {severanceProgress.nextEpisode.episodeNumber} — "{severanceProgress.nextEpisode.episodeTitle}"
                </div>
              ) : (
                <div className="text-xs font-semibold text-[#C5A46D]">
                  Season Fully Completed!
                </div>
              )}
              <p className="text-xs text-[#77777F] line-clamp-2 leading-relaxed">
                {severanceProgress.nextEpisode?.synopsis ||
                  "Mark and the severed team confront Lumon's deepest neurological mysteries."}
              </p>
            </div>
          </div>

          {/* Progress Bar & Interactive Next Episode Tick */}
          <div className="p-4 rounded-2xl bg-[#09090B]/80 border border-white/5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#EDEAE3] font-medium">Series Completion</span>
              <span className="font-mono text-[#C5A46D]">{severanceProgress.percentage}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#17171B] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#8E6E3A] via-[#C5A46D] to-[#DFCA9F] transition-all duration-500"
                style={{ width: `${severanceProgress.percentage}%` }}
              />
            </div>

            {severanceProgress.nextEpisode && (
              <div className="pt-2 flex items-center justify-between">
                <span className="text-[11px] text-[#77777F]">
                  Air Date: {severanceProgress.nextEpisode.airDate.split("T")[0]}
                </span>
                <button
                  onClick={() =>
                    toggleEpisodeWatched("tv-1", severanceProgress.nextEpisode!.episodeId)
                  }
                  className="px-4 py-2 rounded-xl bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] text-xs font-semibold uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Mark S{severanceProgress.nextEpisode.seasonNumber} E{severanceProgress.nextEpisode.episodeNumber} Watched</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Movie Release Countdown Card */}
        <div className="lg:col-span-5 p-6 sm:p-8 rounded-3xl bg-[#17171B] border border-white/8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#C5A46D]">
                THEATRICAL COUNTDOWN
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#C5A46D]/15 text-[#C5A46D]">
                Verified Date
              </span>
            </div>

            <div>
              <span className="text-xs uppercase font-mono text-[#77777F] block">
                Theatrical Premiere
              </span>
              <h3 className="font-cinzel text-2xl font-bold text-[#EDEAE3] mt-1">
                The Batman: Part II
              </h3>
              <p className="text-xs text-[#77777F] mt-1">
                Directed by Matt Reeves • Starring Robert Pattinson
              </p>
            </div>

            <p className="text-xs text-[#EDEAE3]/80 leading-relaxed font-normal">
              Bruce Wayne ventures deeper into Gotham's criminal underworld as an even colder threat emerges to test his moral resolve.
            </p>

            <div className="pt-2">
              <DynamicCountdown targetDate="2026-10-02T00:00:00Z" />
            </div>
          </div>

          <Link
            href="/noirtracker"
            className="w-full py-3.5 rounded-xl bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] text-xs font-semibold uppercase tracking-wider transition-all flex items-center justify-center gap-2"
          >
            <span>Explore All 4 Countdowns</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
