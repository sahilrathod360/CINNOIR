"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Brain, Sparkles, Filter, Loader2, RefreshCw } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { fetchPublicWithCache } from "@/lib/publicCatalogCache";
import MediaPosterCard from "@/components/media/MediaPosterCard";
import { MediaItem } from "@/types";

const REQUIRED_MOODS = [
  { id: "mind-bending", label: "Mind-bending", description: "Reality-bending narratives, non-linear timelines, and existential puzzles." },
  { id: "dark-and-disturbing", label: "Dark and disturbing", description: "Visceral dread, moral corruption, and unflinching psychological darkness." },
  { id: "suspenseful", label: "Suspenseful", description: "Edge-of-your-seat tension, high stakes, and relentless pacing." },
  { id: "emotionally-intense", label: "Emotionally intense", description: "Heart-wrenching human drama, deep grief, and profound emotional catharsis." },
  { id: "feel-good", label: "Feel-good", description: "Uplifting stories of triumph, human warmth, and heartwarming humor." },
  { id: "romantic", label: "Romantic", description: "Intimate connections, enduring devotion, and poetic cinematic romance." },
  { id: "funny", label: "Funny", description: "Witty screenplays, satirical brilliance, and laugh-out-loud comedy." },
  { id: "mysterious", label: "Mysterious", description: "Cold-case investigations, hidden secrets, and shadowy whodunits." },
  { id: "thought-provoking", label: "Thought-provoking", description: "Philosophical inquiries, social commentary, and intellectual cinema." },
  { id: "adrenaline-filled", label: "Adrenaline-filled", description: "Explosive set pieces, relentless kinetic energy, and raw adrenaline." },
  { id: "comfort-watching", label: "Comfort watching", description: "Gentle nostalgia, comforting humor, and beloved repeatable worlds." },
  { id: "psychological", label: "Psychological", description: "Fractured psyches, paranoia, unreliable narrators, and cerebral suspense." },
];

