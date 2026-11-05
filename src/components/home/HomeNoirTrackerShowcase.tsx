"use client";

import Link from "next/link";
import {
  Calendar,
  Clock,
  Tv,
  Film,
  ArrowRight,
  Sparkles,
  Check,
  Search,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import DynamicCountdown from "@/components/noirtracker/DynamicCountdown";
import { useHydrated } from "@/hooks/useHydrated";
import MediaImage from "@/components/media/MediaImage";

export default function HomeNoirTrackerShowcase() {
  const isHydrated = useHydrated();
  const {
    trackedShows,
    trackedMovies,
    mediaCatalog,
    getShowProgress,
    toggleEpisodeWatched,
  } = useCinnoirStore();

  const firstTrackedShowId = Object.keys(trackedShows)[0];
  const firstTrackedMovieId = Object.keys(trackedMovies)[0];

  const trackedShowMedia = firstTrackedShowId
    ? mediaCatalog[firstTrackedShowId]
    : null;
  const showProgress = firstTrackedShowId
    ? getShowProgress(firstTrackedShowId)
    : null;

  const trackedMovieMedia = firstTrackedMovieId
    ? mediaCatalog[firstTrackedMovieId]
    : null;
  const trackedMovieRecord = firstTrackedMovieId
    ? trackedMovies[firstTrackedMovieId]
    : null;

  const hasAnyTracked = Boolean(firstTrackedShowId || firstTrackedMovieId);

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

      {/* Two-Column Feature Showcase */}
      {isHydrated && hasAnyTracked ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Real Tracked TV Show */}
          <div className="lg:col-span-7 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#17171B] via-[#141418] to-[#09090B] border border-[#C5A46D]/30 shadow-[0_20px_50px_rgba(0,0,0,0.8)] space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#C5A46D]">
                EPISODIC MONITOR
              </span>
              {showProgress && (
                <span className="text-xs font-mono text-[#77777F]">
                  Progress: {showProgress.watchedCount}/{showProgress.totalCount} Eps
                </span>
              )}
            </div>

            {trackedShowMedia && showProgress ? (
              <>
                <div className="flex gap-4">
                  <div className="relative w-20 h-28 sm:w-24 sm:h-36 rounded-xl overflow-hidden shrink-0 bg-[#09090B] border border-white/10">
                    <MediaImage
                      src={trackedShowMedia.posterUrl}
                      alt={trackedShowMedia.title}
                      fill
                      className="object-cover"
                      mediaType="tv"
                    />
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-white/5 text-[#77777F]">
                      In Progress
                    </span>
                    <h3 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3] truncate">
                      {trackedShowMedia.title}
                    </h3>
                    {showProgress.nextEpisode ? (
                      <div className="text-xs font-semibold text-[#DFCA9F] truncate">
                        Next to Watch: S{showProgress.nextEpisode.seasonNumber} E{showProgress.nextEpisode.episodeNumber} — &quot;{showProgress.nextEpisode.episodeTitle}&quot;
                      </div>
                    ) : (
                      <div className="text-xs font-semibold text-[#C5A46D]">
                        All Episodes Completed!
                      </div>
                    )}
                    <p className="text-xs text-[#77777F] line-clamp-2 leading-relaxed">
                      {showProgress.nextEpisode?.synopsis || trackedShowMedia.synopsis}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#09090B]/80 border border-white/5 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#EDEAE3] font-medium">Series Completion</span>
                    <span className="font-mono text-[#C5A46D]">{showProgress.percentage}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#17171B] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#8E6E3A] via-[#C5A46D] to-[#DFCA9F] transition-all duration-500"
                      style={{ width: `${showProgress.percentage}%` }}
                    />
                  </div>

                  {showProgress.nextEpisode && firstTrackedShowId && (
                    <div className="pt-2 flex items-center justify-between">
                      <span className="text-[11px] text-[#77777F]">
                        {showProgress.nextEpisode.airDate
                          ? `Air Date: ${showProgress.nextEpisode.airDate.split("T")[0]}`
                          : "Scheduled"}
                      </span>
                      <button
                        onClick={() =>
                          toggleEpisodeWatched(
                            firstTrackedShowId,
                            showProgress.nextEpisode!.episodeId
                          )
                        }
                        className="px-4 py-2 rounded-xl bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] text-xs font-semibold uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>
                          Mark S{showProgress.nextEpisode.seasonNumber} E{showProgress.nextEpisode.episodeNumber} Watched
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="py-10 text-center space-y-3">
                <Tv className="w-10 h-10 mx-auto text-[#77777F]" />
                <p className="text-xs text-[#77777F]">No TV series currently in progress.</p>
                <Link
                  href="/discover"
                  className="inline-flex items-center gap-2 text-xs font-semibold text-[#C5A46D] hover:underline"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Discover Television</span>
                </Link>
              </div>
            )}
          </div>

          {/* Right Column: Real Tracked Movie Countdown */}
          <div className="lg:col-span-5 p-6 sm:p-8 rounded-3xl bg-[#17171B] border border-white/8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-white/5">
                <span className="text-[10px] uppercase font-mono tracking-wider text-[#C5A46D]">
                  RELEASE COUNTDOWN
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#C5A46D]/15 text-[#C5A46D]">
                  Verified
                </span>
              </div>

              {trackedMovieMedia && trackedMovieRecord?.releaseDate ? (
                <div>
                  <span className="text-xs uppercase font-mono text-[#77777F] block">
                    {trackedMovieRecord.releaseType || "Theatrical"} Release
                  </span>
                  <h3 className="font-cinzel text-2xl font-bold text-[#EDEAE3] mt-1">
                    {trackedMovieMedia.title}
                  </h3>
                  <p className="text-xs text-[#77777F] mt-1 line-clamp-2">
                    {trackedMovieMedia.synopsis}
                  </p>
                  <div className="pt-4">
                    <DynamicCountdown targetDate={trackedMovieRecord.releaseDate} />
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center space-y-3">
                  <Film className="w-10 h-10 mx-auto text-[#77777F]" />
                  <p className="text-xs text-[#77777F]">No movie release countdowns tracked yet.</p>
                  <Link
                    href="/discover"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#C5A46D] hover:underline"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>Track Upcoming Films</span>
                  </Link>
                </div>
              )}
            </div>

            <Link
              href="/noirtracker"
              className="w-full py-3.5 rounded-xl bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] text-xs font-semibold uppercase tracking-wider transition-all flex items-center justify-center gap-2"
            >
              <span>Manage Your Tracker</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ) : (
        /* Honest, Clean Empty Showcase when user hasn't tracked anything yet */
        <div className="p-8 sm:p-12 rounded-3xl bg-[#17171B]/60 border border-white/8 text-center space-y-4 max-w-2xl mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-[#09090B] border border-white/10 flex items-center justify-center mx-auto text-[#C5A46D] shadow-[0_0_20px_rgba(197,164,109,0.15)]">
            <Sparkles className="w-7 h-7" />
          </div>
          <h3 className="font-cinzel text-2xl font-bold text-[#EDEAE3]">
            YOUR NOIRTRACKER IS READY
          </h3>
          <p className="text-xs sm:text-sm text-[#77777F] leading-relaxed max-w-lg mx-auto">
            You have not added any series or movies to your tracker yet. Navigate to any movie or TV show and click &ldquo;+ Track in NOIRTRACKER&rdquo; to unlock live episode completion and premiere countdowns.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/discover"
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#DFCA9F] to-[#C5A46D] text-[#09090B] font-semibold text-xs tracking-wider uppercase hover:shadow-[0_0_25px_rgba(197,164,109,0.35)] transition-all flex items-center gap-2"
            >
              <Search className="w-4 h-4" />
              <span>Explore Discover Catalogue</span>
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
