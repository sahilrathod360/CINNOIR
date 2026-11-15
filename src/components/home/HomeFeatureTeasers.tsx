"use client";

import Link from "next/link";
import Image from "next/image";
import {
  Sparkles,
  Flame,
  ArrowRight,
  TrendingUp,
  Brain,
  ShieldCheck,
  CheckCircle,
} from "lucide-react";
import { MOCK_THIS_OR_THAT_MATCHUPS } from "@/data/mockData";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";

export default function HomeFeatureTeasers() {
  const isHydrated = useHydrated();
  const { thisOrThatVotes, recordThisOrThatVote, calculateLiveTasteProfile, userRatings } = useCinnoirStore();
  const sampleMatch = MOCK_THIS_OR_THAT_MATCHUPS[0];

  const liveProfile = isHydrated ? calculateLiveTasteProfile() : null;
  const ratingCount = isHydrated ? Object.keys(userRatings).length : 0;

  const currentVote = isHydrated
    ? thisOrThatVotes.find((v) => v.matchupId === sampleMatch.id)
    : undefined;

  return (
    <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-16">
      {/* Editorial Split Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* TASTE ANALYSIS SHOWCASE */}
        <div className="relative rounded-2xl p-8 bg-gradient-to-br from-[#17171B] via-[#121216] to-[#09090B] border border-[#C5A46D]/30 shadow-[0_15px_40px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col justify-between group">
          {/* Ambient glow */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-[#C5A46D]/10 rounded-full blur-[90px] pointer-events-none" />

          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-semibold tracking-widest uppercase mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Original CINNOIR Feature</span>
            </div>

            <h3 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3] leading-tight mb-3">
              FIND MY TYPE
            </h3>

            <p className="text-sm text-[#77777F] leading-relaxed mb-6 font-normal">
              An intelligent narrative discovery engine. We calibrate your ratings, Letterboxd imports, and taste anchors to uncover verified catalogue recommendations matching your cinematic archetype.
            </p>

            {/* Visual Archetype Preview Pill */}
            <div className="p-4 rounded-xl bg-[#09090B]/80 border border-white/8 space-y-3 mb-6">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-[#C5A46D] font-mono">
                  {liveProfile ? "Your Live Archetype" : "Taste Calibrator"}
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-white/5 text-[#EDEAE3] font-mono">
                  {liveProfile ? `${liveProfile.confidenceScore}% Confidence` : `${ratingCount} Titles Rated`}
                </span>
              </div>
              <div className="font-cinzel text-base font-semibold text-[#EDEAE3]">
                {liveProfile ? liveProfile.archetype.title : "Calibrate Your Cinematic DNA"}
              </div>
              {liveProfile ? (
                <div className="grid grid-cols-3 gap-2 text-[11px] pt-1 border-t border-white/5 text-[#77777F]">
                  <div>
                    <span className="block text-[#EDEAE3] font-semibold">
                      {liveProfile.topGenres[0]?.percentage || 40}%
                    </span>
                    <span className="truncate block">{liveProfile.topGenres[0]?.name || "Primary"}</span>
                  </div>
                  <div>
                    <span className="block text-[#EDEAE3] font-semibold">
                      {liveProfile.topGenres[1]?.percentage || 25}%
                    </span>
                    <span className="truncate block">{liveProfile.topGenres[1]?.name || "Secondary"}</span>
                  </div>
                  <div>
                    <span className="block text-[#EDEAE3] font-semibold uppercase">
                      {liveProfile.pacingPreference || "Atmospheric"}
                    </span>
                    <span>Pacing</span>
                  </div>
                </div>
              ) : (
                <p className="text-[11px] pt-1 border-t border-white/5 text-[#77777F] leading-relaxed">
                  Rate 5 titles or complete the 60-second interview to generate your bespoke psychological profile.
                </p>
              )}
            </div>
          </div>

          <Link
            href="/find-my-type"
            className="inline-flex items-center justify-between p-4 rounded-xl bg-[#222228]/80 hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] border border-white/10 hover:border-[#C5A46D] font-semibold text-xs tracking-wider uppercase transition-all duration-300 group/btn"
          >
            <span>Launch Find My Type Engine</span>
            <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
          </Link>
        </div>

        {/* THIS OR THAT SHOWCASE */}
        <div className="relative rounded-2xl p-8 bg-gradient-to-br from-[#17171B] via-[#121216] to-[#09090B] border border-white/10 hover:border-[#722D35]/50 shadow-[0_15px_40px_rgba(0,0,0,0.6)] overflow-hidden flex flex-col justify-between group">
          {/* Ambient glow */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-[#722D35]/15 rounded-full blur-[90px] pointer-events-none" />

          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#722D35]/30 border border-[#722D35] text-[#EDEAE3] text-[10px] font-semibold tracking-widest uppercase mb-6">
              <Flame className="w-3.5 h-3.5 text-[#C5A46D]" />
              <span>Head-to-Head Showdowns</span>
            </div>

            <h3 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3] leading-tight mb-3">
              THIS OR THAT
            </h3>

            <p className="text-sm text-[#77777F] leading-relaxed mb-6 font-normal">
              Two iconic films or series collide. Vote your allegiance to discover how your instincts align with the world community of cinephiles.
            </p>

            {/* Live Interactive Head-to-Head Mini Arena */}
            <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-[#09090B]/80 border border-white/8 relative mb-6">
              {/* VS Badge */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-[#722D35] border border-white/20 text-[#EDEAE3] font-cinzel text-xs font-bold flex items-center justify-center shadow-lg">
                VS
              </div>

              {/* Contender A */}
              <button
                onClick={() =>
                  recordThisOrThatVote(sampleMatch.id, sampleMatch.itemA.id, sampleMatch.category)
                }
                className={`flex flex-col items-center text-center p-3 rounded-lg border transition-all cursor-pointer ${
                  currentVote?.selectedItemId === sampleMatch.itemA.id
                    ? "border-[#C5A46D] bg-[#C5A46D]/15 shadow-[0_0_15px_rgba(197,164,109,0.3)]"
                    : "border-white/5 hover:border-white/20 bg-[#17171B]/60"
                }`}
              >
                <div className="relative w-16 h-22 rounded overflow-hidden mb-2 bg-[#09090B]">
                  <Image
                    src={sampleMatch.itemA.posterUrl}
                    alt={sampleMatch.itemA.title}
                    fill
                    className="object-cover"
                  />
                </div>
                <span className="text-xs font-semibold text-[#EDEAE3] line-clamp-1">
                  {sampleMatch.itemA.title}
                </span>
                <span className="text-[10px] text-[#77777F]">★ {sampleMatch.itemA.communityRating}</span>
                {currentVote?.selectedItemId === sampleMatch.itemA.id && (
                  <span className="mt-1 text-[9px] uppercase font-bold text-[#C5A46D] flex items-center gap-1">
                    <CheckCircle className="w-2.5 h-2.5" /> Chosen
                  </span>
                )}
              </button>

              {/* Contender B */}
              <button
                onClick={() =>
                  recordThisOrThatVote(sampleMatch.id, sampleMatch.itemB.id, sampleMatch.category)
                }
                className={`flex flex-col items-center text-center p-3 rounded-lg border transition-all cursor-pointer ${
                  currentVote?.selectedItemId === sampleMatch.itemB.id
                    ? "border-[#C5A46D] bg-[#C5A46D]/15 shadow-[0_0_15px_rgba(197,164,109,0.3)]"
                    : "border-white/5 hover:border-white/20 bg-[#17171B]/60"
                }`}
              >
                <div className="relative w-16 h-22 rounded overflow-hidden mb-2 bg-[#09090B]">
                  <Image
                    src={sampleMatch.itemB.posterUrl}
                    alt={sampleMatch.itemB.title}
                    fill
                    className="object-cover"
                  />
                </div>
                <span className="text-xs font-semibold text-[#EDEAE3] line-clamp-1">
                  {sampleMatch.itemB.title}
                </span>
                <span className="text-[10px] text-[#77777F]">★ {sampleMatch.itemB.communityRating}</span>
                {currentVote?.selectedItemId === sampleMatch.itemB.id && (
                  <span className="mt-1 text-[9px] uppercase font-bold text-[#C5A46D] flex items-center gap-1">
                    <CheckCircle className="w-2.5 h-2.5" /> Chosen
                  </span>
                )}
              </button>
            </div>
          </div>

          <Link
            href="/this-or-that"
            className="inline-flex items-center justify-between p-4 rounded-xl bg-[#222228]/80 hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] border border-white/10 hover:border-[#C5A46D] font-semibold text-xs tracking-wider uppercase transition-all duration-300 group/btn"
          >
            <span>Enter The Matchup Arena</span>
            <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
          </Link>
        </div>
      </div>
    </section>
  );
}
