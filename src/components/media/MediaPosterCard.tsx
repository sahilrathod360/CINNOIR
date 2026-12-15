"use client";

import Link from "next/link";
import MediaImage from "@/components/media/MediaImage";
import { Star, Bookmark, Check } from "lucide-react";
import { MediaItem } from "@/types";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";

interface MediaPosterCardProps {
  media: MediaItem;
  priority?: boolean;
}

export default function MediaPosterCard({ media, priority = false }: MediaPosterCardProps) {
  const isHydrated = useHydrated();
  const { watchlist, setWatchlistStatus, userRatings } = useCinnoirStore();

  const watchlistItem = isHydrated ? watchlist[media.id] : undefined;
  const isBookmarked = !!watchlistItem;
  const userRating = isHydrated ? userRatings[media.id]?.rating : undefined;

  const resolvedSlug = media.slug || (media.tmdbId ? String(media.tmdbId) : media.id);
  const targetUrl = `/${media.type || "movie"}/${resolvedSlug}`;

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
    <article className="group relative flex flex-col w-full transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5">
      {/* Poster Container (Strict 2:3 theatrical aspect ratio, crisp inner rim) */}
      <Link
        href={targetUrl}
        prefetch={false}
        className="relative aspect-[2/3] w-full block rounded-xl overflow-hidden bg-[#0E1013] ring-1 ring-white/[0.08] group-hover:ring-white/25 shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-all duration-300"
      >
        <MediaImage
          src={media.posterUrl}
          alt={media.title}
          title={media.title}
          type={media.type}
          aspectRatio="poster"
          fill
          sizes="(max-width: 640px) 44vw, (max-width: 1024px) 24vw, 200px"
          priority={priority}
          className="object-cover object-center transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
        />

        {/* Subtle bottom vignette only for legibility */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />

        {/* Quick Watchlist Action (revealed on hover/focus, always visible when bookmarked) */}
        <button
          type="button"
          onClick={toggleBookmark}
          className={`absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-all duration-150 cursor-pointer ${
            isBookmarked
              ? "bg-[var(--accent)] text-white shadow-md opacity-100"
              : "bg-black/65 text-[#F2EFE9] ring-1 ring-white/15 opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 hover:bg-[var(--accent)]"
          }`}
          title={isBookmarked ? "In your watchlist" : "Add to watchlist"}
          aria-label={isBookmarked ? "Remove from watchlist" : "Add to watchlist"}
        >
          {isBookmarked ? (
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
          ) : (
            <Bookmark className="w-3.5 h-3.5" />
          )}
        </button>

        {/* Bottom Metadata Row */}
        <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 z-10 flex items-center justify-between gap-1.5">
          {userRating ? (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-black/75 backdrop-blur-sm ring-1 ring-[#C8A96E]/40 text-[10px] font-semibold text-[#C8A96E] tabular-nums">
              ★ {userRating}
            </span>
          ) : (
            <span className="text-[10px] font-medium uppercase tracking-wider text-white/70">
              {media.type === "tv" ? "Series" : "Film"}
            </span>
          )}

          {media.communityRating > 0 && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-black/75 backdrop-blur-sm text-[10px] font-medium text-[#F2EFE9] tabular-nums">
              <Star className="w-2.5 h-2.5 fill-[#C8A96E] text-[#C8A96E]" />
              {media.communityRating.toFixed(1)}
            </span>
          )}
        </div>
      </Link>

      {/* Borderless Editorial Caption */}
      <div className="pt-2.5 px-0.5">
        <Link href={targetUrl} prefetch={false} className="block">
          <h3 className="text-[13px] font-semibold text-[#F2EFE9] group-hover:text-white transition-colors line-clamp-1 leading-snug">
            {media.title}
          </h3>
        </Link>
        <p className="text-[11px] text-[#969BA3] mt-0.5 line-clamp-1 tabular-nums">
          {media.releaseYear || "TBA"}
          {media.genres?.[0] ? ` · ${media.genres[0]}` : ""}
        </p>
      </div>
    </article>
  );
}