export default function MoodDiscoveryPage() {
  const { currentUser, cacheMultipleMedia } = useCinnoirStore();
  const [selectedMoodId, setSelectedMoodId] = useState(() => {
    if (typeof window !== "undefined") {
      const m = new URLSearchParams(window.location.search).get("mood");
      if (m && REQUIRED_MOODS.some((x) => x.id === m)) return m;
    }
    return "mind-bending";
  });
  const [filterType, setFilterType] = useState<"all" | "movie" | "tv">("all");
  const [excludeWatched, setExcludeWatched] = useState(true);
  const [page, setPage] = useState(1);
  const accountId = currentUser?.id;
  const filterKey = JSON.stringify([selectedMoodId, filterType, excludeWatched, accountId]);
  const [result, setResult] = useState<{
    key: string;
    page: number;
    items: MediaItem[];
    hasMore: boolean;
  } | null>(null);
  const matchingResult = result?.key === filterKey ? result : null;
  const items = matchingResult?.items ?? [];
  const loading = matchingResult?.page !== page;
  const hasMore = matchingResult?.hasMore ?? true;

  const activeMood = REQUIRED_MOODS.find((m) => m.id === selectedMoodId) || REQUIRED_MOODS[0];

  useEffect(() => {
    const controller = new AbortController();
    type MoodResponse = { results?: MediaItem[]; page?: number; totalPages?: number };
    const personalized = Boolean(accountId && excludeWatched);
    const url = `/api/media/mood?mood=${encodeURIComponent(selectedMoodId)}&type=${filterType}&page=${page}&excludeWatched=${personalized}${personalized ? `&accountId=${encodeURIComponent(accountId!)}` : ""}`;
    const request = personalized
      ? fetch(url, { signal: controller.signal, cache: "no-store" }).then(async (response) => {
          if (!response.ok) throw new Error(`Mood request failed (${response.status})`);
          return (await response.json()) as MoodResponse;
        })
      : fetchPublicWithCache<MoodResponse>(
          `public-mood:${selectedMoodId}:${filterType}:${page}`,
          url,
          "discover",
          controller.signal,
        ).then(({ data }) => data);

    request
      .then((data) => {
        if (controller.signal.aborted) return;
        const results = Array.isArray(data?.results) ? data.results : [];
        setResult((previous) => ({
          key: filterKey,
          page,
          items: page > 1 && previous?.key === filterKey && previous.page < page
            ? [...previous.items, ...results]
            : results,
          hasMore: (data?.page || page) < (data?.totalPages || 1) && results.length > 0,
        }));
        cacheMultipleMedia(results);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          console.warn("Mood fetch error:", err);
          setResult((previous) => ({
            key: filterKey,
            page,
            items: page > 1 && previous?.key === filterKey ? previous.items : [],
            hasMore: false,
          }));
        }
      });

    return () => {
      controller.abort();
    };
  }, [accountId, selectedMoodId, filterType, page, excludeWatched, filterKey, cacheMultipleMedia]);

  const handleSelectMood = (id: string) => {
    setSelectedMoodId(id);
    setPage(1);
  };

  const handleSelectType = (type: "all" | "movie" | "tv") => {
    setFilterType(type);
    setPage(1);
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-7xl space-y-10 px-4 py-12 sm:px-6 lg:px-8 relative z-1">
      {/* Header */}
      <header className="border-b border-white/8 pb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#C5A46D]/30 bg-[#C5A46D]/10 px-3 py-1 text-[10px] uppercase tracking-widest text-[#C5A46D]">
            <Brain className="h-3.5 w-3.5" />
            <span>MOOD INTELLIGENCE ENGINE</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl md:text-5xl font-bold text-[#EDEAE3]">
            FIND YOUR ATMOSPHERE
          </h1>
          <p className="mt-2 max-w-2xl text-xs sm:text-sm text-[#77777F] leading-relaxed">
            Every mood routes to real-time TMDB discovery filters across genres, themes, and community resonance. Explore cinema tuned precisely to your psychological state.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="p-1 rounded-xl bg-[#17171B] border border-white/8 flex items-center text-xs">
            {(["all", "movie", "tv"] as const).map((t) => (
              <button
                key={t}
                onClick={() => handleSelectType(t)}
                className={`px-3 py-1.5 rounded-lg uppercase tracking-wider font-semibold transition-all cursor-pointer ${
                  filterType === t
                    ? "bg-[#C5A46D] text-[#09090B]"
                    : "text-[#77777F] hover:text-[#EDEAE3]"
                }`}
              >
                {t === "all" ? "All" : t === "movie" ? "Movies" : "Series"}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-[#77777F] cursor-pointer hover:text-[#EDEAE3] select-none bg-[#17171B] border border-white/8 px-3 py-2 rounded-xl">
            <input
              type="checkbox"
              checked={excludeWatched}
              onChange={(e) => {
                setExcludeWatched(e.target.checked);
                setPage(1);
              }}
              className="accent-[#C5A46D] rounded"
            />
            <span>Exclude Watched</span>
          </label>
        </div>
      </header>

      {/* 12 Mood Pills */}
      <div className="flex flex-wrap gap-2.5">
        {REQUIRED_MOODS.map((mood) => {
          const isActive = selectedMoodId === mood.id;
          return (
            <button
              key={mood.id}
              type="button"
              onClick={() => handleSelectMood(mood.id)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer border ${
                isActive
                  ? "border-[#C5A46D] bg-[#C5A46D] text-[#09090B] shadow-[0_0_20px_rgba(197,164,109,0.3)]"
                  : "border-white/10 bg-[#17171B] text-[#77777F] hover:text-[#EDEAE3] hover:border-white/20"
              }`}
            >
              {mood.label}
            </button>
          );
        })}
      </div>

      {/* Active Mood Narrative */}
      <div className="p-5 rounded-2xl bg-[#17171B]/70 border border-white/6 flex items-start justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono uppercase text-[#C5A46D] tracking-widest block">
            ATMOSPHERIC CALIBRATION
          </span>
          <h3 className="font-cinzel text-lg sm:text-xl font-bold text-[#EDEAE3] mt-0.5">
            {activeMood.label}
          </h3>
          <p className="text-xs text-[#77777F] mt-1">{activeMood.description}</p>
        </div>
        <Link
          href="/discover"
          className="text-xs text-[#C5A46D] hover:underline font-mono shrink-0 pt-1"
        >
          Browse Full Catalogue →
        </Link>
      </div>

      {/* Media Results Grid */}
      <section className="space-y-8">
        {loading && page === 1 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4 animate-pulse">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="aspect-[2/3] rounded-2xl bg-[#17171B] border border-white/5" />
            ))}
          </div>
        ) : items.length > 0 ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {items.map((media) => (
                <div key={media.id} className="space-y-2">
                  <MediaPosterCard media={media} />
                  <div className="px-1 text-[11px] text-[#77777F] flex items-center justify-between">
                    <span>{media.releaseYear}</span>
                    <span className="capitalize">{media.type}</span>
                  </div>
                </div>
              ))}
            </div>

            {hasMore && (
              <div className="pt-8 text-center">
                <button
                  onClick={() => setPage((prev) => prev + 1)}
                  disabled={loading}
                  className="px-8 py-3.5 rounded-xl bg-[#17171B] hover:bg-[#222228] border border-white/10 text-xs font-semibold uppercase tracking-wider text-[#EDEAE3] transition-all cursor-pointer disabled:opacity-50 inline-flex items-center gap-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-[#C5A46D]" />
                      <span>Retrieving Titles...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4 text-[#C5A46D]" />
                      <span>Load More {activeMood.label}</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-2xl border border-white/8 bg-[#17171B]/60 p-12 text-center text-sm text-[#77777F] space-y-3">
            <p>No titles currently matched this mood with the active exclusion filters.</p>
            {excludeWatched && (
              <button
                onClick={() => setExcludeWatched(false)}
                className="text-xs text-[#C5A46D] hover:underline block mx-auto cursor-pointer"
              >
                Disable &ldquo;Exclude Watched&rdquo; to include titles you already rated
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
