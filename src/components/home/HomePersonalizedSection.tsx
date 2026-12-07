"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Sparkles, ArrowUpRight, Star, SlidersHorizontal } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";
import { MediaItem } from "@/types";

export default function HomePersonalizedSection() {
  const isHydrated = useHydrated();
  const { currentUser, userRatings, watchedMediaIds, thisOrThatVotes } = useCinnoirStore();
  const [personalizedItems, setPersonalizedItems] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const evidenceCount = isHydrated
    ? Object.keys(userRatings).length +
      Object.keys(watchedMediaIds).length +
      thisOrThatVotes.length
    : 0;
  const hasRealEvidence = Boolean(isHydrated && currentUser && evidenceCount > 0);

  useEffect(() => {
    if (!hasRealEvidence) {
      setPersonalizedItems([]);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    fetch("/api/media/find-my-type", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mediaType: "movie", limit: 6 }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && Array.isArray(data?.recommendations)) {
          setPersonalizedItems(data.recommendations.slice(0, 6));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [hasRealEvidence]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 border-t border-white/6">
      <div className="flex items-end justify-between gap-4 mb-5">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-widest text-[#C84B5B]">
            {hasRealEvidence ? "Personalised Discovery" : "Find My Type"}
          </span>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F2ECE4] mt-1">
            {hasRealEvidence
              ? "Calibrated to your watch history"
              : "Recommendations built from real taste, never guesswork"}
          </h2>
        </div>
        <Link
          href="/find-my-type"
          className="inline-flex items-center gap-1 text-xs font-medium text-[#D4B483] hover:text-[#F2ECE4] transition-colors shrink-0"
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
              className="group space-y-2"
            >
              <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#141418] border border-white/8 group-hover:border-[#C84B5B]/60 transition-all duration-300">
                <Image
                  src={item.posterUrl}
                  alt={item.title}
                  fill
                  loading="lazy"
                  sizes="(max-width: 640px) 46vw, (max-width: 1024px) 24vw, 16vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                {item.communityRating > 0 && (
                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-[#D4B483]">
                    <Star className="w-2.5 h-2.5 fill-[#D4B483]" />
                    {item.communityRating.toFixed(1)}
                  </span>
                )}
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#F2ECE4] group-hover:text-[#D4B483] transition-colors truncate">
                  {item.title}
                </h3>
                <p className="text-[11px] text-[#8E8E98]">
                  {item.releaseYear || "Film"}
                </p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl bg-[#121216] border border-white/8 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4B483]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Find My Type Engine</span>
              </div>
              <p className="text-xs sm:text-sm text-[#9A8F94] leading-relaxed">
                {isLoading
                  ? "Analysing your ratings and watch history..."
                  : "Sign in and rate a few films or import your Letterboxd diary to unlock personal recommendations with watched-title exclusion."}
              </p>
            </div>
            <div>
              <Link
                href="/find-my-type"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C84B5B] hover:bg-[#DF6A78] text-white text-xs font-semibold transition-colors"
              >
                <span>Launch Find My Type</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-[#121216] border border-white/8 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4B483]">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>This or That Calibration</span>
              </div>
              <p className="text-xs sm:text-sm text-[#9A8F94] leading-relaxed">
                Pick between curated movie-vs-movie and series-vs-series matchups to sharpen your Taste DNA signals immediately.
              </p>
            </div>
            <div>
              <Link
                href="/this-or-that"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/10 text-[#F2ECE4] text-xs font-semibold transition-colors"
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
