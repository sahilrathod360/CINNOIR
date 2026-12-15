"use client";

import { useMemo } from "react";
import useSWR from "swr";
import Link from "next/link";
import Image from "next/image";
import { Sparkles, ArrowUpRight, Star, SlidersHorizontal } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";
import { MediaItem } from "@/types";
import { WatchedExclusionEngine } from "@/services/watchedExclusion";

const EMPTY_RECOMMENDATIONS: MediaItem[] = [];

export default function HomePersonalizedSection() {
  const isHydrated = useHydrated();
  const { currentUser, userRatings, watchedMediaIds, thisOrThatVotes } = useCinnoirStore();
  const evidenceCount = isHydrated
    ? Object.keys(userRatings).length +
      Object.keys(watchedMediaIds).length +
      thisOrThatVotes.length
    : 0;
  const hasRealEvidence = Boolean(isHydrated && currentUser && evidenceCount > 0);
  const swrKey = hasRealEvidence && currentUser?.id ? `home-personalized:${currentUser.id}` : null;
  const { data: recommendations = EMPTY_RECOMMENDATIONS, isLoading } = useSWR<MediaItem[]>(
    swrKey,
    async () => {
      const res = await fetch("/api/media/find-my-type", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mediaType: "movie", accountId: currentUser?.id }),
      });
      if (!res.ok) throw new Error("Personalised recommendations are unavailable");
      const data = await res.json();
      if (Array.isArray(data?.results)) {
        return data.results.map((r: { media: MediaItem }) => r.media);
      }
      return Array.isArray(data?.recommendations) ? data.recommendations.slice(0, 6) : [];
    },
    { dedupingInterval: 300_000, revalidateOnFocus: false }
  );
  const personalizedItems = useMemo(() => {
    const watched = new WatchedExclusionEngine({
      watchedMediaIds: Object.keys(watchedMediaIds).filter((id) => watchedMediaIds[id]),
    });
    return watched.filterCandidates(recommendations).slice(0, 6);
  }, [recommendations, watchedMediaIds]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 border-t border-[#24272B]">
      <div className="flex items-end justify-between gap-4 mb-5">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-[#791B24]">
            {hasRealEvidence ? "Personalised Discovery" : "Find My Type"}
          </span>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#E4E5E7] mt-1">
            {hasRealEvidence
              ? "Calibrated to your watch history"
              : "Recommendations built from real taste, never guesswork"}
          </h2>
        </div>
        <Link
          href="/find-my-type"
          className="inline-flex items-center gap-1 text-xs font-medium text-[#E4E5E7] hover:text-[#E4E5E7] transition-colors shrink-0"
        >
          <span>Open Find My Type</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {hasRealEvidence && personalizedItems.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {personalizedItems.map((item) => (
            <Link
              key={item.id}
              href={item.type === "tv" ? `/tv/${item.slug}` : `/movie/${item.slug}`}
              prefetch={false}
              className="group space-y-2"
            >
              <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#111214] border border-[#24272B] group-hover:border-[#791B24]/60 transition-all duration-300">
                <Image
                  src={
                    item.posterUrl.includes("image.tmdb.org/t/p/w500/")
                      ? item.posterUrl.replace("/t/p/w500/", "/t/p/w342/")
                      : item.posterUrl.includes("image.tmdb.org/t/p/original/")
                        ? item.posterUrl.replace("/t/p/original/", "/t/p/w342/")
                        : item.posterUrl
                  }
                  alt={item.title}
                  fill
                  loading="lazy"
                  unoptimized={item.posterUrl.includes("image.tmdb.org")}
                  sizes="(max-width: 640px) 46vw, (max-width: 1024px) 24vw, 16vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                {item.communityRating > 0 && (
                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-[#E4E5E7]">
                    <Star className="w-2.5 h-2.5 fill-[#E4E5E7]" />
                    {item.communityRating.toFixed(1)}
                  </span>
                )}
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#E4E5E7] group-hover:text-[#E4E5E7] transition-colors truncate">
                  {item.title}
                </h3>
                <p className="text-[11px] text-[#92979E]">
                  {item.releaseYear || "Film"}
                </p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl bg-[#111214] border border-[#24272B] flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E4E5E7]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Find My Type Engine</span>
              </div>
              <p className="text-xs sm:text-sm text-[#92979E] leading-relaxed">
                {isLoading
                  ? "Analysing your ratings and watch history..."
                  : "Sign in and rate a few films or import your Letterboxd diary to unlock personal recommendations with watched-title exclusion."}
              </p>
            </div>
            <div>
              <Link
                href="/find-my-type"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#791B24] hover:bg-[#96232E] text-white text-xs font-semibold transition-colors"
              >
                <span>Launch Find My Type</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-[#111214] border border-[#24272B] flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E4E5E7]">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>This or That Calibration</span>
              </div>
              <p className="text-xs sm:text-sm text-[#92979E] leading-relaxed">
                Pick between curated movie-vs-movie and series-vs-series matchups to sharpen your Taste DNA signals immediately.
              </p>
            </div>
            <div>
              <Link
                href="/this-or-that"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/10 text-[#E4E5E7] text-xs font-semibold transition-colors"
              >
                <span>Play This or That</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
