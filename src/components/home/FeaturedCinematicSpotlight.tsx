"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Play,
  Bookmark,
  Check,
  Star,
  Clock,
  ArrowRight,
  Sparkles,
  X,
  Film,
  Tv,
} from "lucide-react";
import { MediaItem } from "@/types";
import { MOCK_MEDIA } from "@/data/mockData";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";

interface FeaturedCinematicSpotlightProps {
  items?: MediaItem[];
}

export default function FeaturedCinematicSpotlight({ items }: FeaturedCinematicSpotlightProps) {
  const isHydrated = useHydrated();
  const { watchlist, setWatchlistStatus } = useCinnoirStore();
  const spotlightItems = items && items.length > 0 ? items.slice(0, 4) : [MOCK_MEDIA[6], MOCK_MEDIA[7], MOCK_MEDIA[1]];
  const [activeIndex, setActiveIndex] = useState(0);
  const [isTrailerOpen, setIsTrailerOpen] = useState(false);

  const activeMedia = spotlightItems[activeIndex] || spotlightItems[0];
  const isBookmarked = isHydrated ? !!watchlist[activeMedia.id] : false;

  const toggleWatchlist = () => {
    if (isBookmarked) {
      setWatchlistStatus(activeMedia.id, null);
    } else {
      setWatchlistStatus(activeMedia.id, "want_to_watch");
    }
  };

  return (
    <section className="relative w-full py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      {/* Section Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#C5A46D] animate-pulse" />
          <span className="text-xs uppercase font-mono tracking-[0.25em] text-[#C5A46D]">
            CURATOR'S SPOTLIGHT
          </span>
        </div>

        {/* Spotlights switcher tabs */}
        <div className="flex items-center gap-2">
          {spotlightItems.map((item, idx) => (
            <button
              key={item.id}
              onClick={() => setActiveIndex(idx)}
              className={`text-xs px-3 py-1.5 rounded-lg border transition-all cursor-pointer font-medium ${
                activeIndex === idx
                  ? "bg-[#C5A46D] text-[#09090B] border-[#C5A46D] shadow-[0_0_15px_rgba(197,164,109,0.3)]"
                  : "bg-[#17171B] border-white/10 text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              0{idx + 1}. {item.title}
            </button>
          ))}
        </div>
      </div>

      {/* Spotlight Cinematic Billboard Container */}
      <div className="relative rounded-3xl overflow-hidden bg-[#17171B] border border-white/10 shadow-[0_25px_60px_rgba(0,0,0,0.9)] min-h-[480px] lg:min-h-[540px] flex items-end">
        {/* Full-bleed Backdrop Image */}
        <div className="absolute inset-0 z-0">
          <Image
            src={activeMedia.backdropUrl}
            alt={activeMedia.title}
            fill
            priority
            className="object-cover object-center opacity-45 scale-105 transition-all duration-700 ease-out"
          />
          {/* Deep Cinematic Vignette & Scrims */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090B] via-[#09090B]/60 to-black/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#09090B] via-[#09090B]/80 to-transparent w-full lg:w-3/4" />
        </div>

        {/* Billboard Details */}
        <div className="relative z-10 p-6 sm:p-10 lg:p-14 max-w-2xl space-y-5">
          {/* Tagline / Subtitle */}
          {activeMedia.tagline && (
            <span className="font-cinzel text-xs sm:text-sm tracking-[0.25em] text-[#C5A46D] uppercase font-semibold block">
              "{activeMedia.tagline}"
            </span>
          )}

          {/* Master Title */}
          <h2 className="font-cinzel text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#EDEAE3] leading-[1.08]">
            {activeMedia.title}
          </h2>

          {/* Meta specs */}
          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-[#77777F]">
            <span className="text-[#EDEAE3] font-semibold">{activeMedia.releaseYear}</span>
            <span>•</span>
            <span className="flex items-center gap-1 text-[#C5A46D] font-semibold">
              <Star className="w-3.5 h-3.5 fill-[#C5A46D]" /> {activeMedia.communityRating.toFixed(1)}
            </span>
            <span>•</span>
            <span className="text-[#EDEAE3]">
              {activeMedia.type === "movie" ? `${activeMedia.runtime} min` : `${activeMedia.seasonsCount} Seasons`}
            </span>
            <span>•</span>
            <span className="text-[#77777F]">{activeMedia.genres.slice(0, 2).join(", ")}</span>
          </div>

          {/* Synopsis */}
          <p className="text-xs sm:text-sm text-[#EDEAE3]/80 leading-relaxed font-normal line-clamp-3">
            {activeMedia.synopsis}
          </p>

          {/* Action CTAs */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={`/${activeMedia.type}/${activeMedia.slug}`}
              className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#DFCA9F] to-[#C5A46D] text-[#09090B] font-semibold text-xs tracking-wider uppercase hover:shadow-[0_0_25px_rgba(197,164,109,0.4)] transition-all flex items-center gap-2"
            >
              <span>Explore Presentation</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            {activeMedia.trailerUrl && (
              <button
                onClick={() => setIsTrailerOpen(true)}
                className="px-5 py-3.5 rounded-xl border border-white/15 bg-[#17171B]/80 hover:bg-[#222228] text-[#EDEAE3] text-xs font-semibold uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer backdrop-blur-md"
              >
                <Play className="w-3.5 h-3.5 fill-current text-[#C5A46D]" />
                <span>Trailer</span>
              </button>
            )}

            <button
              onClick={toggleWatchlist}
              className={`p-3.5 rounded-xl border transition-all cursor-pointer ${
                isBookmarked
                  ? "bg-[#C5A46D] text-[#09090B] border-[#C5A46D] shadow-[0_0_20px_rgba(197,164,109,0.3)]"
                  : "bg-[#17171B]/80 border-white/15 text-[#EDEAE3] hover:border-[#C5A46D]"
              }`}
              title={isBookmarked ? "In your watchlist" : "Add to watchlist"}
              aria-label="Add to watchlist"
            >
              {isBookmarked ? <Check className="w-4 h-4 stroke-[3]" /> : <Bookmark className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Trailer Modal */}
      {isTrailerOpen && activeMedia.trailerUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-xl animate-fade-in">
          <div
            className="absolute inset-0"
            onClick={() => setIsTrailerOpen(false)}
          />
          <div className="relative w-full max-w-4xl aspect-video rounded-2xl overflow-hidden bg-black border border-white/20 shadow-2xl z-10">
            <button
              onClick={() => setIsTrailerOpen(false)}
              className="absolute top-4 right-4 z-20 p-2 rounded-full bg-black/70 text-white hover:text-[#C5A46D] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <iframe
              src={`${activeMedia.trailerUrl}?autoplay=1`}
              title={`${activeMedia.title} Trailer`}
              className="w-full h-full"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </section>
  );
}
