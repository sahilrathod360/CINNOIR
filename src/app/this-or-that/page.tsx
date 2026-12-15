"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Check,
  ChevronRight,
  EyeOff,
  Film,
  Flame,
  Heart,
  Loader2,
  RotateCcw,
  SkipForward,
  Sparkles,
  Star,
  ThumbsDown,
  Tv,
  ExternalLink,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import MediaImage from "@/components/media/MediaImage";
import {
  THIS_OR_THAT_CATEGORIES,
  type ThisOrThatCategory,
} from "@/lib/thisOrThatPairing";
import type { ThisOrThatMatchup, ThisOrThatItem } from "@/types";

type VoteOutcome = "choice" | "like_both" | "neither" | "unwatched_both" | "skip";

function makePairKey(aId: string, bId: string): string {
  return [aId, bId].sort().join("::");
}

function ContenderCard({
  item,
  label,
  isSelected,
  disabled,
  onSelect,
}: {
  item: ThisOrThatItem;
  label: "A" | "B";
  isSelected: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  const detailHref = `/${item.type === "tv" ? "tv" : "movie"}/${item.id}`;

  return (
    <div
      className={`group relative flex flex-col rounded-xl bg-[#111214] border transition-all overflow-hidden ${
        isSelected
          ? "border-[#A62633] ring-1 ring-[#A62633]/50 bg-[#171215]"
          : "border-white/[0.08] hover:border-white/20"
      }`}
    >
      <div className="flex flex-row sm:flex-col lg:flex-row gap-4 p-4 flex-1">
        {/* Poster */}
        <button
          type="button"
          onClick={onSelect}
          disabled={disabled}
          className="relative w-28 sm:w-44 lg:w-40 aspect-[2/3] shrink-0 overflow-hidden rounded-lg bg-[#181A1E] border border-white/[0.06] cursor-pointer text-left"
        >
          <MediaImage
            src={item.posterUrl}
            alt={item.title}
            fill
            sizes="(max-width: 640px) 112px, 176px"
            className="object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#08090A]/85 border border-white/15 text-[10px] font-mono uppercase tracking-widest text-[#E4E5E7]">
            {label}
          </span>
        </button>

        {/* Metadata */}
        <div className="flex flex-col justify-between min-w-0 flex-1 space-y-3">
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-lg sm:text-xl font-semibold text-[#E4E5E7] leading-snug line-clamp-2">
                {item.title}
              </h2>
              <Link
                href={detailHref}
                title={`Open ${item.title} details`}
                className="shrink-0 p-1.5 rounded-md bg-[#08090A] border border-white/[0.08] text-[#92979E] hover:text-[#E4E5E7] hover:border-white/20 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-[#92979E]">
              <span className="inline-flex items-center gap-1 font-mono">
                {item.type === "tv" ? (
                  <Tv className="w-3.5 h-3.5" />
                ) : (
                  <Film className="w-3.5 h-3.5" />
                )}
                {item.year || "—"}
              </span>
              {typeof item.communityRating === "number" && item.communityRating > 0 && (
                <span className="inline-flex items-center gap-1 font-mono text-[#E4E5E7]">
                  <Star className="w-3.5 h-3.5 text-[#A62633] fill-[#A62633]" />
                  {item.communityRating.toFixed(1)}
                </span>
              )}
            </div>

            {Array.isArray(item.genres) && item.genres.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {item.genres.slice(0, 3).map((g) => (
                  <span
                    key={g}
                    className="px-2 py-0.5 rounded bg-[#08090A] border border-white/[0.06] text-[11px] text-[#92979E]"
                  >
                    {g}
                  </span>
                ))}
              </div>
            )}

            {item.synopsis && (
              <p className="text-xs text-[#92979E] leading-relaxed line-clamp-3">
                {item.synopsis}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onSelect}
            disabled={disabled}
            className={`w-full py-2.5 px-4 rounded-lg text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              isSelected
                ? "bg-[#791B24] text-white"
                : "bg-[#24272B] hover:bg-[#791B24] text-[#E4E5E7] hover:text-white"
            }`}
          >
            {isSelected ? (
              <>
                <Check className="w-4 h-4" />
                <span>Selected {label}</span>
              </>
            ) : (
              <span>Choose {label}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ThisOrThatPage() {
  const viewer = useCinnoirStore(state => state.currentUser?.id);
  return <MatchupSession key={viewer ?? "guest"} />;
}

function MatchupSession() {
  const { recordThisOrThatVote } = useCinnoirStore();

  const [matchups, setMatchups] = useState<ThisOrThatMatchup[]>([]);
  const [matchupSource, setMatchupSource] = useState<
    "personal_watched_library" | "tmdb_live"
  >("tmdb_live");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [activeOutcome, setActiveOutcome] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<"movie" | "tv">("movie");
  const [selectedCategory, setSelectedCategory] = useState<ThisOrThatCategory>("All");
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [page, setPage] = useState(1);
  const [sessionStats, setSessionStats] = useState({
    chosen: 0,
    likedBoth: 0,
    skipped: 0,
  });

  // Track pairs shown in the current session so no matchup repeats
  const seenPairsRef = useRef<Set<string>>(new Set());

  const [refresh, setRefresh] = useState(0);
  const transition = useRef<number | undefined>(undefined);
  const pendingVote = useRef<AbortController | null>(null);
  const reload = () => {
    setLoading(true);
    setLoadError(null);
    setRefresh(n => n + 1);
  };
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
    const loadMatchups = async (type: "movie" | "tv", pageNum: number, category: ThisOrThatCategory) => {

      try {
        const res = await fetch(
          `/api/user/this-or-that?type=${type}&page=${pageNum}&category=${encodeURIComponent(
            category
          )}`,
          { signal, cache: "no-store" }
        );
        if (controller.signal.aborted) return;

        if (!res.ok) {
          setLoadError(`Server responded with status ${res.status}.`);
          setMatchups([]);
          return;
        }

        const data = await res.json();
        if (controller.signal.aborted) return;
        const incoming: ThisOrThatMatchup[] = Array.isArray(data.matchups)
          ? data.matchups
          : [];

        const fresh = incoming.filter((m) => {
          const pk = makePairKey(m.itemA.id, m.itemB.id);
          return !seenPairsRef.current.has(pk);
        });

        const finalList = fresh.filter(m => m.itemA.type === type && m.itemB.type === type && m.itemA.id !== m.itemB.id);
        for (const m of finalList) {
          seenPairsRef.current.add(makePairKey(m.itemA.id, m.itemB.id));
        }

        if (finalList.length > 0) {
          setMatchups(finalList);
          setMatchupSource(
            data.source === "personal_watched_library"
              ? "personal_watched_library"
              : "tmdb_live"
          );
          setCurrentIndex(0);
          setSessionCompleted(false);
          setActiveOutcome(null);
        } else {
          setMatchups([]);
          setLoadError(
            `No valid ${type === "tv" ? "TV" : "movie"} matchups found for "${category}".`
          );
        }
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        const isAbort = err instanceof Error && err.name === "TimeoutError";
        setLoadError(
          isAbort
            ? "Matchup request timed out. Please retry."
            : "Unable to connect to the matchup engine."
        );
        setMatchups([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void loadMatchups(filterType, page, selectedCategory);
    return () => {
      controller.abort();
      window.clearTimeout(transition.current);
      pendingVote.current?.abort();
    };
  }, [filterType, page, selectedCategory, refresh]);

  const currentMatchup = matchups[currentIndex];

  // Preload the next matchup's posters for instantaneous transition
  useEffect(() => {
    const nextMatchup = matchups[currentIndex + 1];
    if (!nextMatchup || typeof window === "undefined") return;
    [nextMatchup.itemA.posterUrl, nextMatchup.itemB.posterUrl].forEach((url) => {
      if (url && url.startsWith("http")) {
        const img = new window.Image();
        img.src = url;
      }
    });
  }, [matchups, currentIndex]);

  const advanceMatchup = useCallback(() => {
    if (currentIndex < matchups.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      setActiveOutcome(null);
    } else {
      setSessionCompleted(true);
    }
  }, [currentIndex, matchups.length]);

  const submitAction = useCallback(
    async (outcome: VoteOutcome, chosenItemId: string) => {
      if (!currentMatchup || activeOutcome) return;

      setActiveOutcome(chosenItemId);
      const { currentUser, showToast } = useCinnoirStore.getState();
      if (currentUser && (outcome === "choice" || outcome === "like_both")) {
        const request = new AbortController();
        pendingVote.current = request;
        try {
          const response = await fetch("/api/user/this-or-that", {
            method: "POST",
            signal: AbortSignal.any([request.signal, AbortSignal.timeout(15000)]),
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              accountId: currentUser.id,
              itemAId: currentMatchup.itemA.id, itemBId: currentMatchup.itemB.id,
              chosenItemId, mediaType: currentMatchup.itemA.type || filterType,
              category: currentMatchup.category, outcome,
            }),
          });
          if (!response.ok) throw new Error("Vote failed");
          if (request.signal.aborted || currentUser.id !== useCinnoirStore.getState().currentUser?.id) return;
        } catch {
          if (request.signal.aborted) return;
          setActiveOutcome(null);
          showToast("Choice not confirmed", "Could not confirm your vote. Please retry.", "crimson");
          return;
        }
      }

      if (outcome === "choice") {
        recordThisOrThatVote(
          currentMatchup.id,
          chosenItemId,
          currentMatchup.category
        );
        setSessionStats((s) => ({ ...s, chosen: s.chosen + 1 }));
      } else if (outcome === "like_both") {
        setSessionStats((s) => ({ ...s, likedBoth: s.likedBoth + 1 }));
      } else {
        setSessionStats((s) => ({ ...s, skipped: s.skipped + 1 }));
      }

      transition.current = window.setTimeout(() => {
        advanceMatchup();
      }, 320);
    },
    [activeOutcome, advanceMatchup, currentMatchup, filterType, recordThisOrThatVote]
  );

  const handleCategoryChange = (cat: ThisOrThatCategory) => {
    if (cat === selectedCategory) return;
    reload();
    setSelectedCategory(cat);
    setPage(1);
  };

  const handleTypeChange = (t: "movie" | "tv") => {
    if (t === filterType) return;
    reload();
    setFilterType(t);
    setPage(1);
  };

  const progressPct =
    matchups.length > 0 ? Math.round(((currentIndex + 1) / matchups.length) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#08090A] text-[#E4E5E7]">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Header */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.22em] text-[#92979E]">
                <Flame className="w-3.5 h-3.5 text-[#A62633]" />
                Taste Calibration
              </span>
              {matchupSource === "personal_watched_library" && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#791B24]/25 border border-[#A62633]/40 text-[10px] font-mono uppercase tracking-wider text-[#E4E5E7]">
                  <Sparkles className="w-3 h-3 text-[#A62633]" />
                  Personal Library
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#E4E5E7]">
              This or That
            </h1>
            <p className="text-sm text-[#92979E] mt-1 max-w-xl">
              Strict same-format, category-verified head-to-head matchups to sharpen your taste profile.
            </p>
          </div>

          {/* Media Type Switcher */}
          <div className="inline-flex items-center p-1 rounded-lg bg-[#111214] border border-white/[0.08] self-start md:self-auto">
            {(["movie", "tv"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => handleTypeChange(t)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                  filterType === t
                    ? "bg-[#791B24] text-white"
                    : "text-[#92979E] hover:text-[#E4E5E7]"
                }`}
              >
                {t === "movie" ? (
                  <Film className="w-3.5 h-3.5" />
                ) : (
                  <Tv className="w-3.5 h-3.5" />
                )}
                <span>{t === "movie" ? "Movie vs Movie" : "TV vs TV"}</span>
              </button>
            ))}
          </div>
        </header>

        {/* Category Strip */}
        <nav
          aria-label="Matchup categories"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
        >
          {THIS_OR_THAT_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => handleCategoryChange(cat)}
              className={`shrink-0 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                selectedCategory === cat
                  ? "bg-[#24272B] border-white/25 text-[#E4E5E7]"
                  : "bg-[#111214] border-white/[0.06] text-[#92979E] hover:text-[#E4E5E7] hover:border-white/15"
              }`}
            >
              {cat}
            </button>
          ))}
        </nav>

        {/* Arena */}
        {loading ? (
          <div className="py-20 rounded-xl bg-[#111214] border border-white/[0.06] flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-[#A62633]" />
            <p className="text-xs font-mono uppercase tracking-widest text-[#92979E]">
              Validating {selectedCategory} contenders...
            </p>
          </div>
        ) : loadError ? (
          <div className="py-16 px-6 rounded-xl bg-[#111214] border border-white/[0.06] text-center space-y-4">
            <p className="text-sm text-[#E4E5E7]">{loadError}</p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={reload}
                className="px-4 py-2 rounded-lg bg-[#791B24] text-white text-xs font-medium hover:bg-[#8E202B] cursor-pointer"
              >
                Retry
              </button>
              {selectedCategory !== "All" && (
                <button
                  type="button"
                  onClick={() => handleCategoryChange("All")}
                  className="px-4 py-2 rounded-lg bg-[#24272B] text-[#E4E5E7] text-xs font-medium hover:bg-[#2E3237] cursor-pointer"
                >
                  Switch to All Categories
                </button>
              )}
            </div>
          </div>
        ) : !sessionCompleted && currentMatchup ? (
          <div className="space-y-5">
            {/* Progress & Category Info */}
            <div className="p-3.5 rounded-xl bg-[#111214] border border-white/[0.08] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono uppercase tracking-wider text-[#92979E]">
                    Category:
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#24272B] text-[#E4E5E7] font-medium">
                    {currentMatchup.category}
                  </span>
                </div>
                <span className="font-mono text-[#92979E]">
                  Matchup {currentIndex + 1} / {matchups.length}
                </span>
              </div>
              <div className="h-1 w-full rounded-full bg-[#08090A] overflow-hidden">
                <div
                  className="h-full bg-[#A62633] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>

            {/* Split-Screen VS Arena */}
            <div className="relative grid grid-cols-1 md:grid-cols-2 gap-4 lg:gap-6 items-stretch">
              <ContenderCard
                item={currentMatchup.itemA}
                label="A"
                isSelected={activeOutcome === currentMatchup.itemA.id}
                disabled={Boolean(activeOutcome)}
                onSelect={() => submitAction("choice", currentMatchup.itemA.id)}
              />

              {/* VS Divider Badge */}
              <div className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-[#08090A] border border-white/20 items-center justify-center text-[11px] font-mono font-bold text-[#E4E5E7] shadow-lg pointer-events-none">
                VS
              </div>

              <ContenderCard
                item={currentMatchup.itemB}
                label="B"
                isSelected={activeOutcome === currentMatchup.itemB.id}
                disabled={Boolean(activeOutcome)}
                onSelect={() => submitAction("choice", currentMatchup.itemB.id)}
              />
            </div>

            {/* Secondary Actions: Like Both / Neither / Haven't Watched Both / Skip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <button
                type="button"
                disabled={Boolean(activeOutcome)}
                onClick={() => submitAction("like_both", "both")}
                className={`px-3 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeOutcome === "both"
                    ? "bg-[#791B24] border-[#A62633] text-white"
                    : "bg-[#111214] border-white/[0.08] text-[#E4E5E7] hover:bg-[#191B1F]"
                }`}
              >
                <Heart className="w-3.5 h-3.5 text-[#A62633]" />
                <span>Like Both</span>
              </button>

              <button
                type="button"
                disabled={Boolean(activeOutcome)}
                onClick={() => submitAction("neither", "neither")}
                className={`px-3 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeOutcome === "neither"
                    ? "bg-[#24272B] border-white/25 text-white"
                    : "bg-[#111214] border-white/[0.08] text-[#92979E] hover:text-[#E4E5E7] hover:bg-[#191B1F]"
                }`}
              >
                <ThumbsDown className="w-3.5 h-3.5" />
                <span>Neither</span>
              </button>

              <button
                type="button"
                disabled={Boolean(activeOutcome)}
                onClick={() => submitAction("unwatched_both", "unwatched_both")}
                className={`px-3 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeOutcome === "unwatched_both"
                    ? "bg-[#24272B] border-white/25 text-white"
                    : "bg-[#111214] border-white/[0.08] text-[#92979E] hover:text-[#E4E5E7] hover:bg-[#191B1F]"
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>Haven&apos;t Watched Both</span>
              </button>

              <button
                type="button"
                disabled={Boolean(activeOutcome)}
                onClick={() => submitAction("skip", "skip")}
                className={`px-3 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  activeOutcome === "skip"
                    ? "bg-[#24272B] border-white/25 text-white"
                    : "bg-[#111214] border-white/[0.08] text-[#92979E] hover:text-[#E4E5E7] hover:bg-[#191B1F]"
                }`}
              >
                <SkipForward className="w-3.5 h-3.5" />
                <span>Skip</span>
              </button>
            </div>
          </div>
        ) : (
          /* Session Completed */
          <div className="p-8 sm:p-10 rounded-xl bg-[#111214] border border-white/[0.08] text-center space-y-5">
            <div className="space-y-1.5">
              <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#92979E]">
                Batch Complete
              </p>
              <h2 className="text-2xl font-semibold text-[#E4E5E7]">
                Taste Calibration Updated
              </h2>
              <p className="text-sm text-[#92979E]">
                {sessionStats.chosen} direct choices · {sessionStats.likedBoth} liked both ·{" "}
                {sessionStats.skipped} skipped / unwatched
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => { reload(); setPage((p) => p + 1); }}
                className="px-4 py-2.5 rounded-lg bg-[#791B24] hover:bg-[#8E202B] text-white text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <span>Load Next Batch</span>
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  seenPairsRef.current.clear();
                  setPage(1);
                  reload();
                }}
                className="px-4 py-2.5 rounded-lg bg-[#24272B] hover:bg-[#2F3338] text-[#E4E5E7] text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Fresh Shuffle</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
