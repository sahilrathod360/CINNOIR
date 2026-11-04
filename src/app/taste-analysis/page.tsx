"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Sparkles,
  Brain,
  ShieldCheck,
  Film,
  Tv,
  Star,
  CheckCircle2,
  Info,
  Sliders,
  TrendingUp,
  BarChart3,
  Flame,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { SAMPLE_TASTE_PROFILE, MOCK_MEDIA } from "@/data/mockData";
import { TasteProfile, StarRatingValue } from "@/types";
import StarRatingWidget from "@/components/media/StarRatingWidget";

export default function TasteAnalysisPage() {
  const { userRatings, calculateLiveTasteProfile, setRating } = useCinnoirStore();

  // Mode: "live" (calculated from user ratings) or "sample" (curated demo profile)
  const [viewMode, setViewMode] = useState<"live" | "sample">("live");

  const liveProfile = useMemo(() => {
    return calculateLiveTasteProfile();
  }, [userRatings, calculateLiveTasteProfile]);

  const ratedCount = Object.keys(userRatings).length;
  const isDataSufficient = ratedCount >= 3;

  // Active profile to render
  const activeProfile: TasteProfile =
    viewMode === "sample" || !liveProfile
      ? (SAMPLE_TASTE_PROFILE as TasteProfile)
      : liveProfile;

  const isViewingSample = viewMode === "sample" || !liveProfile;

  // Suggested titles for quick rating to increase data sufficiency
  const unratedTitles = MOCK_MEDIA.filter((m) => !userRatings[m.id]).slice(0, 4);

  return (
    <div className="w-full min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-12 relative z-1">
      {/* Top Banner & Mode Toggle */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-semibold tracking-widest uppercase mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>CINNOIR SIGNATURE ENGINE</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl md:text-5xl font-bold text-[#EDEAE3]">
            CINEMATIC TASTE ANALYSIS
          </h1>
          <p className="text-sm text-[#77777F] mt-2 max-w-2xl leading-relaxed">
            Every story you rate leaves a trace. We decompose your ratings across themes, storytelling tropes, and psychological subgenres to map your cinematic consciousness.
          </p>
        </div>

        {/* Profile Switcher: Live Calculated vs Curated Demo */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 shrink-0">
          <div className="p-1 rounded-xl bg-[#17171B] border border-white/10 flex items-center">
            <button
              onClick={() => setViewMode("live")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold tracking-wider uppercase transition-all ${
                viewMode === "live"
                  ? "bg-[#C5A46D] text-[#09090B] shadow-[0_0_15px_rgba(197,164,109,0.3)]"
                  : "text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              My Real Profile ({ratedCount})
            </button>
            <button
              onClick={() => setViewMode("sample")}
              className={`px-4 py-2 rounded-lg text-xs font-semibold tracking-wider uppercase transition-all ${
                viewMode === "sample"
                  ? "bg-[#C5A46D] text-[#09090B] shadow-[0_0_15px_rgba(197,164,109,0.3)]"
                  : "text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              Curated Sample Profile
            </button>
          </div>
        </div>
      </div>

      {/* Profile Origin Notice Banner */}
      <div
        className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
          isViewingSample
            ? "bg-[#17171B]/80 border-white/10 text-[#77777F]"
            : "bg-[#C5A46D]/10 border-[#C5A46D]/30 text-[#EDEAE3]"
        }`}
      >
        <div className="flex items-center gap-2.5">
          <Info className="w-4 h-4 text-[#C5A46D] shrink-0" />
          <span>
            {isViewingSample ? (
              <>
                <strong className="text-[#EDEAE3]">Viewing Curated Sample Archetype:</strong> High-density demo profile showcasing 42 rated international films.{" "}
                {ratedCount > 0 && (
                  <button
                    onClick={() => setViewMode("live")}
                    className="text-[#C5A46D] underline hover:text-[#DFCA9F] ml-1 font-semibold"
                  >
                    Switch to your live data ({ratedCount} ratings)
                  </button>
                )}
              </>
            ) : (
              <>
                <strong className="text-[#C5A46D]">Live Dynamic Profile:</strong> Calculated in real-time from your{" "}
                <strong>{ratedCount}</strong> personal library ratings.
              </>
            )}
          </span>
        </div>

        {/* Confidence Gauge */}
        <div className="hidden sm:flex items-center gap-2 font-mono text-[11px]">
          <span>Confidence:</span>
          <span className="text-[#C5A46D] font-bold">{activeProfile.confidenceScore}%</span>
        </div>
      </div>

      {/* Data Sufficiency & Quick-Rate Bar if low ratings in live mode */}
      {viewMode === "live" && ratedCount < 15 && (
        <div className="p-6 rounded-2xl bg-[#17171B]/90 border border-white/8 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
                DATA SUFFICIENCY METER ({ratedCount}/15 TITLES)
              </h3>
              <p className="text-xs text-[#77777F] mt-0.5">
                {ratedCount < 3
                  ? "At least 3 ratings are needed to generate an initial profile. Rate titles below to watch your analysis update live."
                  : `Solid foundation! Rate ${15 - ratedCount} more titles to achieve deep 90%+ profile confidence.`}
              </p>
            </div>
            <div className="text-right text-xs font-mono text-[#C5A46D]">
              {Math.min(100, Math.round((ratedCount / 15) * 100))}% Calibrated
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-2 rounded-full bg-[#09090B] overflow-hidden border border-white/5">
            <div
              className="h-full bg-gradient-to-r from-[#8E6E3A] via-[#C5A46D] to-[#DFCA9F] transition-all duration-500"
              style={{ width: `${Math.min(100, Math.max(8, (ratedCount / 15) * 100))}%` }}
            />
          </div>

          {/* Quick Rating Carousel for Instant Recalculation */}
          {unratedTitles.length > 0 && (
            <div className="pt-2">
              <div className="text-[11px] uppercase tracking-wider text-[#77777F] mb-3">
                Rate these acclaimed titles to refine your profile:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {unratedTitles.map((title) => (
                  <div
                    key={title.id}
                    className="p-3 rounded-xl bg-[#09090B]/60 border border-white/5 flex items-center gap-3"
                  >
                    <div className="relative w-10 h-14 rounded overflow-hidden shrink-0 bg-neutral-900">
                      <Image
                        src={title.posterUrl}
                        alt={title.title}
                        fill
                        className="object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-[#EDEAE3] truncate">
                        {title.title}
                      </div>
                      <div className="text-[10px] text-[#77777F] mb-1.5 truncate">
                        {title.genres[0]} • {title.releaseYear}
                      </div>
                      <StarRatingWidget
                        mediaId={title.id}
                        size="sm"
                        showFeedbackText={false}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SECTION 1 & 2: CINEMATIC PERSONALITY HEADLINE & ARCHETYPE CARD */}
      <div className="relative rounded-3xl p-8 sm:p-12 bg-gradient-to-br from-[#17171B] via-[#15151A] to-[#09090B] border border-[#C5A46D]/30 shadow-[0_20px_60px_rgba(0,0,0,0.8)] overflow-hidden">
        {/* Ambient Gold Glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#C5A46D]/10 rounded-full blur-[120px] pointer-events-none" />

        <div className="relative z-10 max-w-4xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#09090B] border border-[#C5A46D]/30 text-xs font-mono text-[#C5A46D]">
            {activeProfile.archetype.badge}
          </div>

          <h2 className="font-cinzel text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight text-[#EDEAE3] leading-tight">
            {activeProfile.archetype.title}
          </h2>

          <p className="font-cinzel text-base sm:text-xl text-[#C5A46D] italic font-light">
            "{activeProfile.archetype.subtitle}"
          </p>

          <p className="text-sm sm:text-base text-[#EDEAE3]/80 leading-relaxed font-normal max-w-3xl">
            {activeProfile.archetype.description}
          </p>

          {/* Quick Metrics Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-white/8 text-xs">
            <div>
              <span className="text-[#77777F] uppercase tracking-wider text-[10px] block">
                Total Rated
              </span>
              <span className="font-cinzel text-xl text-[#EDEAE3] font-bold">
                {activeProfile.totalRated} Titles
              </span>
            </div>
            <div>
              <span className="text-[#77777F] uppercase tracking-wider text-[10px] block">
                Top Genre
              </span>
              <span className="font-cinzel text-xl text-[#C5A46D] font-bold">
                {activeProfile.topGenres[0]?.name || "Psychological"}
              </span>
            </div>
            <div>
              <span className="text-[#77777F] uppercase tracking-wider text-[10px] block">
                Movie vs TV
              </span>
              <span className="font-cinzel text-xl text-[#EDEAE3] font-bold">
                {activeProfile.mediaDistribution.moviePercentage}% / {activeProfile.mediaDistribution.tvPercentage}%
              </span>
            </div>
            <div>
              <span className="text-[#77777F] uppercase tracking-wider text-[10px] block">
                Profile Confidence
              </span>
              <span className="font-cinzel text-xl text-[#DFCA9F] font-bold">
                {activeProfile.confidenceScore}%
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 3 & 4: TOP GENRES & FAVOURITE SUBGENRES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Top Genres with Average Ratings */}
        <div className="p-6 sm:p-8 rounded-2xl bg-[#17171B]/80 border border-white/8 space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-white/5">
            <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3] tracking-wide">
              TOP GENRES & AFFINITY
            </h3>
            <span className="text-[11px] text-[#77777F] font-mono">By Frequency & Rating</span>
          </div>

          <div className="space-y-4">
            {activeProfile.topGenres.map((genre) => (
              <div key={genre.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#EDEAE3]">{genre.name}</span>
                  <div className="flex items-center gap-3 text-[#77777F]">
                    <span className="text-[#C5A46D] font-mono">★ {genre.averageRating}</span>
                    <span className="font-mono">{genre.count} titles</span>
                  </div>
                </div>
                <div className="w-full h-2 rounded-full bg-[#09090B] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#8E6E3A] to-[#C5A46D] rounded-full"
                    style={{ width: `${Math.min(100, Math.max(15, genre.percentage))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Favourite Subgenres & Tropes */}
        <div className="p-6 sm:p-8 rounded-2xl bg-[#17171B]/80 border border-white/8 space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-white/5">
            <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3] tracking-wide">
              FAVOURITE SUBGENRES
            </h3>
            <span className="text-[11px] text-[#77777F] font-mono">Noir & Specialized</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeProfile.favoriteSubgenres.map((subgenre, index) => (
              <div
                key={subgenre.name}
                className="p-3.5 rounded-xl bg-[#09090B]/60 border border-white/5 flex items-center justify-between"
              >
                <div>
                  <span className="text-[10px] font-mono text-[#C5A46D]">#0{index + 1}</span>
                  <div className="text-xs font-semibold text-[#EDEAE3] mt-0.5">
                    {subgenre.name}
                  </div>
                </div>
                <span className="text-xs font-mono text-[#77777F] px-2 py-0.5 rounded bg-white/5">
                  {subgenre.count}x
                </span>
              </div>
            ))}
          </div>

          {/* Preferred Themes Strip */}
          <div className="pt-2">
            <span className="text-[11px] uppercase tracking-wider text-[#77777F] block mb-2 font-mono">
              Recurring Cinematic Themes:
            </span>
            <div className="flex flex-wrap gap-2">
              {activeProfile.preferredThemes.map((theme) => (
                <span
                  key={theme.name}
                  className="px-3 py-1 rounded-full bg-[#222228] border border-white/5 text-xs text-[#EDEAE3]"
                >
                  {theme.name} ({theme.count})
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 5 & 6: STORYTELLING PREFERENCES & MOOD PROFILE */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Storytelling Preferences */}
        <div className="p-6 sm:p-8 rounded-2xl bg-[#17171B]/80 border border-white/8 space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-white/5">
            <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3] tracking-wide">
              STORYTELLING MECHANICS
            </h3>
            <span className="text-[11px] text-[#77777F] font-mono">Narrative Resonance</span>
          </div>

          <div className="space-y-4">
            {activeProfile.storytellingPreferences.map((pref) => (
              <div key={pref.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#EDEAE3]">{pref.name}</span>
                  <span className="text-[#C5A46D] font-mono">{pref.percentage}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#09090B] overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#722D35] via-[#C5A46D] to-[#DFCA9F] rounded-full"
                    style={{ width: `${pref.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Mood Preferences & Distribution */}
        <div className="p-6 sm:p-8 rounded-2xl bg-[#17171B]/80 border border-white/8 space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-white/5">
            <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3] tracking-wide">
              MOOD & TONAL EQUILIBRIUM
            </h3>
            <span className="text-[11px] text-[#77777F] font-mono">Atmospheric Intensity</span>
          </div>

          <div className="space-y-4">
            {activeProfile.moodProfile.map((mood) => (
              <div key={mood.mood} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#EDEAE3]">{mood.mood}</span>
                  <span className="text-[#DFCA9F] font-mono">{mood.intensity}/100</span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#09090B] overflow-hidden">
                  <div
                    className="h-full bg-[#C5A46D] rounded-full opacity-80"
                    style={{ width: `${mood.intensity}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Film vs Television Ratio Display */}
          <div className="pt-4 border-t border-white/5">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-[#EDEAE3] font-medium flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-[#C5A46D]" /> Movies ({activeProfile.mediaDistribution.moviePercentage}%)
              </span>
              <span className="text-[#EDEAE3] font-medium flex items-center gap-1.5">
                <Tv className="w-3.5 h-3.5 text-[#722D35]" /> TV Series ({activeProfile.mediaDistribution.tvPercentage}%)
              </span>
            </div>
            <div className="w-full h-3 rounded-full bg-[#09090B] overflow-hidden flex">
              <div
                className="h-full bg-[#C5A46D]"
                style={{ width: `${activeProfile.mediaDistribution.moviePercentage}%` }}
              />
              <div
                className="h-full bg-[#722D35]"
                style={{ width: `${activeProfile.mediaDistribution.tvPercentage}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 7: RATING DISTRIBUTION & VIEWING PATTERNS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Rating Distribution (1 to 5 Stars) */}
        <div className="p-6 sm:p-8 rounded-2xl bg-[#17171B]/80 border border-white/8 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-white/5">
            <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
              RATING DISTRIBUTION
            </h3>
            <span className="text-xs text-[#77777F]">5-Star Scale</span>
          </div>

          <div className="space-y-3 pt-2">
            {activeProfile.ratingDistribution.map((dist) => (
              <div key={dist.star} className="flex items-center gap-3 text-xs">
                <span className="w-12 text-[#C5A46D] font-mono font-medium flex items-center gap-1">
                  {dist.star} ★
                </span>
                <div className="flex-1 h-2 rounded-full bg-[#09090B] overflow-hidden">
                  <div
                    className="h-full bg-[#C5A46D]"
                    style={{ width: `${Math.min(100, Math.max(0, dist.percentage))}%` }}
                  />
                </div>
                <span className="w-10 text-right text-[#77777F] font-mono">
                  {dist.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Interesting Viewing Patterns (Editorial Insights) */}
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-2xl bg-[#17171B]/80 border border-white/8 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-white/5">
            <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
              NOTABLE VIEWING PATTERNS
            </h3>
            <span className="text-xs text-[#C5A46D] font-mono">Algorithmic Takeaways</span>
          </div>

          <div className="space-y-3 pt-1">
            {activeProfile.viewingPatterns.map((pattern, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-xl bg-[#09090B]/60 border border-white/5 flex items-start gap-3"
              >
                <span className="font-mono text-xs text-[#C5A46D] mt-0.5">0{idx + 1}.</span>
                <p className="text-xs text-[#EDEAE3]/80 leading-relaxed font-normal">
                  {pattern}
                </p>
              </div>
            ))}
          </div>

          {/* Personal Taste Summary Footer */}
          <div className="mt-4 p-4 rounded-xl bg-[#C5A46D]/10 border border-[#C5A46D]/20 text-xs text-[#EDEAE3]">
            <strong className="text-[#C5A46D] uppercase tracking-wider font-mono text-[11px] block mb-1">
              Curator's Assessment:
            </strong>
            <p className="italic text-[#EDEAE3]/90 leading-relaxed">
              "{activeProfile.summaryNote}"
            </p>
          </div>
        </div>
      </div>

      {/* Call to action for This or That */}
      <div className="p-8 rounded-2xl bg-gradient-to-r from-[#17171B] to-[#222228] border border-white/8 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div>
          <h3 className="font-cinzel text-xl font-bold text-[#EDEAE3]">
            WANT TO TEST YOUR CINEMATIC INSTINCTS?
          </h3>
          <p className="text-xs text-[#77777F] mt-1 max-w-lg">
            Jump into head-to-head This or That showdowns and see how your voting choices match against other cinephiles.
          </p>
        </div>
        <Link
          href="/this-or-that"
          className="px-6 py-3.5 rounded-xl bg-[#C5A46D] text-[#09090B] font-semibold text-xs tracking-wider uppercase hover:bg-[#DFCA9F] transition-all shrink-0 flex items-center gap-2"
        >
          <span>Play This or That</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
