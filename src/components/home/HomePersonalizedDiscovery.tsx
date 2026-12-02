"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, Loader2 } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";
import { MediaItem } from "@/types";
import MediaPosterCard from "@/components/media/MediaPosterCard";

export default function HomePersonalizedDiscovery() {
  const isHydrated = useHydrated();
  const { calculateLiveTasteProfile, currentUser } = useCinnoirStore();
  const profile = isHydrated ? calculateLiveTasteProfile() : null;

  const [recommendedItems, setRecommendedItems] = useState<
    Array<{ media: MediaItem; reason: string }>
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isCancelled = false;

    async function loadPersonalized() {
      setLoading(true);
      try {
        const primaryGenres = profile?.primaryGenres || ["Thriller", "Drama", "Mystery"];
        const themes = profile?.favouriteThemes || ["Identity", "Morality"];

        const res = await fetch(
          `/api/media/recommendations?genres=${encodeURIComponent(
            primaryGenres.join(",")
          )}&themes=${encodeURIComponent(themes.join(","))}`
        );

        if (res.ok) {
          const data = await res.json();
          if (!isCancelled && Array.isArray(data.recommendations)) {
            const mapped = data.recommendations.slice(0, 4).map((item: MediaItem) => ({
              media: item,
              reason: item.genres?.length
                ? `Aligns with your affinity for ${item.genres.slice(0, 2).join(" & ")}`
                : "Top critical match for your narrative archetype",
            }));
            setRecommendedItems(mapped);
          }
        }
      } catch (err) {
        console.error("Personalized discovery fetch error:", err);
      } finally {
        if (!isCancelled) setLoading(false);
      }
    }

    loadPersonalized();
    return () => {
      isCancelled = true;
    };
  }, [profile?.archetype?.title]);

  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-white/8">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="w-4 h-4 text-[#C5A46D]" />
            <span className="text-xs uppercase font-medium tracking-[0.2em] text-[#C5A46D]">
              TASTE ALGORITHM DISCOVERY
            </span>
          </div>
          <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3] tracking-tight">
            {profile?.archetype?.title ? (
              <>CURATED FOR {profile.archetype.title.toUpperCase()}</>
            ) : (
              <>RECOMMENDED BY CINNOIR TASTE AI</>
            )}
          </h2>
          <p className="text-xs text-[#77777F] mt-1">
            {currentUser ? (
              <>Grounded in your real ratings, favourites, reviews, and psychological archetype.</>
            ) : (
              <>Personalized cinematic recommendations curated by our narrative intelligence engine.</>
            )}
          </p>
        </div>

        <Link
          href="/find-my-type"
          className="text-xs text-[#C5A46D] hover:underline font-mono uppercase tracking-wider flex items-center gap-1.5"
        >
          <span>Open Find My Type</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="p-12 flex flex-col items-center justify-center space-y-2">
          <Loader2 className="w-6 h-6 animate-spin text-[#C5A46D]" />
          <span className="text-[10px] font-mono text-[#77777F] uppercase tracking-wider">
            Synthesizing Archetype Recommendations...
          </span>
        </div>
      ) : (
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
              Explore a title, rate it, or import your Letterboxd archive to build your personal taste profile.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
