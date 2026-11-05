"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import confetti from "canvas-confetti";
import {
  Flame,
  CheckCircle2,
  ChevronRight,
  RotateCcw,
  Star,
  Film,
  Tv,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Award,
  Layers,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { ThisOrThatItem, ThisOrThatMatchup } from "@/types";

export default function ThisOrThatPage() {
  const { thisOrThatVotes, recordThisOrThatVote, clearThisOrThatHistory, mediaCatalog } = useCinnoirStore();

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedInCurrent, setSelectedInCurrent] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<"all" | "movie" | "tv">("all");
  const [sessionCompleted, setSessionCompleted] = useState(false);

  const availableMatchups = Object.values(mediaCatalog)
    .filter((media) => filterType === "all" || media.type === filterType)
    .sort((a, b) => b.communityRating - a.communityRating)
    .slice(0, 12)
    .reduce<ThisOrThatMatchup[]>((matchups, media, index, source) => {
      const opponent = source[index + 1];
      if (!opponent) return matchups;
      const toItem = (item: typeof media): ThisOrThatItem => ({
        id: item.id,
        title: item.title,
        type: item.type,
        year: item.releaseYear,
        posterUrl: item.posterUrl,
        backdropUrl: item.backdropUrl,
        genres: item.genres,
        communityRating: item.communityRating,
        tagline: item.tagline,
        synopsis: item.synopsis,
        highlights: [...item.themes, ...item.storytellingPreferences].slice(0, 3),
      });
      matchups.push({
        id: `session-${media.id}-${opponent.id}`,
        category: media.genres.find((genre) => opponent.genres.includes(genre)) || "Cinematic signal",
        itemA: toItem(media),
        itemB: toItem(opponent),
      });
      return matchups;
    }, []);

  const currentMatchup: ThisOrThatMatchup | undefined = availableMatchups[currentIndex];

  // Check if current matchup has already been voted in store
  useEffect(() => {
    if (currentMatchup) {
      const existingVote = thisOrThatVotes.find((v) => v.matchupId === currentMatchup.id);
      // Sync the active matchup with persisted voting history.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedInCurrent(existingVote ? existingVote.selectedItemId : null);
    }
  }, [currentIndex, currentMatchup, thisOrThatVotes]);

  const handleVote = (chosenItemId: string) => {
    if (!currentMatchup) return;

    setSelectedInCurrent(chosenItemId);
    recordThisOrThatVote(currentMatchup.id, chosenItemId, currentMatchup.category);

    // Subtle celebration sound or micro confetti if it's the last matchup
    if (currentIndex === availableMatchups.length - 1) {
      confetti({
        particleCount: 60,
        spread: 60,
        origin: { y: 0.7 },
        colors: ["#C5A46D", "#EDEAE3", "#722D35"],
      });
    }

    // Auto-advance after brief delay to let user see selection feedback
    setTimeout(() => {
      if (currentIndex < availableMatchups.length - 1) {
        setCurrentIndex((prev) => prev + 1);
        setSelectedInCurrent(null);
      } else {
        setSessionCompleted(true);
      }
    }, 700);
  };

  const handleSkip = () => {
    if (currentIndex < availableMatchups.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setSelectedInCurrent(null);
    } else {
      setSessionCompleted(true);
    }
  };

  const restartSession = () => {
    setCurrentIndex(0);
    setSessionCompleted(false);
    setSelectedInCurrent(null);
  };

  return (
    <div className="w-full min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-8 relative z-1">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#722D35]/30 border border-[#722D35] text-[#EDEAE3] text-[10px] font-semibold tracking-widest uppercase mb-3">
            <Flame className="w-3.5 h-3.5 text-[#C5A46D]" />
            <span>HEAD-TO-HEAD ARENA</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl md:text-5xl font-bold text-[#EDEAE3]">
            THIS OR THAT
          </h1>
          <p className="text-sm text-[#77777F] mt-1.5 max-w-xl">
            Two monumental cinema works. One definitive preference. Your choices help decrypt your cinematic allegiance.
          </p>
        </div>

        {/* Format Selector & Progress Pill */}
        <div className="flex items-center gap-3">
          <div className="p-1 rounded-xl bg-[#17171B] border border-white/8 flex items-center">
            <button
              onClick={() => {
                setFilterType("all");
                setCurrentIndex(0);
                setSessionCompleted(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all ${
                filterType === "all"
                  ? "bg-[#C5A46D] text-[#09090B]"
                  : "text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              All Matchups
            </button>
            <button
              onClick={() => {
                setFilterType("movie");
                setCurrentIndex(0);
                setSessionCompleted(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all ${
                filterType === "movie"
                  ? "bg-[#C5A46D] text-[#09090B]"
                  : "text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              Movies Only
            </button>
            <button
              onClick={() => {
                setFilterType("tv");
                setCurrentIndex(0);
                setSessionCompleted(false);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all ${
                filterType === "tv"
                  ? "bg-[#C5A46D] text-[#09090B]"
                  : "text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              TV Series
            </button>
          </div>
        </div>
      </div>

      {!sessionCompleted && currentMatchup ? (
        /* ACTIVE COMPARISON ARENA */
        <div className="space-y-6">
          {/* Category & Progress Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl bg-[#17171B]/90 border border-white/8">
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase font-mono text-[#C5A46D] tracking-widest">
                Category:
              </span>
              <span className="font-cinzel text-sm font-bold text-[#EDEAE3]">
                {currentMatchup.category}
              </span>
            </div>

            <div className="flex items-center gap-4 text-xs">
              <span className="text-[#77777F] font-mono">
                Matchup {currentIndex + 1} of {availableMatchups.length}
              </span>
              <button
                onClick={handleSkip}
                className="text-[#77777F] hover:text-[#EDEAE3] underline transition-colors"
              >
                Skip This Matchup
              </button>
            </div>
          </div>

          {/* TWO CONTENDER POSTER CARDS WITH CENTRAL VS BADGE */}
          <div className="relative grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-10">
            {/* Center VS Badge on Desktop */}
            <div className="hidden md:flex absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-16 h-16 rounded-full bg-[#17171B] border-2 border-[#C5A46D] shadow-[0_0_30px_rgba(197,164,109,0.3)] items-center justify-center">
              <span className="font-cinzel text-base font-extrabold text-[#C5A46D]">VS</span>
            </div>

            {/* CONTENDER A */}
            <div
              onClick={() => handleVote(currentMatchup.itemA.id)}
              className={`group relative rounded-2xl overflow-hidden bg-[#17171B] border transition-all duration-300 cursor-pointer flex flex-col justify-between ${
                selectedInCurrent === currentMatchup.itemA.id
                  ? "border-[#C5A46D] shadow-[0_0_40px_rgba(197,164,109,0.35)] scale-[1.02]"
                  : "border-white/10 hover:border-white/30 hover:scale-[1.01]"
              }`}
            >
              {/* Poster Backdrop */}
              <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-[#09090B]">
                <Image
                  src={currentMatchup.itemA.backdropUrl}
                  alt={currentMatchup.itemA.title}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500 opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#17171B] via-transparent to-black/40" />

                {/* Floating Rating Badge */}
                <div className="absolute top-4 left-4 flex items-center gap-1 px-3 py-1 rounded-full bg-[#09090B]/80 backdrop-blur-md border border-white/10 text-xs font-semibold text-[#C5A46D]">
                  <Star className="w-3.5 h-3.5 fill-[#C5A46D]" />
                  <span>{currentMatchup.itemA.communityRating}</span>
                </div>

                {/* Format pill */}
                <div className="absolute top-4 right-4 text-[10px] uppercase font-semibold px-2.5 py-1 rounded-full bg-[#09090B]/80 text-[#EDEAE3] border border-white/10">
                  {currentMatchup.itemA.type}
                </div>
              </div>

              {/* Contender Details */}
              <div className="p-6 space-y-4">
                <div>
                  <h3 className="font-cinzel text-2xl font-bold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors">
                    {currentMatchup.itemA.title}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-[#77777F] mt-1">
                    <span>{currentMatchup.itemA.year}</span>
                    <span>•</span>
                    <span>{currentMatchup.itemA.genres.join(", ")}</span>
                  </div>
                </div>

                <p className="text-xs text-[#77777F] leading-relaxed line-clamp-2">
                  {currentMatchup.itemA.synopsis}
                </p>

                {/* Highlights */}
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {currentMatchup.itemA.highlights.map((hl) => (
                    <span
                      key={hl}
                      className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#222228] text-[#EDEAE3]/80 border border-white/5"
                    >
                      {hl}
                    </span>
                  ))}
                </div>

                {/* Vote CTA Button */}
                <div className="pt-2">
                  <div
                    className={`w-full py-3.5 rounded-xl font-semibold text-xs tracking-wider uppercase flex items-center justify-center gap-2 transition-all ${
                      selectedInCurrent === currentMatchup.itemA.id
                        ? "bg-[#C5A46D] text-[#09090B] shadow-[0_0_20px_rgba(197,164,109,0.4)]"
                        : "bg-[#222228] text-[#EDEAE3] group-hover:bg-[#C5A46D] group-hover:text-[#09090B]"
                    }`}
                  >
                    {selectedInCurrent === currentMatchup.itemA.id ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Selected Choice</span>
                      </>
                    ) : (
                      <span>Vote For {currentMatchup.itemA.title}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* CONTENDER B */}
            <div
              onClick={() => handleVote(currentMatchup.itemB.id)}
              className={`group relative rounded-2xl overflow-hidden bg-[#17171B] border transition-all duration-300 cursor-pointer flex flex-col justify-between ${
                selectedInCurrent === currentMatchup.itemB.id
                  ? "border-[#C5A46D] shadow-[0_0_40px_rgba(197,164,109,0.35)] scale-[1.02]"
                  : "border-white/10 hover:border-white/30 hover:scale-[1.01]"
              }`}
            >
              {/* Poster Backdrop */}
              <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-[#09090B]">
                <Image
                  src={currentMatchup.itemB.backdropUrl}
                  alt={currentMatchup.itemB.title}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500 opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#17171B] via-transparent to-black/40" />

                {/* Floating Rating Badge */}
                <div className="absolute top-4 left-4 flex items-center gap-1 px-3 py-1 rounded-full bg-[#09090B]/80 backdrop-blur-md border border-white/10 text-xs font-semibold text-[#C5A46D]">
                  <Star className="w-3.5 h-3.5 fill-[#C5A46D]" />
                  <span>{currentMatchup.itemB.communityRating}</span>
                </div>

                {/* Format pill */}
                <div className="absolute top-4 right-4 text-[10px] uppercase font-semibold px-2.5 py-1 rounded-full bg-[#09090B]/80 text-[#EDEAE3] border border-white/10">
                  {currentMatchup.itemB.type}
                </div>
              </div>

              {/* Contender Details */}
              <div className="p-6 space-y-4">
                <div>
                  <h3 className="font-cinzel text-2xl font-bold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors">
                    {currentMatchup.itemB.title}
                  </h3>
                  <div className="flex items-center gap-2 text-xs text-[#77777F] mt-1">
                    <span>{currentMatchup.itemB.year}</span>
                    <span>•</span>
                    <span>{currentMatchup.itemB.genres.join(", ")}</span>
                  </div>
                </div>

                <p className="text-xs text-[#77777F] leading-relaxed line-clamp-2">
                  {currentMatchup.itemB.synopsis}
                </p>

                {/* Highlights */}
                <div className="flex flex-wrap gap-1.5 pt-2">
                  {currentMatchup.itemB.highlights.map((hl) => (
                    <span
                      key={hl}
                      className="text-[10px] px-2.5 py-0.5 rounded-full bg-[#222228] text-[#EDEAE3]/80 border border-white/5"
                    >
                      {hl}
                    </span>
                  ))}
                </div>

                {/* Vote CTA Button */}
                <div className="pt-2">
                  <div
                    className={`w-full py-3.5 rounded-xl font-semibold text-xs tracking-wider uppercase flex items-center justify-center gap-2 transition-all ${
                      selectedInCurrent === currentMatchup.itemB.id
                        ? "bg-[#C5A46D] text-[#09090B] shadow-[0_0_20px_rgba(197,164,109,0.4)]"
                        : "bg-[#222228] text-[#EDEAE3] group-hover:bg-[#C5A46D] group-hover:text-[#09090B]"
                    }`}
                  >
                    {selectedInCurrent === currentMatchup.itemB.id ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Selected Choice</span>
                      </>
                    ) : (
                      <span>Vote For {currentMatchup.itemB.title}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* RESULTS & INSIGHTS OVERVIEW WHEN FINISHED */
        <div className="p-8 sm:p-12 rounded-3xl bg-[#17171B] border border-[#C5A46D]/40 text-center space-y-6 animate-fade-in shadow-[0_20px_60px_rgba(0,0,0,0.8)]">
          <div className="w-16 h-16 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/40 flex items-center justify-center mx-auto text-[#C5A46D]">
            <Award className="w-8 h-8" />
          </div>

          <h2 className="font-cinzel text-3xl sm:text-4xl font-bold text-[#EDEAE3]">
            SHOWDOWN SESSION COMPLETED
          </h2>

          <p className="text-sm text-[#77777F] max-w-xl mx-auto leading-relaxed">
            You have evaluated all head-to-head pairings in this category. Your choices have been incorporated into your personal cinematic taste model.
          </p>

          {/* User's Choices Summary */}
          <div className="max-w-2xl mx-auto text-left pt-6 border-t border-white/8 space-y-3">
            <h4 className="font-cinzel text-xs font-semibold uppercase tracking-wider text-[#C5A46D]">
              Your Selected Champions:
            </h4>
            <div className="space-y-2">
              {thisOrThatVotes.map((vote, idx) => {
                const match = availableMatchups.find((m) => m.id === vote.matchupId);
                const winner =
                  match?.itemA.id === vote.selectedItemId
                    ? match.itemA
                    : match?.itemB.id === vote.selectedItemId
                    ? match.itemB
                    : null;

                if (!winner) return null;

                return (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-[#09090B]/60 border border-white/5 flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[#C5A46D]">0{idx + 1}.</span>
                      <span className="font-semibold text-[#EDEAE3]">{winner.title}</span>
                      <span className="text-[11px] text-[#77777F]">({match?.category})</span>
                    </div>
                    <span className="text-[10px] uppercase font-mono text-[#C5A46D]">
                      Preferred ★ {winner.communityRating}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-6">
            <button
              onClick={restartSession}
              className="w-full sm:w-auto px-6 py-3 rounded-xl border border-white/10 bg-[#222228] text-xs font-semibold text-[#EDEAE3] uppercase tracking-wider hover:bg-[#303038] transition-all flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Replay Comparisons</span>
            </button>

            <Link
              href="/taste-analysis"
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFCA9F] transition-all flex items-center justify-center gap-2"
            >
              <span>View Updated Taste Profile</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      {/* Choice History and Preference Insights */}
      {thisOrThatVotes.length > 0 && !sessionCompleted && (
        <div className="p-6 rounded-2xl bg-[#17171B]/60 border border-white/5 flex items-center justify-between text-xs text-[#77777F]">
          <span>
            Logged <strong className="text-[#EDEAE3]">{thisOrThatVotes.length}</strong> head-to-head decisions across categories.
          </span>
          <button
            onClick={clearThisOrThatHistory}
            className="hover:text-[#EDEAE3] underline transition-colors"
          >
            Clear History
          </button>
        </div>
      )}
    </div>
  );
}
