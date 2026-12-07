"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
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
  Loader2,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { ThisOrThatMatchup } from "@/types";

export default function ThisOrThatPage() {
  const { thisOrThatVotes, recordThisOrThatVote, clearThisOrThatHistory, cacheMultipleMedia } =
    useCinnoirStore();

  const [matchups, setMatchups] = useState<ThisOrThatMatchup[]>([]);
  const [matchupSource, setMatchupSource] = useState<"personal_watched_library" | "tmdb_live">("tmdb_live");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedInCurrent, setSelectedInCurrent] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<"movie" | "tv">("movie");
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [page, setPage] = useState(1);

  // Fetch real matchups with user watched library prioritization
  const loadMatchups = useCallback(
    async (type: "movie" | "tv", pageNum: number) => {
      setLoading(true);
      setLoadError(null);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 9000);

      try {
        const res = await fetch(`/api/user/this-or-that?type=${type}&page=${pageNum}`, {
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data.matchups) && data.matchups.length > 0) {
            setMatchups(data.matchups);
            setMatchupSource(data.source === "personal_watched_library" ? "personal_watched_library" : "tmdb_live");
            setCurrentIndex(0);
            setSessionCompleted(false);
            setSelectedInCurrent(null);
            // Cache both contenders into the store's mediaCatalog
            const allItems = data.matchups.flatMap((m: ThisOrThatMatchup) => [m.itemA, m.itemB]);
            cacheMultipleMedia(allItems);
          } else {
            setMatchups([]);
            setLoadError("No contenders were returned by the live TMDB engine for this filter.");
          }
        } else {
          setLoadError(`Server responded with status ${res.status}. Check API credentials.`);
          setMatchups([]);
        }
      } catch (err: unknown) {
        clearTimeout(timeoutId);
        const isAbort = err instanceof Error && err.name === "AbortError";
        setLoadError(
          isAbort
            ? "TMDB contender calibration timed out after 9 seconds. Please retry."
            : "Unable to connect to the contender calibration engine."
        );
        setMatchups([]);
      } finally {
        setLoading(false);
      }
    },
    [cacheMultipleMedia]
  );

  useEffect(() => {
    loadMatchups(filterType, page);
  }, [filterType, page, loadMatchups]);

  const currentMatchup: ThisOrThatMatchup | undefined = matchups[currentIndex];

  // Sync selection state with recorded votes
  useEffect(() => {
    if (currentMatchup) {
      const existingVote = thisOrThatVotes.find((v) => v.matchupId === currentMatchup.id);
      setSelectedInCurrent(existingVote ? existingVote.selectedItemId : null);
    }
  }, [currentIndex, currentMatchup, thisOrThatVotes]);

  const handleVote = (chosenItemId: string) => {
    if (!currentMatchup) return;

    setSelectedInCurrent(chosenItemId);
    recordThisOrThatVote(currentMatchup.id, chosenItemId, currentMatchup.category);

    // Persist to user taste intelligence database
    fetch("/api/user/this-or-that", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemAId: currentMatchup.itemA.id,
        itemBId: currentMatchup.itemB.id,
        chosenItemId,
        mediaType: currentMatchup.itemA.type || "movie",
        category: currentMatchup.category,
      }),
    }).catch((e) => console.warn("Failed to persist this-or-that choice:", e));

    if (currentIndex === matchups.length - 1) {
      confetti({
        particleCount: 60,
        spread: 60,
        origin: { y: 0.7 },
        colors: ["#C5A46D", "#EDEAE3", "#722D35"],
      });
    }

    setTimeout(() => {
      if (currentIndex < matchups.length - 1) {
        setCurrentIndex((prev) => prev + 1);
        setSelectedInCurrent(null);
      } else {
        setSessionCompleted(true);
      }
    }, 600);
  };

  const handleSkip = () => {
    if (currentIndex < matchups.length - 1) {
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

  const loadNextBatch = () => {
    setPage((prev) => prev + 1);
  };

  return (
    <div className="w-full min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-8 relative z-1">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/8">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#722D35]/30 border border-[#722D35] text-[#EDEAE3] text-[10px] font-semibold tracking-widest uppercase">
              <Flame className="w-3.5 h-3.5 text-[#C5A46D]" />
              <span>HEAD-TO-HEAD ARENA</span>
            </div>
            {matchupSource === "personal_watched_library" && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/40 text-[#C5A46D] text-[10px] font-semibold tracking-wider uppercase">
                <Sparkles className="w-3 h-3 text-[#C5A46D]" />
                <span>Personal Watched Library</span>
              </div>
            )}
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl md:text-5xl font-bold text-[#EDEAE3]">
            THIS OR THAT
          </h1>
          <p className="text-sm text-[#77777F] mt-1.5 max-w-xl">
            Two monumental cinema works. One definitive preference. Live TMDB titles matched by genre and critical acclaim.
          </p>
        </div>

        {/* Format Selector (Strict Movie vs Movie / TV vs TV) */}
        <div className="flex items-center gap-3">
          <div className="p-1 rounded-xl bg-[var(--bg-surface)] border border-white/8 flex items-center">
            {(["movie", "tv"] as const).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setFilterType(t);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                  filterType === t
                    ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "text-[#77777F] hover:text-[#EDEAE3]"
                }`}
              >
                {t === "movie" ? "Movie vs Movie" : "TV Show vs TV Show"}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="p-16 rounded-2xl bg-[#17171B]/50 border border-white/6 text-center space-y-4">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#C5A46D]" />
          <p className="text-sm text-[#77777F] font-mono">Calibrating TMDB Contenders...</p>
        </div>
      ) : !sessionCompleted && currentMatchup ? (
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
                Matchup {currentIndex + 1} of {matchups.length}
              </span>
              <button
                onClick={handleSkip}
                className="text-[#77777F] hover:text-[#EDEAE3] underline transition-colors cursor-pointer"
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
              <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-[#09090B]">
                <Image
                  src={currentMatchup.itemA.backdropUrl || currentMatchup.itemA.posterUrl}
                  alt={currentMatchup.itemA.title}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500 opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#17171B] via-transparent to-black/40" />

                <div className="absolute top-4 left-4 flex items-center gap-1 px-3 py-1 rounded-full bg-[#09090B]/80 backdrop-blur-md border border-white/10 text-xs font-semibold text-[#C5A46D]">
                  <Star className="w-3.5 h-3.5 fill-[#C5A46D]" />
                  <span>{currentMatchup.itemA.communityRating}</span>
                </div>

                <div className="absolute top-4 right-4 px-2.5 py-1 rounded-md bg-[#09090B]/80 text-[10px] font-mono uppercase text-[#EDEAE3] border border-white/10">
                  {currentMatchup.itemA.type}
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#77777F]">
                    <span>{currentMatchup.itemA.year}</span>
                    <span>•</span>
                    <span>{currentMatchup.itemA.genres.slice(0, 2).join(", ")}</span>
                  </div>
                  <h3 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors">
                    {currentMatchup.itemA.title}
                  </h3>
                  {currentMatchup.itemA.tagline && (
                    <p className="text-xs italic text-[#C5A46D]/80">
                      &ldquo;{currentMatchup.itemA.tagline}&rdquo;
                    </p>
                  )}
                </div>

                <p className="text-xs text-[#77777F] line-clamp-3 leading-relaxed">
                  {currentMatchup.itemA.synopsis}
                </p>

                <div className="pt-2">
                  <button
                    type="button"
                    className={`w-full py-3 rounded-xl font-semibold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      selectedInCurrent === currentMatchup.itemA.id
                        ? "bg-[#C5A46D] text-[#09090B] shadow-[0_0_20px_rgba(197,164,109,0.4)]"
                        : "bg-[#222228] text-[#EDEAE3] group-hover:bg-[#C5A46D] group-hover:text-[#09090B]"
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {selectedInCurrent === currentMatchup.itemA.id ? "Selected Preference" : "Choose This Title"}
                    </span>
                  </button>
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
              <div className="relative aspect-[16/10] sm:aspect-[16/9] w-full overflow-hidden bg-[#09090B]">
                <Image
                  src={currentMatchup.itemB.backdropUrl || currentMatchup.itemB.posterUrl}
                  alt={currentMatchup.itemB.title}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-500 opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#17171B] via-transparent to-black/40" />

                <div className="absolute top-4 left-4 flex items-center gap-1 px-3 py-1 rounded-full bg-[#09090B]/80 backdrop-blur-md border border-white/10 text-xs font-semibold text-[#C5A46D]">
                  <Star className="w-3.5 h-3.5 fill-[#C5A46D]" />
                  <span>{currentMatchup.itemB.communityRating}</span>
                </div>

                <div className="absolute top-4 right-4 px-2.5 py-1 rounded-md bg-[#09090B]/80 text-[10px] font-mono uppercase text-[#EDEAE3] border border-white/10">
                  {currentMatchup.itemB.type}
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-[#77777F]">
                    <span>{currentMatchup.itemB.year}</span>
                    <span>•</span>
                    <span>{currentMatchup.itemB.genres.slice(0, 2).join(", ")}</span>
                  </div>
                  <h3 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors">
                    {currentMatchup.itemB.title}
                  </h3>
                  {currentMatchup.itemB.tagline && (
                    <p className="text-xs italic text-[#C5A46D]/80">
                      &ldquo;{currentMatchup.itemB.tagline}&rdquo;
                    </p>
                  )}
                </div>

                <p className="text-xs text-[#77777F] line-clamp-3 leading-relaxed">
                  {currentMatchup.itemB.synopsis}
                </p>

                <div className="pt-2">
                  <button
                    type="button"
                    className={`w-full py-3 rounded-xl font-semibold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      selectedInCurrent === currentMatchup.itemB.id
                        ? "bg-[#C5A46D] text-[#09090B] shadow-[0_0_20px_rgba(197,164,109,0.4)]"
                        : "bg-[#222228] text-[#EDEAE3] group-hover:bg-[#C5A46D] group-hover:text-[#09090B]"
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {selectedInCurrent === currentMatchup.itemB.id ? "Selected Preference" : "Choose This Title"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : sessionCompleted ? (
        /* SESSION COMPLETION SUMMARY */
        <div className="p-8 sm:p-12 rounded-3xl bg-[#17171B] border border-white/10 text-center space-y-6 max-w-2xl mx-auto">
          <div className="w-16 h-16 rounded-full bg-[#C5A46D]/20 border border-[#C5A46D] flex items-center justify-center mx-auto text-[#C5A46D]">
            <Award className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3]">
              COMPARISON ARENA COMPLETED
            </h2>
            <p className="text-sm text-[#77777F]">
              Your choices have been decrypted and merged into your Taste Analysis.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <button
              onClick={loadNextBatch}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFCA9F] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>Next Matchup Bracket</span>
            </button>

            <button
              onClick={restartSession}
              className="w-full sm:w-auto px-6 py-3 rounded-xl border border-white/10 bg-[#222228] text-xs font-semibold text-[#EDEAE3] uppercase tracking-wider hover:bg-[#303038] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Replay This Bracket</span>
            </button>

            <Link
              href="/taste-analysis"
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-transparent border border-[#C5A46D]/40 text-[#C5A46D] text-xs font-semibold uppercase tracking-wider hover:bg-[#C5A46D]/10 transition-all flex items-center justify-center gap-2"
            >
              <span>View Taste Profile</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="p-12 rounded-3xl bg-[#17171B] border border-white/8 text-center space-y-4 max-w-lg mx-auto">
          <div className="w-12 h-12 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 flex items-center justify-center mx-auto text-[#C5A46D]">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
              {loadError ? "Calibration Notice" : "No Contenders Available"}
            </h3>
            <p className="text-xs text-[#77777F] leading-relaxed">
              {loadError || "No title pairings match this filter. Try switching categories or retrying the calibration."}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              onClick={() => loadMatchups(filterType, page)}
              className="px-5 py-2.5 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFCA9F] transition-all cursor-pointer flex items-center gap-2"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry Contender Calibration</span>
            </button>
            <button
              onClick={() => setFilterType(filterType === "tv" ? "movie" : "tv")}
              className="px-5 py-2.5 rounded-xl border border-white/10 bg-[#222228] text-xs font-semibold text-[#EDEAE3] uppercase tracking-wider hover:bg-[#303038] transition-all cursor-pointer"
            >
              {filterType === "tv" ? "Switch to Movie vs Movie" : "Switch to TV vs TV"}
            </button>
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
            onClick={() => {
              clearThisOrThatHistory();
              fetch("/api/user/this-or-that", { method: "DELETE" }).catch(() => {});
            }}
            className="hover:text-[#EDEAE3] underline transition-colors cursor-pointer"
          >
            Clear History
          </button>
        </div>
      )}
    </div>
  );
}
