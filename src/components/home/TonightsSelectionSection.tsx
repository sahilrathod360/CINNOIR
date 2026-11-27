"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Sparkles, Bookmark, Check, Star, ArrowRight, Compass, Upload } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import type { MediaItem } from "@/types";

interface TonightItem extends MediaItem {
  selectionReason: string;
}

export default function TonightsSelectionSection() {
  const { currentUser, watchlist, setWatchlistStatus, cacheMultipleMedia, cacheMedia } =
    useCinnoirStore();

  const [items, setItems] = useState<TonightItem[]>([]);
  const [hasHistory, setHasHistory] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!currentUser) {
      setIsLoading(false);
      setHasHistory(false);
      setItems([]);
      return;
    }

    setIsLoading(true);
    fetch("/api/media/tonights-selection")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setHasHistory(Boolean(data.hasHistory));
        const list: TonightItem[] = Array.isArray(data.items) ? data.items : [];
        setItems(list);
        if (list.length > 0) cacheMultipleMedia(list);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [currentUser, cacheMultipleMedia]);

  const handleWatchlistToggle = (item: TonightItem) => {
    const inList = Boolean(watchlist[item.id]);
    if (inList) {
      setWatchlistStatus(item.id, null);
    } else {
      cacheMedia(item);
      setWatchlistStatus(item.id, "want_to_watch");
    }
  };

  if (isLoading) {
    return (
      <section className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-56 rounded-2xl bg-[#17171B] border border-white/5 animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  // New user or guest onboarding — compact, zero fake titles
  if (!currentUser || !hasHistory || items.length === 0) {
    return (
      <section className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-2">
        <div className="rounded-2xl bg-[#17171B]/90 border border-[#C5A46D]/25 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[#C5A46D]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Tonight&apos;s Selection</span>
            </div>
            <h2 className="font-cinzel text-lg sm:text-xl font-bold text-[#EDEAE3]">
              Personalize Your Evening Screening
            </h2>
            <p className="text-xs sm:text-sm text-[#A1A1AA]">
              Rate a few films, explore Find My Type, or import your Letterboxd history so CINNOIR can curate 4 unwatched recommendations tailored to your taste.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              href="/find-my-type"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] text-xs font-semibold transition-colors"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Find My Type</span>
            </Link>
            <Link
              href="/discover"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#222228] hover:bg-[#2A2A32] border border-white/10 text-[#EDEAE3] text-xs font-medium transition-colors"
            >
              <span>Rate Films</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            {currentUser && (
              <Link
                href="/profile?tab=import"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#09090B] hover:bg-[#222228] border border-white/10 text-[#C5A46D] text-xs font-medium transition-colors"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Letterboxd</span>
              </Link>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-2 space-y-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[#C5A46D]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Curated For You • Unwatched</span>
          </div>
          <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3] mt-1">
            TONIGHT&apos;S SELECTION
          </h2>
        </div>

        <Link
          href="/ai-chat"
          className="text-xs text-[#C5A46D] hover:underline flex items-center gap-1 shrink-0"
        >
          <span>Refine with AI</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {items.map((item) => {
          const inWatchlist = Boolean(watchlist[item.id]);
          const imageSrc = item.backdropUrl || item.posterUrl;
          return (
            <div
              key={item.id}
              className="group rounded-2xl bg-[#17171B] border border-white/10 hover:border-[#C5A46D]/40 overflow-hidden flex flex-col justify-between transition-all duration-200"
            >
              <Link href={`/${item.type}/${item.slug}`} className="block">
                <div className="relative aspect-[16/10] w-full bg-[#09090B] overflow-hidden">
                  {imageSrc && (
                    <Image
                      src={imageSrc}
                      alt={item.title}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#17171B] via-[#17171B]/20 to-transparent" />
                  <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 text-[10px] font-mono">
                    <span className="px-2 py-0.5 rounded bg-[#09090B]/80 backdrop-blur text-[#EDEAE3] uppercase border border-white/10">
                      {item.type}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#09090B]/80 backdrop-blur text-[#C5A46D] flex items-center gap-1 border border-white/10">
                      <Star className="w-2.5 h-2.5 fill-[#C5A46D]" />
                      {item.communityRating.toFixed(1)}
                    </span>
                  </div>
                </div>

                <div className="px-4 pt-3 pb-2 space-y-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors truncate">
                      {item.title}
                    </h3>
                    <span className="text-[11px] font-mono text-[#77777F] shrink-0">
                      {item.releaseYear || ""}
                    </span>
                  </div>
                  <p className="text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">
                    {item.selectionReason}
                  </p>
                </div>
              </Link>

              <div className="px-4 pb-3.5 pt-2 flex items-center justify-between gap-2 border-t border-white/5 mt-1">
                <button
                  type="button"
                  onClick={() => handleWatchlistToggle(item)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                    inWatchlist
                      ? "bg-[#C5A46D]/15 text-[#C5A46D] border border-[#C5A46D]/30"
                      : "bg-[#222228] hover:bg-[#2A2A32] text-[#EDEAE3] border border-white/10"
                  }`}
                >
                  {inWatchlist ? (
                    <>
                      <Check className="w-3 h-3" />
                      <span>In Watchlist</span>
                    </>
                  ) : (
                    <>
                      <Bookmark className="w-3 h-3" />
                      <span>Watchlist</span>
                    </>
                  )}
                </button>

                <Link
                  href={`/${item.type}/${item.slug}`}
                  className="text-[11px] text-[#77777F] hover:text-[#C5A46D] flex items-center gap-1"
                >
                  <span>Details</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
