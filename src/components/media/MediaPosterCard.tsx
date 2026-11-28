"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import MediaImage from "@/components/media/MediaImage";
import { Star, Bookmark, Check, Film, Tv } from "lucide-react";
import { MediaItem } from "@/types";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";

interface MediaPosterCardProps {
  media: MediaItem;
  priority?: boolean;
}

export default function MediaPosterCard({ media, priority = false }: MediaPosterCardProps) {
  const router = useRouter();
  const isHydrated = useHydrated();
  const { watchlist, setWatchlistStatus, userRatings } = useCinnoirStore();
  const [isHovered, setIsHovered] = useState(false);

  const watchlistItem = isHydrated ? watchlist[media.id] : undefined;
  const isBookmarked = !!watchlistItem;
  const userRating = isHydrated ? userRatings[media.id]?.rating : undefined;

  const resolvedSlug = media.slug || (media.tmdbId ? String(media.tmdbId) : media.id);
  const targetUrl = `/${media.type || "movie"}/${resolvedSlug}`;

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
    try {
      router.prefetch(targetUrl);
    } catch {}
  }, [router, targetUrl]);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
  }, []);

  const toggleBookmark = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isBookmarked) {
      setWatchlistStatus(media.id, null);
    } else {
      setWatchlistStatus(media.id, "want_to_watch");
    }
  };

  return (
    <div
      className="group relative flex flex-col rounded-2xl overflow-hidden bg-[#17171B] border border-white/10 hover:border-[#C5A46D]/60 transition-all duration-300 hover:shadow-[0_20px_45px_rgba(0,0,0,0.85),0_0_20px_rgba(197,164,109,0.12)] w-full ring-1 ring-white/[0.03]"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        transform: isHovered ? "translateY(-5px)" : "none",
        transition: "transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.25s ease, box-shadow 0.25s ease",
      }}
    >
      {/* Poster Image Container (Guaranteed 2:3 aspect ratio) */}
      <Link href={targetUrl} prefetch={false} className="relative aspect-[2/3] w-full block overflow-hidden bg-[#09090B]">
        <MediaImage
          src={media.posterUrl}
          alt={media.title}
          title={media.title}
          type={media.type}
          aspectRatio="poster"
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 220px"
          priority={priority}
          className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
        />

        {/* Gradient dark scrim for contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#17171B] via-transparent to-black/30 opacity-70 group-hover:opacity-90 transition-opacity" />

        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between pointer-events-none z-10">
          {/* Format / Status pill */}
          <span className="text-[9.5px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-[#09090B]/80 text-[#EDEAE3] backdrop-blur-md border border-white/10 flex items-center gap-1">
            {media.type === "movie" ? (
              <>
                <Film className="w-2.5 h-2.5 text-[#C5A46D]" /> Film
              </>
            ) : (
              <>
                <Tv className="w-2.5 h-2.5 text-[#DFCA9F]" /> TV
              </>
            )}
          </span>

          {/* Quick Bookmark Button */}
          <button
            onClick={toggleBookmark}
            className={`pointer-events-auto p-1.5 rounded-full backdrop-blur-md transition-all duration-200 cursor-pointer ${
              isBookmarked
                ? "bg-[#C5A46D] text-[#09090B] shadow-[0_0_15px_rgba(197,164,109,0.5)]"
                : "bg-[#09090B]/70 text-[#EDEAE3] hover:bg-[#C5A46D] hover:text-[#09090B] border border-white/10"
            }`}
            title={isBookmarked ? "In your watchlist" : "Add to watchlist"}
            aria-label="Add to watchlist"
          >
            {isBookmarked ? (
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            ) : (
              <Bookmark className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {/* User Rating badge if rated */}
        {userRating && (
          <div className="absolute bottom-2.5 left-2.5 z-10 flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#722D35]/90 border border-[#9C323D] text-[10px] font-semibold text-[#EDEAE3] backdrop-blur-md shadow-md">
            <span>You: {userRating} ★</span>
          </div>
        )}

        {/* Community Rating */}
        <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#09090B]/85 border border-white/10 text-[10px] font-semibold text-[#C5A46D] backdrop-blur-md shadow-md">
          <Star className="w-3 h-3 fill-[#C5A46D] text-[#C5A46D]" />
          <span>{media.communityRating.toFixed(1)}</span>
        </div>
      </Link>

      {/* Meta info below poster */}
      <div className="p-3.5 flex flex-col justify-between flex-1 bg-[#17171B]">
        <div>
          <Link href={targetUrl} className="block group-hover:text-[#C5A46D] transition-colors">
            <h3 className="font-cinzel text-sm font-semibold text-[#EDEAE3] line-clamp-1 leading-snug">
              {media.title}
            </h3>
          </Link>
          <div className="flex items-center gap-1.5 text-[11px] text-[#77777F] mt-1">
            <span>{media.releaseYear}</span>
            <span>•</span>
            <span className="truncate max-w-[90px]">{media.genres[0]}</span>
            {media.runtime && (
              <>
                <span>•</span>
                <span>{media.runtime}m</span>
              </>
            )}
            {media.seasonsCount && (
              <>
                <span>•</span>
                <span>{media.seasonsCount}S</span>
              </>
            )}
          </div>
        </div>

        {/* Director / Creator */}
        {media.director && (
          <div className="text-[10px] text-[#77777F] mt-2 pt-2 border-t border-white/5 truncate">
            Dir. {media.director}
          </div>
        )}
      </div>
    </div>
  );
}
