"use client";

import { useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Play,
  Check,
  Star,
  Bookmark,
  Compass,
  Sparkles,
  Tv,
  Film,
  ArrowRight,
  UserPlus,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";

export default function YourCinnoirSection() {
  const isHydrated = useHydrated();
  const {
    currentUser,
    trackedShows,
    userRatings,
    watchlist,
    mediaCatalog,
    getShowProgress,
    toggleEpisodeWatched,
    openAuth,
  } = useCinnoirStore();

  // In-progress TV shows with real episode progress
  const continueWatching = useMemo(() => {
    if (!isHydrated) return [];
    return Object.entries(trackedShows)
      .filter(([, rec]) => rec.status === "watching")
      .map(([id, rec]) => {
        const media = mediaCatalog[id];
        if (!media) return null;
        const progress = getShowProgress(id);
        return { media, rec, progress };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 3);
  }, [isHydrated, trackedShows, mediaCatalog, getShowProgress]);

  // Recently rated or watched titles from real history
  const recentPersonalTitles = useMemo(() => {
    if (!isHydrated) return [];
    const entries = Object.entries(userRatings)
      .sort((a, b) => (b[1].ratedAt || "").localeCompare(a[1].ratedAt || ""))
      .map(([id, rec]) => {
        const media = mediaCatalog[id];
        return media ? { media, rating: rec.rating } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));

    if (entries.length > 0) return entries.slice(0, 4);

    return Object.entries(watchlist)
      .map(([id]) => {
        const media = mediaCatalog[id];
        return media ? { media, rating: 0 } : null;
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 4);
  }, [isHydrated, userRatings, watchlist, mediaCatalog]);

  const hasPersonalActivity =
    isHydrated &&
    (continueWatching.length > 0 ||
      recentPersonalTitles.length > 0 ||
      Object.keys(userRatings).length > 0 ||
      Object.keys(watchlist).length > 0);

  return (
    <section className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
            <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#C5A46D]">
              {currentUser ? `@${currentUser.username || "member"}` : "PERSONAL VAULT"}
            </span>
          </div>
          <h2 className="font-cinzel text-xl sm:text-3xl font-bold text-[#EDEAE3] tracking-tight">
            YOUR CINNOIR
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <Link
            href="/noirtracker"
            className="text-[#C5A46D] hover:underline font-medium flex items-center gap-1"
          >
            <span>NOIRTRACKER</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          <span className="text-white/15">•</span>
          <Link
            href="/watchlist"
            className="text-[#77777F] hover:text-[#EDEAE3] transition-colors"
          >
            Watchlist ({isHydrated ? Object.keys(watchlist).length : 0})
          </Link>
        </div>
      </div>

      {hasPersonalActivity ? (
        <div className="space-y-6">
          {/* Continue Watching TV Series */}
          {continueWatching.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-mono uppercase tracking-wider text-[#77777F]">
                Continue Watching
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {continueWatching.map(({ media, progress }) => {
                  const nextEp = progress.nextEpisode;
                  return (
                    <div
                      key={media.id}
                      className="p-4 rounded-2xl bg-[#17171B] border border-white/8 flex flex-col justify-between gap-4 min-w-0"
                    >
                      <div className="flex gap-3.5 min-w-0">
                        <Link
                          href={`/tv/${media.slug}`}
                          className="relative w-14 h-20 rounded-lg overflow-hidden shrink-0 bg-[#09090B] border border-white/10"
                        >
                          {media.posterUrl ? (
                            <Image src={media.posterUrl} alt={media.title} fill className="object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Tv className="w-4 h-4 text-[#77777F]" />
                            </div>
                          )}
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/tv/${media.slug}`}
                            className="font-cinzel text-sm font-bold text-[#EDEAE3] hover:text-[#C5A46D] truncate block"
                          >
                            {media.title}
                          </Link>
                          <p className="text-[11px] font-mono text-[#C5A46D] mt-0.5">
                            {progress.watchedCount}/{progress.totalCount} Episodes ({progress.percentage}%)
                          </p>
                          {nextEp && (
                            <p className="text-xs text-[#77777F] truncate mt-1">
                              Next: S{nextEp.seasonNumber} E{nextEp.episodeNumber} — {nextEp.episodeTitle}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        <div className="w-full h-1.5 rounded-full bg-[#09090B] overflow-hidden">
                          <div
                            className="h-full bg-[#C5A46D] transition-all"
                            style={{ width: `${progress.percentage}%` }}
                          />
                        </div>
                        {nextEp && (
                          <button
                            type="button"
                            onClick={() =>
                              void toggleEpisodeWatched(
                                media.id,
                                `s${nextEp.seasonNumber}-e${nextEp.episodeNumber}`
                              )
                            }
                            className="w-full py-2 px-3 rounded-xl bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Mark S{nextEp.seasonNumber} E{nextEp.episodeNumber} Watched</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recent Personal Activity */}
          {recentPersonalTitles.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-mono uppercase tracking-wider text-[#77777F]">
                Your Recent Cinema Activity
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                {recentPersonalTitles.map(({ media, rating }) => (
                  <Link
                    key={media.id}
                    href={`/${media.type}/${media.slug}`}
                    className="p-3 rounded-2xl bg-[#17171B] border border-white/8 hover:border-[#C5A46D]/40 transition-all flex items-center gap-3 min-w-0 group"
                  >
                    <div className="relative w-11 h-16 rounded-lg overflow-hidden shrink-0 bg-[#09090B]">
                      {media.posterUrl ? (
                        <Image src={media.posterUrl} alt={media.title} fill className="object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Film className="w-4 h-4 text-[#77777F]" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] truncate block">
                        {media.title}
                      </span>
                      <span className="text-[10px] font-mono text-[#77777F] block mt-0.5">
                        {media.releaseYear}
                      </span>
                      {rating > 0 && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#C5A46D] mt-1">
                          <Star className="w-3 h-3 fill-[#C5A46D]" />
                          <span>{Number(rating).toFixed(1)}/5</span>
                        </span>
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Clean Onboarding Card for New / Guest Users */
        <div className="p-6 sm:p-8 rounded-3xl bg-[#17171B] border border-white/8 grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
          <div className="lg:col-span-2 space-y-3 min-w-0">
            <h3 className="font-cinzel text-lg sm:text-xl font-bold text-[#EDEAE3]">
              Build Your Personal Cinema Vault
            </h3>
            <p className="text-xs sm:text-sm text-[#77777F] leading-relaxed max-w-2xl">
              {currentUser
                ? "Your personal shelf is ready. Rate films you love, track TV episodes in NOIRTRACKER, or import your Letterboxd archive to unlock tailored recommendations."
                : "Sign in to save your watchlist across devices, track individual TV episodes, connect with friends, and train your personal AI taste profile."}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {!currentUser && (
                <button
                  type="button"
                  onClick={() => openAuth("signup")}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs uppercase tracking-wider cursor-pointer transition-all"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Create Free Account</span>
                </button>
              )}
              <Link
                href="/discover"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#222228] hover:bg-white/10 text-[#EDEAE3] border border-white/10 text-xs font-semibold uppercase tracking-wider transition-all"
              >
                <Compass className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Browse Discover</span>
              </Link>
              <Link
                href="/find-my-type"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs text-[#C5A46D] hover:underline"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Find My Type</span>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-3 rounded-xl bg-[#09090B]/70 border border-white/5">
              <Bookmark className="w-4 h-4 text-[#C5A46D] mx-auto mb-1" />
              <span className="text-[11px] font-semibold text-[#EDEAE3] block">4-Tier Vault</span>
            </div>
            <div className="p-3 rounded-xl bg-[#09090B]/70 border border-white/5">
              <Play className="w-4 h-4 text-[#C5A46D] mx-auto mb-1" />
              <span className="text-[11px] font-semibold text-[#EDEAE3] block">Episode Sync</span>
            </div>
            <div className="p-3 rounded-xl bg-[#09090B]/70 border border-white/5">
              <Sparkles className="w-4 h-4 text-[#C5A46D] mx-auto mb-1" />
              <span className="text-[11px] font-semibold text-[#EDEAE3] block">Taste AI</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
