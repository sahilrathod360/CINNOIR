"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Brain, Sparkles } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { CINEMA_MOODS, CinemaMood, getMoodRecommendations } from "@/lib/cinema-insights";
import MediaPosterCard from "@/components/media/MediaPosterCard";

export default function MoodDiscoveryPage() {
  const { mediaCatalog, userRatings } = useCinnoirStore();
  const [mood, setMood] = useState<CinemaMood>("Dark");
  const excludedIds = useMemo(() => new Set(Object.keys(userRatings)), [userRatings]);
  const recommendations = useMemo(
    () => getMoodRecommendations(Object.values(mediaCatalog), mood, excludedIds).slice(0, 12),
    [mediaCatalog, mood, excludedIds]
  );

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl space-y-10 px-4 py-12 sm:px-6 lg:px-8">
      <header className="border-b border-white/8 pb-8">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#C5A46D]/30 bg-[#C5A46D]/10 px-3 py-1 text-[10px] uppercase tracking-widest text-[#C5A46D]">
          <Brain className="h-3.5 w-3.5" /> Mood intelligence
        </div>
        <h1 className="font-cinzel text-4xl font-bold text-[#EDEAE3]">Find your next atmosphere.</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#77777F]">
          Mood labels are editorial classifications derived from TMDB genres, themes, and storytelling metadata—not fabricated viewing history.
        </p>
      </header>
      <div className="flex flex-wrap gap-2">
        {CINEMA_MOODS.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setMood(option)}
            className={`rounded-xl border px-4 py-2 text-xs transition ${
              mood === option ? "border-[#C5A46D] bg-[#C5A46D] text-[#09090B]" : "border-white/10 bg-[#17171B] text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            {option}
          </button>
        ))}
      </div>
      <section>
        <div className="mb-5 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-cinzel text-2xl font-bold text-[#EDEAE3]">
            <Sparkles className="h-5 w-5 text-[#C5A46D]" /> {mood} selections
          </h2>
          <Link href="/discover" className="text-xs text-[#C5A46D]">Open full discovery</Link>
        </div>
        {recommendations.length ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {recommendations.map(({ media, score }) => (
              <div key={media.id} className="space-y-2">
                <MediaPosterCard media={media} />
                <p className="px-1 text-[10px] text-[#77777F]">{score} verified mood signals</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-white/8 bg-[#17171B]/60 p-10 text-center text-sm text-[#77777F]">
            No catalogue titles match this mood yet. Try another mood or discover more titles.
          </div>
        )}
      </section>
    </main>
  );
}
