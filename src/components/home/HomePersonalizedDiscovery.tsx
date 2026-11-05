"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  useCinnoirStore,
  INITIAL_USER_PROFILE,
  INITIAL_USER_RATINGS,
  INITIAL_WATCHLIST,
} from "@/store/useCinnoirStore";
import { MOCK_MEDIA } from "@/data/mockData";
import MediaPosterCard from "@/components/media/MediaPosterCard";
import { useHydrated } from "@/hooks/useHydrated";

export default function HomePersonalizedDiscovery() {
  const isHydrated = useHydrated();
  const store = useCinnoirStore();

  const userRatings = isHydrated ? store.userRatings : INITIAL_USER_RATINGS;
  const watchlist = isHydrated ? store.watchlist : INITIAL_WATCHLIST;
  const userProfile = isHydrated ? store.userProfile : INITIAL_USER_PROFILE;
  const mediaCatalog = isHydrated
    ? store.mediaCatalog
    : Object.fromEntries(MOCK_MEDIA.map((m) => [m.id, m]));
  const profile = store.calculateLiveTasteProfile();

  const ratedIds = new Set(Object.keys(userRatings));
  const watchlistIds = new Set(Object.keys(watchlist));
  const preferredGenres = new Set([
    ...userProfile.favoriteGenres,
    ...(profile?.topGenres.slice(0, 3).map((genre) => genre.name) || []),
  ]);
  const recommendedItems = Object.values(mediaCatalog)
    .filter((media) => !ratedIds.has(media.id) && !watchlistIds.has(media.id))
    .map((media) => {
      const genreMatches = media.genres.filter((genre) => preferredGenres.has(genre)).length;
      const ratingScore = media.communityRating / 5;
      return {
        media,
        score: genreMatches * 3 + ratingScore,
        reason:
          genreMatches > 0
            ? `Matches ${media.genres.filter((genre) => preferredGenres.has(genre)).slice(0, 2).join(" and ")}`
            : "A highly rated title from your available catalogue",
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-white/8">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
            <span className="text-xs uppercase font-medium tracking-[0.2em] text-[#C5A46D]">
              TASTE ALGORITHM DISCOVERY
            </span>
          </div>
          <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3] tracking-tight">
            RECOMMENDED FOR YOUR ARCHETYPE
          </h2>
          <p className="text-xs text-[#77777F] mt-1">
            {profile
              ? <>Curated from your actual ratings, favourites, and available catalogue.</>
              : <>Rate or save titles to unlock recommendations based on your real activity.</>}
          </p>
        </div>

        <Link
          href="/taste-analysis"
          className="text-xs text-[#C5A46D] hover:underline font-mono uppercase tracking-wider flex items-center gap-1.5"
        >
          <span>Recalculate Taste Profile</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
        {recommendedItems.map(({ media, reason }) => (
          <div key={media.id} className="space-y-2">
            <MediaPosterCard media={media} />
            <p className="px-1 text-[10px] leading-relaxed text-[#77777F]">
              <span className="text-[#C5A46D]">Why this matches:</span> {reason}
            </p>
          </div>
        ))}
        {recommendedItems.length === 0 && (
          <div className="col-span-full rounded-2xl border border-white/8 bg-[#17171B]/60 p-8 text-center text-xs text-[#77777F]">
            No unreviewed recommendations are available yet. Explore a title, rate it, or add it to your watchlist to build your signal.
          </div>
        )}
      </div>
    </section>
  );
}
