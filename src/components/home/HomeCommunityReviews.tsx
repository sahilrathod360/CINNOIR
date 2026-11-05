"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Star, Heart, AlertTriangle, MessageSquare, ArrowRight } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { MOCK_REVIEWS } from "@/data/mockData";
import { useHydrated } from "@/hooks/useHydrated";

export default function HomeCommunityReviews() {
  const isHydrated = useHydrated();
  const { reviews, toggleLikeReview } = useCinnoirStore();
  const activeReviews = isHydrated ? reviews : MOCK_REVIEWS;
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});

  const toggleSpoiler = (id: string) => {
    setRevealedSpoilers((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      {/* Section Header */}
      <div className="flex items-end justify-between">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
            <span className="text-xs uppercase font-medium tracking-[0.2em] text-[#C5A46D]">
              CRITICAL DISCOURSE
            </span>
          </div>
          <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3] tracking-tight">
            COMMUNITY ACTIVITY & REVIEWS
          </h2>
        </div>
        <Link
          href="/discover"
          className="text-xs text-[#C5A46D] hover:underline font-medium tracking-wider uppercase flex items-center gap-1.5"
        >
          <span>Explore All Critiques</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Reviews Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {activeReviews.slice(0, 4).map((rev) => {
          const isRevealed = revealedSpoilers[rev.id];
          return (
            <div
              key={rev.id}
              className="p-5 rounded-2xl bg-[#17171B] border border-white/8 hover:border-[#C5A46D]/40 transition-all duration-300 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                {/* Media Title & Rating */}
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/5">
                  <div>
                    <Link
                      href={`/${rev.mediaType}/${rev.mediaTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                      className="font-cinzel text-sm font-semibold text-[#EDEAE3] hover:text-[#C5A46D] transition-colors line-clamp-1"
                    >
                      {rev.mediaTitle}
                    </Link>
                    <span className="text-[10px] text-[#77777F]">
                      {rev.mediaYear} • {rev.mediaType.toUpperCase()}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 text-[#C5A46D] text-xs font-semibold shrink-0">
                    <Star className="w-3 h-3 fill-[#C5A46D]" />
                    <span>{rev.rating} ★</span>
                  </div>
                </div>

                {/* Review Text with Spoiler Guard */}
                <div>
                  {rev.containsSpoilers && !isRevealed ? (
                    <div className="p-3 rounded-xl bg-[#722D35]/20 border border-[#722D35]/40 text-center space-y-2">
                      <div className="flex items-center justify-center gap-1 text-[11px] text-[#DFCA9F] font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#C5A46D]" />
                        <span>Spoiler Warning</span>
                      </div>
                      <button
                        onClick={() => toggleSpoiler(rev.id)}
                        className="px-2.5 py-1 rounded bg-[#722D35] text-[#EDEAE3] text-[10px] font-medium hover:bg-[#943B45] transition-colors cursor-pointer"
                      >
                        Reveal
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-[#EDEAE3]/80 leading-relaxed line-clamp-4">
                      "{rev.reviewText}"
                    </p>
                  )}
                </div>
              </div>

              {/* Author & Likes Footer */}
              <div className="flex items-center justify-between pt-3 border-t border-white/5 text-xs">
                <div className="flex items-center gap-2">
                  <div className="relative w-6 h-6 rounded-full overflow-hidden bg-[#222228]">
                    <Image
                      src={rev.authorAvatar}
                      alt={rev.authorName}
                      fill
                      className="object-cover"
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[#EDEAE3]">
                    {rev.authorName}
                  </span>
                </div>

                <button
                  onClick={() => toggleLikeReview(rev.id)}
                  className={`flex items-center gap-1 text-[11px] transition-colors cursor-pointer ${
                    rev.isLikedByCurrentUser
                      ? "text-[#C5A46D]"
                      : "text-[#77777F] hover:text-[#EDEAE3]"
                  }`}
                >
                  <Heart
                    className={`w-3 h-3 ${
                      rev.isLikedByCurrentUser ? "fill-[#C5A46D]" : ""
                    }`}
                  />
                  <span>{rev.likesCount}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
