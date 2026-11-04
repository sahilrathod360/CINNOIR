"use client";

import Link from "next/link";
import Image from "next/image";
import { Sparkles, Star, Compass, ArrowRight } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { MOCK_MEDIA } from "@/data/mockData";
import MediaPosterCard from "@/components/media/MediaPosterCard";

export default function HomePersonalizedDiscovery() {
  const { calculateLiveTasteProfile } = useCinnoirStore();
  const profile = calculateLiveTasteProfile();

  // Recommendations filtered by user's top genre or psychological thrillers
  const topGenreName = profile?.topGenres[0]?.name || "Psychological Thriller";
  const recommendedItems = MOCK_MEDIA.filter(
    (m) => m.genres.includes(topGenreName) || m.genres.includes("Mystery")
  ).slice(0, 4);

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
            Curated selections aligned with <strong className="text-[#C5A46D]">{profile?.archetype.title || "The Psychological Explorer"}</strong> narrative mechanics.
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
        {recommendedItems.map((item) => (
          <MediaPosterCard key={item.id} media={item} />
        ))}
      </div>
    </section>
  );
}
