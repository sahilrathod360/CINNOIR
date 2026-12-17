"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import MediaImage from "@/components/media/MediaImage";
import {
  Sparkles,
  Search,
  SlidersHorizontal,
  Film,
  Tv,
  Check,
  Bookmark,
  ThumbsUp,
  ThumbsDown,
  Shuffle,
  Star,
  X,
  RotateCcw,
  Loader2,
  Plus,
  ChevronDown,
  ChevronUp,
  EyeOff,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { RecommendationResult } from "@/services/findMyTypeEngine";
import {
  MOVIE_GENRES,
  TV_GENRES,
  CATALOG_LANGUAGES,
  CATALOG_COUNTRIES,
} from "@/services/mediaFilters";
import { MediaItem, RecommendationFeedbackType } from "@/types";

const ASK_EXAMPLES = [
  "Korean psychological thrillers with shocking endings",
  "Fast-paced revenge movies",
  "Emotional mystery TV shows",
  "Dark crime dramas with morally complex characters",
];

const FIND_MY_TYPE_CACHE_TTL = 10 * 60 * 1000;
const findMyTypeBatchCache = new Map<
  string,
  { results: RecommendationResult[]; page: number; totalPages: number; cachedAt: number }
>();

function invalidateFindMyTypeCacheForUser(userId?: string) {
  const prefix = `${userId || "guest"}|`;
  for (const key of findMyTypeBatchCache.keys()) {
    if (key.startsWith(prefix)) findMyTypeBatchCache.delete(key);
  }
}

const QUICK_MOODS = [
  { id: "noir", label: "Midnight Noir", movieGenres: [80, 53], tvGenres: [80, 9648] },
  { id: "crime", label: "Visceral Crime", movieGenres: [80, 18], tvGenres: [80, 18] },
  { id: "scifi", label: "Philosophical Sci-Fi", movieGenres: [878, 18], tvGenres: [10765, 18] },
  { id: "horror", label: "Atmospheric Dread", movieGenres: [27, 9648], tvGenres: [9648, 10765] },
  { id: "drama", label: "Intimate Drama", movieGenres: [18], tvGenres: [18] },
];

export default function FindMyTypePage() {
  const viewer = useCinnoirStore(state => state.currentUser?.id);
  return <DiscoverySession key={viewer ?? "guest"} />;
}

function DiscoverySession() {
  const accountId = useCinnoirStore((state) => state.currentUser?.id ?? null);
  return <FindMyTypeSession key={accountId ?? "guest"} accountId={accountId} />;
}

function FindMyTypeSession({ accountId }: { accountId: string | null }) {
  const {
    currentUser,
    userProfile,
    userRatings,
    watchlist,
    watchedMediaIds,
    trackedMovies,
    trackedShows,
    reviews,
    letterboxdImport,
    tasteAnchors,
    addTasteAnchor,
    removeTasteAnchor,
    recommendationFeedback,
    recordRecommendationFeedback,
    setWatchlistStatus,
    setRating,
    addReview,
    cacheMedia,
    showToast,
  } = useCinnoirStore();

  const [mediaType, setMediaType] = useState<"movie" | "tv">("movie");
  const [naturalQuery, setNaturalQuery] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState("all");
  const [selectedCountry, setSelectedCountry] = useState("all");
  const [selectedGenreIds, setSelectedGenreIds] = useState<number[]>([]);
  const [yearMin, setYearMin] = useState<string>("");
  const [yearMax, setYearMax] = useState<string>("");
  const [minRating, setMinRating] = useState<number>(6.8);
  const [hiddenGemsOnly, setHiddenGemsOnly] = useState(false);
  const [runtimeCategory, setRuntimeCategory] = useState<"any" | "short" | "medium" | "long">("any");
  const [rewatchMode, setRewatchMode] = useState(false);

  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [activeMoodId, setActiveMoodId] = useState<string | null>(null);
  const [results, setResults] = useState<RecommendationResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [expandedCardIds, setExpandedCardIds] = useState<Record<string, boolean>>({});
  const [surprisePick, setSurprisePick] = useState<RecommendationResult | null>(null);

  // Anchor input inside Filters
  const [newAnchorTitle, setNewAnchorTitle] = useState("");

  // Optional Rating / Review recovery modal after marking Watched
  const [watchedModalItem, setWatchedModalItem] = useState<MediaItem | null>(null);
  const [recoveryRating, setRecoveryRating] = useState<number>(4);
  const [recoveryReview, setRecoveryReview] = useState<string>("");
  const [isSavingRecovery, setIsSavingRecovery] = useState(false);

  const [serverWatchedCount, setServerWatchedCount] = useState<number | null>(null);

  useEffect(() => {
    if (!accountId) return;
    const controller = new AbortController();
    fetch("/api/user/taste-dna", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!controller.signal.aborted && typeof d?.tasteDna?.evidence?.watchedCount === "number") {
          setServerWatchedCount(d.tasteDna.evidence.watchedCount);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [accountId]);

  const currentGenres = useMemo(
    () => (mediaType === "movie" ? MOVIE_GENRES : TV_GENRES),
    [mediaType]
  );

  const buildViewingHistoryPayload = useCallback(() => {
    const ratingsArray = Object.entries(userRatings).map(([id, r]) => ({
      mediaId: id,
      mediaType: (id.includes("tv") ? "tv" : "movie") as "movie" | "tv",
      rating: r.rating,
    }));

    const reviewsArray = reviews.map((rev) => ({
      mediaId: rev.mediaId,
      mediaType: rev.mediaType,
      rating: rev.rating,
      reviewText: rev.reviewText,
    }));

    const trackerArray = [
      ...Object.entries(trackedMovies).map(([id, m]) => ({
        mediaId: id,
        mediaType: "movie" as const,
        isWatched: m.isWatched,
      })),
      ...Object.entries(trackedShows).map(([id, s]) => ({
        mediaId: id,
        mediaType: "tv" as const,
        isWatched: s.status === "completed",
      })),
    ];

    const watchlistArray = Object.entries(watchlist).map(([id, w]) => ({
      mediaId: id,
      mediaType: (id.includes("tv") ? "tv" : "movie") as "movie" | "tv",
      status: w.status,
    }));

    const feedbackAlreadyWatched = Object.entries(recommendationFeedback)
      .filter(([, f]) => f === "watched")
      .map(([key]) => key);

    return {
      ratings: ratingsArray,
      tracker: trackerArray,
      watchlist: watchlistArray,
      reviews: reviewsArray,
      watchedMediaIds: Object.keys(watchedMediaIds).filter((id) => watchedMediaIds[id]),
      letterboxdWatched: letterboxdImport?.items || [],
      feedbackAlreadyWatched,
    };
  }, [userRatings, trackedMovies, trackedShows, watchlist, reviews, watchedMediaIds, letterboxdImport, recommendationFeedback]);

  const buildTastePayload = useCallback(() => {
    const feedbackLovedIds: string[] = [];
    const feedbackInterestedIds: string[] = [];
    const feedbackNotMyTypeIds: string[] = [];

    Object.entries(recommendationFeedback).forEach(([id, f]) => {
      if (f === "loved") feedbackLovedIds.push(id);
      else if (f === "interested") feedbackInterestedIds.push(id);
      else if (f === "not_for_me") feedbackNotMyTypeIds.push(id);
    });

    const anchorList = tasteAnchors
      .filter((a) => !a.mediaType || a.mediaType === mediaType)
      .map((a) => ({
        title: a.title,
        type: a.mediaType || mediaType,
        reason: a.notes,
      }));

    return {
      primaryGenres: userProfile.favoriteGenres || [],
      secondaryGenres: [],
      avoidedGenres: [],
      favoriteThemes: [],
      preferredStorytellingTraits: [],
      avoidedTropes: [],
      tasteAnchors: anchorList,
      feedbackLovedIds,
      feedbackInterestedIds,
      feedbackNotMyTypeIds,
    };
  }, [recommendationFeedback, tasteAnchors, mediaType, userProfile.favoriteGenres]);

  const abortRef = useRef<AbortController | null>(null);
  const scheduled = useRef<number | undefined>(undefined);

  const fetchRecommendations = useCallback(
    async (targetPage: number = 1, overrideQuery?: string, forceRefresh: boolean = false) => {
      window.clearTimeout(scheduled.current);
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;

      const queryText =
        (overrideQuery !== undefined ? overrideQuery : naturalQuery).trim();
      const cacheKey = [
        accountId || "guest",
        mediaType,
        activeMoodId || "",
        selectedLanguage,
        selectedCountry,
        selectedGenreIds.join(","),
        yearMin,
        yearMax,
        minRating,
        hiddenGemsOnly,
        runtimeCategory,
        rewatchMode,
        queryText,
        targetPage,
      ].join("|");

      const cached = !accountId && !forceRefresh && !rewatchMode ? findMyTypeBatchCache.get(cacheKey) : undefined;
      if (cached && Date.now() - cached.cachedAt < FIND_MY_TYPE_CACHE_TTL) {
        const filteredCached = rewatchMode
          ? cached.results
          : cached.results.filter(
              (r) =>
                !watchedMediaIds[r.media.id] &&
                !userRatings[r.media.id] &&
                recommendationFeedback[r.media.id] !== "watched" &&
                recommendationFeedback[r.media.id] !== "not_for_me"
            );
        setResults(filteredCached);
        setPage(cached.page);
        setTotalPages(cached.totalPages);
        setLoading(false);
        setLoadError(null);
        return;
      }

      setLoading(true);
      setLoadError(null);

      try {
        const res = await fetch("/api/media/find-my-type", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
          body: JSON.stringify({
            accountId,
            mediaType,
            language: selectedLanguage !== "all" ? selectedLanguage : undefined,
            country: selectedCountry !== "all" ? selectedCountry : undefined,
            genreIds: selectedGenreIds.length > 0 ? selectedGenreIds : undefined,
            yearMin: yearMin ? Number(yearMin) : undefined,
            yearMax: yearMax ? Number(yearMax) : undefined,
            minRating,
            hiddenGemsOnly,
            runtimeCategory,
            naturalQuery: queryText || undefined,
            mood: activeMoodId || undefined,
            rewatchMode,
            page: targetPage,
            viewingHistory: buildViewingHistoryPayload(),
            tasteIntelligence: buildTastePayload(),
          }),
        });

        if (!res.ok) {
          throw new Error(`Request failed (${res.status})`);
        }
        const data = await res.json();
        if (!controller.signal.aborted) {
          const nextResults = Array.isArray(data.results) ? data.results : [];
          const nextPage = data.page || targetPage;
          const nextTotal = data.totalPages || 1;
          if (!accountId && findMyTypeBatchCache.size >= 20) {
            const oldest = findMyTypeBatchCache.keys().next().value;
            if (oldest) findMyTypeBatchCache.delete(oldest);
          }
          if (!accountId && !rewatchMode) findMyTypeBatchCache.set(cacheKey, {
            results: nextResults,
            page: nextPage,
            totalPages: nextTotal,
            cachedAt: Date.now(),
          });
          setResults(nextResults);
          setPage(nextPage);
          setTotalPages(nextTotal);
        }
      } catch (err: unknown) {
        if (!controller.signal.aborted && !(err instanceof Error && err.name === "AbortError")) {
          setResults([]);
          setSurprisePick(null);
          setLoadError("Unable to load recommendations right now. Please try again.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [
      accountId,
      mediaType,
      selectedLanguage,
      selectedCountry,
      selectedGenreIds,
      yearMin,
      yearMax,
      minRating,
      hiddenGemsOnly,
      runtimeCategory,
      naturalQuery,
      rewatchMode,
      watchedMediaIds,
      userRatings,
      recommendationFeedback,
      buildViewingHistoryPayload,
      buildTastePayload,
    ]
  );

  useEffect(() => {
    // Wait until typing pauses. Explicit submissions cancel this pending request.
    scheduled.current = window.setTimeout(() => void fetchRecommendations(1), naturalQuery.trim() ? 350 : 0);
    return () => {
      window.clearTimeout(scheduled.current);
      abortRef.current?.abort();
    };
  }, [fetchRecommendations, naturalQuery]);

  // CRITICAL PHASE 1 FIX:
  // Marking a Movie or TV Show as Watched writes ONLY to user_library_items via setWatchlistStatus(id, "watched")
  // and NEVER calls setMovieWatched, trackShow, or /api/user/tracker, and NEVER redirects to /noirtracker.
  const handleMarkWatched = (item: MediaItem) => {
    cacheMedia(item);
    recordRecommendationFeedback(item.id, "watched");
    setWatchlistStatus(item.id, "watched");
    invalidateFindMyTypeCacheForUser(currentUser?.id);

    setResults((prev) => prev.filter((r) => r.media.id !== item.id));
    if (surprisePick?.media.id === item.id) {
      setSurprisePick(null);
    }

    setRecoveryRating(userRatings[item.id]?.rating || 4);
    setRecoveryReview("");
    setWatchedModalItem(item);
    setServerWatchedCount((c) => (typeof c === "number" ? c + 1 : c));

    showToast(
      "Marked as Watched",
      `${item.title} added to your watched library.`,
      "gold"
    );
  };

  const handleFeedback = (item: MediaItem, type: RecommendationFeedbackType) => {
    if (type === "watched") {
      handleMarkWatched(item);
      return;
    }

    cacheMedia(item);
    recordRecommendationFeedback(item.id, type);
    invalidateFindMyTypeCacheForUser(currentUser?.id);

    if (type === "interested") {
      setWatchlistStatus(item.id, "want_to_watch");
      showToast("Saved to Watchlist", `${item.title} added to your watchlist.`, "gold");
    } else if (type === "loved") {
      addTasteAnchor({
        title: item.title,
        mediaType: item.type,
        weight: 0.9,
        notes: "More like this",
      });
      showToast("Taste Updated", `More picks like ${item.title} will be prioritised.`, "gold");
    } else if (type === "not_for_me") {
      setResults((prev) => prev.filter((r) => r.media.id !== item.id));
      if (surprisePick?.media.id === item.id) {
        setSurprisePick(null);
      }
      showToast("Feedback Recorded", `We'll show fewer titles like ${item.title}.`, "default");
    }
  };

  const handleMoodSelect = (moodId: string) => {
    if (activeMoodId === moodId) {
      setActiveMoodId(null);
      setSelectedGenreIds([]);
      return;
    }
    const mood = QUICK_MOODS.find((m) => m.id === moodId);
    if (!mood) return;
    setActiveMoodId(moodId);
    setSelectedGenreIds(mediaType === "movie" ? mood.movieGenres : mood.tvGenres);
  };

  const handleSurpriseMe = () => {
    if (results.length === 0) return;
    const topPool = results.slice(0, Math.min(8, results.length));
    const pick = topPool[Math.floor(Math.random() * topPool.length)];
    setSurprisePick(pick);
  };

  const resetAllFilters = () => {
    setNaturalQuery("");
    setSelectedLanguage("all");
    setSelectedCountry("all");
    setSelectedGenreIds([]);
    setYearMin("");
    setYearMax("");
    setMinRating(6.8);
    setHiddenGemsOnly(false);
    setRuntimeCategory("any");
    setRewatchMode(false);
    setActiveMoodId(null);
  };

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; onRemove: () => void }> = [];
    selectedGenreIds.forEach((gid) => {
      const gName = currentGenres.find((g) => g.id === gid)?.name;
      if (gName) {
        chips.push({
          key: `genre-${gid}`,
          label: gName,
          onRemove: () => setSelectedGenreIds((prev) => prev.filter((id) => id !== gid)),
        });
      }
    });
    if (selectedLanguage !== "all") {
      const langLabel =
        CATALOG_LANGUAGES.find((l) => l.code === selectedLanguage)?.name || selectedLanguage;
      chips.push({
        key: "lang",
        label: langLabel,
        onRemove: () => setSelectedLanguage("all"),
      });
    }
    if (selectedCountry !== "all") {
      const cLabel =
        CATALOG_COUNTRIES.find((c) => c.code === selectedCountry)?.name || selectedCountry;
      chips.push({
        key: "country",
        label: cLabel,
        onRemove: () => setSelectedCountry("all"),
      });
    }
    if (yearMin || yearMax) {
      chips.push({
        key: "years",
        label: `${yearMin || "1950"}–${yearMax || "Now"}`,
        onRemove: () => {
          setYearMin("");
          setYearMax("");
        },
      });
    }
    if (hiddenGemsOnly) {
      chips.push({
        key: "gems",
        label: "Hidden Gems",
        onRemove: () => setHiddenGemsOnly(false),
      });
    }
    if (rewatchMode) {
      chips.push({
        key: "rewatch",
        label: "Rewatch Mode",
        onRemove: () => setRewatchMode(false),
      });
    }
    return chips;
  }, [
    selectedGenreIds,
    currentGenres,
    selectedLanguage,
    selectedCountry,
    yearMin,
    yearMax,
    hiddenGemsOnly,
    rewatchMode,
  ]);

  const anchorInspired = useMemo(
    () => results.filter((r) => r.provenance === "similar_anchor").slice(0, 4),
    [results]
  );
  const pickedForYou = useMemo(() => {
    const anchorIds = new Set(anchorInspired.map((a) => a.media.id));
    return results.filter((r) => !anchorIds.has(r.media.id));
  }, [results, anchorInspired]);

  const renderCard = (rec: RecommendationResult) => {
    const item = rec.media;
    const isExpanded = Boolean(expandedCardIds[item.id]);
    const inWatchlist = Boolean(watchlist[item.id]);
    const href = `/${item.type === "tv" ? "tv" : "movie"}/${item.slug || item.id}`;

    return (
      <article
        key={item.id}
        className="group relative flex flex-col rounded-2xl bg-[#0E1013]/90 ring-1 ring-white/[0.08] hover:ring-white/20 overflow-hidden transition-all duration-200 hover:-translate-y-0.5"
      >
        <div className="flex gap-3.5 p-3.5">
          <Link
            href={href}
            prefetch={false}
            className="relative w-24 sm:w-28 aspect-[2/3] shrink-0 rounded-xl overflow-hidden bg-[#14171C] ring-1 ring-white/[0.08]"
          >
            <MediaImage
              src={item.posterUrl}
              alt={item.title}
              aspectRatio="poster"
              fill
              sizes="112px"
              className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105"
            />
          </Link>

          <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <Link
                  href={href}
                  prefetch={false}
                  className="text-base font-semibold text-[#F2EFE9] hover:text-white leading-snug line-clamp-2"
                >
                  {item.title}
                </Link>
                {item.communityRating > 0 && (
                  <span className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-[#F2EFE9] tabular-nums">
                    <Star className="w-3.5 h-3.5 text-[#C8A96E] fill-[#C8A96E]" />
                    {item.communityRating.toFixed(1)}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#969BA3]">
                <span className="tabular-nums">{item.releaseYear || "—"}</span>
                {item.genres.slice(0, 3).map((g) => (
                  <span
                    key={g}
                    className="px-2 py-0.5 rounded-full bg-white/[0.05] ring-1 ring-white/[0.07] text-[11px]"
                  >
                    {g}
                  </span>
                ))}
              </div>

              <p className="text-xs text-[#E4E5E7]/85 leading-relaxed">
                {rec.whyItMatches}
              </p>

              {isExpanded && item.synopsis && (
                <p className="text-xs text-[#92979E] leading-relaxed pt-1">
                  {item.synopsis}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() =>
                  setExpandedCardIds((p) => ({ ...p, [item.id]: !p[item.id] }))
                }
                className="text-[11px] text-[#92979E] hover:text-[#E4E5E7] inline-flex items-center gap-1 cursor-pointer"
              >
                {isExpanded ? (
                  <>
                    <span>Less</span>
                    <ChevronUp className="w-3 h-3" />
                  </>
                ) : (
                  <>
                    <span>Synopsis</span>
                    <ChevronDown className="w-3 h-3" />
                  </>
                )}
              </button>

              <Link
                href={href}
                className="text-[11px] font-medium text-[#E4E5E7] hover:underline"
              >
                Open details →
              </Link>
            </div>
          </div>
        </div>

        {/* Fine-tune actions */}
        <div className="px-3.5 py-2.5 bg-[#0C0D0F] border-t border-white/[0.06] flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleFeedback(item, "watched")}
            className="px-2.5 py-1.5 rounded-md bg-[#181A1E] hover:bg-[#791B24] text-[#E4E5E7] hover:text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Watched</span>
          </button>

          <button
            type="button"
            onClick={() => handleFeedback(item, "interested")}
            className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              inWatchlist
                ? "bg-[#791B24] text-white"
                : "bg-[#181A1E] hover:bg-[#24272B] text-[#E4E5E7]"
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{inWatchlist ? "Saved" : "Interested"}</span>
          </button>

          <button
            type="button"
            onClick={() => handleFeedback(item, "loved")}
            className="px-2.5 py-1.5 rounded-md bg-[#181A1E] hover:bg-[#24272B] text-[#92979E] hover:text-[#E4E5E7] text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer"
          >
            <ThumbsUp className="w-3.5 h-3.5" />
            <span>More like this</span>
          </button>

          <button
            type="button"
            onClick={() => handleFeedback(item, "not_for_me")}
            className="px-2.5 py-1.5 rounded-md bg-[#181A1E] hover:bg-[#24272B] text-[#92979E] hover:text-[#E4E5E7] text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ml-auto"
          >
            <ThumbsDown className="w-3.5 h-3.5" />
            <span>Not for me</span>
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-transparent text-[#F2EFE9] pb-20 lg:pb-12">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Compact Personalised Opening */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs text-[#92979E]">
              <Sparkles className="w-3.5 h-3.5 text-[#A62633]" />
              <span>Personalised Discovery</span>
              {serverWatchedCount !== null && serverWatchedCount > 0 && (
                <span>· {serverWatchedCount} watched titles excluded</span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#E4E5E7]">
              Find Your Next Watch
            </h1>
            <p className="text-sm text-[#92979E] max-w-xl">
              {userProfile.favoriteGenres?.length
                ? `Tuned to your ${userProfile.favoriteGenres.slice(0, 3).join(", ")} taste and past ratings.`
                : "Describe a mood, choose your filters, or explore picks shaped by your ratings."}
            </p>
          </div>

          {/* Movie / TV Switcher + Surprise Me */}
          <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
            <div className="inline-flex items-center p-1 rounded-lg bg-[#111214] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => {
                  setMediaType("movie");
                  setSelectedGenreIds([]);
                  setActiveMoodId(null);
                }}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  mediaType === "movie"
                    ? "bg-[#791B24] text-white"
                    : "text-[#92979E] hover:text-[#E4E5E7]"
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span>Movies</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMediaType("tv");
                  setSelectedGenreIds([]);
                  setActiveMoodId(null);
                }}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  mediaType === "tv"
                    ? "bg-[#791B24] text-white"
                    : "text-[#92979E] hover:text-[#E4E5E7]"
                }`}
              >
                <Tv className="w-3.5 h-3.5" />
                <span>TV Shows</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSurpriseMe}
              disabled={results.length === 0}
              className="px-3.5 py-2 rounded-lg bg-[#111214] hover:bg-[#1B1D21] border border-white/[0.08] text-xs font-medium text-[#E4E5E7] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 transition-colors"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#A62633]" />
              <span>Surprise Me</span>
            </button>
          </div>
        </header>

        {/* Ask CINNOIR + Filters Trigger */}
        <section className="space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchRecommendations(1);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#92979E] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={naturalQuery}
                onChange={(e) => setNaturalQuery(e.target.value)}
                placeholder="Ask CINNOIR (e.g., Korean psychological thrillers with shocking endings)..."
                className="w-full pl-10 pr-9 py-2.5 rounded-lg bg-[#111214] border border-white/[0.08] text-sm text-[#E4E5E7] placeholder:text-[#92979E]/60 focus:outline-none focus:border-white/25"
              />
              {naturalQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setNaturalQuery("");
                  }}
                  aria-label="Clear query"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 sm:flex-initial px-4 py-2.5 rounded-lg bg-[#791B24] hover:bg-[#8E202B] text-white text-xs font-semibold cursor-pointer transition-colors"
              >
                Ask CINNOIR
              </button>
              <button
                type="button"
                onClick={() => setIsFilterOpen(true)}
                className="px-3.5 py-2.5 rounded-lg bg-[#111214] hover:bg-[#1B1D21] border border-white/[0.08] text-xs font-medium text-[#E4E5E7] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#A62633]" />
                <span>Filters{activeFilterChips.length ? ` (${activeFilterChips.length})` : ""}</span>
              </button>
            </div>
          </form>

          {/* Example Prompts & Quick Moods */}
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleMoodSelect(m.id)}
                className={`px-2.5 py-1 rounded-md text-xs border transition-colors cursor-pointer ${
                  activeMoodId === m.id
                    ? "bg-[#791B24] border-[#A62633] text-white"
                    : "bg-[#111214] border-white/[0.06] text-[#92979E] hover:text-[#E4E5E7]"
                }`}
              >
                {m.label}
              </button>
            ))}
            <span className="text-[#92979E]/40 text-xs px-1 hidden sm:inline">|</span>
            {ASK_EXAMPLES.slice(0, 2).map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => {
                  setNaturalQuery(ex);
                }}
                className="hidden sm:inline-flex px-2.5 py-1 rounded-md bg-[#0C0D0F] border border-white/[0.05] text-xs text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
              >
                &ldquo;{ex}&rdquo;
              </button>
            ))}
          </div>

          {/* Active Removable Filter Chips */}
          {activeFilterChips.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {activeFilterChips.map((chip) => (
                <button
                  key={chip.key}
                  type="button"
                  onClick={chip.onRemove}
                  className="px-2.5 py-1 rounded-md bg-[#181A1E] border border-white/10 text-xs text-[#E4E5E7] inline-flex items-center gap-1.5 hover:border-white/25 cursor-pointer"
                >
                  <span>{chip.label}</span>
                  <X className="w-3 h-3 text-[#92979E]" />
                </button>
              ))}
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-2 py-1 text-xs text-[#92979E] hover:text-[#E4E5E7] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear all</span>
              </button>
            </div>
          )}
        </section>

        {/* Surprise Me Spotlight */}
        {surprisePick && (
          <section className="p-4 rounded-xl bg-[#111214] border border-[#A62633]/40 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#E4E5E7] inline-flex items-center gap-1.5">
                <Shuffle className="w-3.5 h-3.5 text-[#A62633]" />
                Surprise Pick
              </span>
              <button
                type="button"
                onClick={() => setSurprisePick(null)}
                className="text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderCard(surprisePick)}
          </section>
        )}

        {/* Main Results */}
        {loading ? (
          <div className="py-20 rounded-xl bg-[#111214] border border-white/[0.06] flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-[#A62633]" />
            <p className="text-xs text-[#92979E]">Finding titles that match your taste...</p>
          </div>
        ) : loadError ? (
          <div className="py-16 rounded-xl bg-[#111214] border border-white/[0.06] text-center space-y-3">
            <p className="text-sm text-[#E4E5E7]">{loadError}</p>
            <button
              type="button"
              onClick={() => fetchRecommendations(page)}
              className="px-4 py-2 rounded-lg bg-[#791B24] text-white text-xs font-medium cursor-pointer"
            >
              Try Again
            </button>
          </div>
        ) : results.length === 0 ? (
          <div className="py-16 px-4 rounded-xl bg-[#111214] border border-white/[0.06] text-center space-y-3">
            <EyeOff className="w-7 h-7 text-[#92979E]/50 mx-auto" />
            <h2 className="text-base font-semibold text-[#E4E5E7]">No matching titles found</h2>
            <p className="text-xs text-[#92979E] max-w-md mx-auto">
              All candidates matching this exact filter combination may already be in your watched library or excluded by minimum rating.
            </p>
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-4 py-2 rounded-lg bg-[#24272B] text-[#E4E5E7] text-xs font-medium cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {anchorInspired.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-base font-semibold text-[#E4E5E7]">
                  Because You Loved Your Favourites
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {anchorInspired.map(renderCard)}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#E4E5E7]">
                  {hiddenGemsOnly ? "Hidden Gems for You" : "Picked for You"}
                </h2>
                <span className="text-xs text-[#92979E]">{results.length} titles</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pickedForYou.map(renderCard)}
              </div>
            </section>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => fetchRecommendations(page - 1)}
                  className="px-3.5 py-2 rounded-lg bg-[#111214] border border-white/[0.08] text-xs text-[#E4E5E7] disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="text-xs text-[#92979E]">
                  Page {page} of {Math.min(totalPages, 20)}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => fetchRecommendations(page + 1)}
                  className="px-3.5 py-2 rounded-lg bg-[#111214] border border-white/[0.08] text-xs text-[#E4E5E7] disabled:opacity-40 cursor-pointer"
                >
                  Load More
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filters Drawer (Desktop Side Panel / Mobile Bottom Sheet via Portal) */}
      {isFilterOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-end sm:items-stretch sm:justify-end"
            onClick={() => setIsFilterOpen(false)}
          >
          <div
            className="w-full sm:w-[420px] max-h-[88vh] sm:max-h-full bg-[#111214] border-t sm:border-t-0 sm:border-l border-white/10 rounded-t-2xl sm:rounded-none flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#E4E5E7]">Refine Discovery</h2>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                aria-label="Close filters"
                className="p-1.5 rounded-lg text-[#92979E] hover:text-[#E4E5E7] hover:bg-[#181A1E] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5 overflow-y-auto flex-1">
              {/* Genres (Strict AND) */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-[#E4E5E7] block">
                  Genres (must match all selected)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {currentGenres.map((g) => {
                    const active = selectedGenreIds.includes(g.id);
                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() =>
                          setSelectedGenreIds((prev) =>
                            active ? prev.filter((id) => id !== g.id) : [...prev, g.id]
                          )
                        }
                        className={`px-2.5 py-1 rounded-md text-xs border cursor-pointer transition-colors ${
                          active
                            ? "bg-[#791B24] border-[#A62633] text-white"
                            : "bg-[#08090A] border-white/[0.06] text-[#92979E] hover:text-[#E4E5E7]"
                        }`}
                      >
                        {g.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Language & Country */}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#E4E5E7] block">Language</label>
                  <select
                    value={selectedLanguage}
                    onChange={(e) => setSelectedLanguage(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7]"
                  >
                    <option value="all">Any Language</option>
                    {CATALOG_LANGUAGES.filter((l) => l.code !== "all").map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#E4E5E7] block">Country</label>
                  <select
                    value={selectedCountry}
                    onChange={(e) => setSelectedCountry(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7]"
                  >
                    <option value="all">Any Country</option>
                    {CATALOG_COUNTRIES.filter((c) => c.code !== "all").map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Release Years & Min Rating */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#E4E5E7] block">From Year</label>
                  <input
                    type="number"
                    placeholder="1980"
                    value={yearMin}
                    onChange={(e) => setYearMin(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#E4E5E7] block">To Year</label>
                  <input
                    type="number"
                    placeholder="2026"
                    value={yearMax}
                    onChange={(e) => setYearMax(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#E4E5E7] block">Min Rating</label>
                  <select
                    value={minRating}
                    onChange={(e) => setMinRating(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7]"
                  >
                    <option value={6.0}>6.0+</option>
                    <option value={6.8}>6.8+</option>
                    <option value={7.5}>7.5+</option>
                    <option value={8.0}>8.0+</option>
                  </select>
                </div>
              </div>

              {/* Runtime */}
              {mediaType === "movie" && (
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#E4E5E7] block">Runtime</label>
                  <select
                    value={runtimeCategory}
                    onChange={(e) => setRuntimeCategory(e.target.value as typeof runtimeCategory)}
                    className="w-full px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7]"
                  >
                    <option value="any">Any Runtime</option>
                    <option value="short">Under 100 mins</option>
                    <option value="medium">100–140 mins</option>
                    <option value="long">Over 140 mins</option>
                  </select>
                </div>
              )}

              {/* Toggles */}
              <div className="space-y-2.5">
                <label className="flex items-center justify-between p-3 rounded-lg bg-[#08090A] border border-white/[0.06] cursor-pointer">
                  <span className="text-xs text-[#E4E5E7]">Hidden Gems only</span>
                  <input
                    type="checkbox"
                    checked={hiddenGemsOnly}
                    onChange={(e) => setHiddenGemsOnly(e.target.checked)}
                    className="accent-[#A62633]"
                  />
                </label>
                <label className="flex items-center justify-between p-3 rounded-lg bg-[#08090A] border border-white/[0.06] cursor-pointer">
                  <span className="text-xs text-[#E4E5E7]">Rewatch Mode (include watched)</span>
                  <input
                    type="checkbox"
                    checked={rewatchMode}
                    onChange={(e) => setRewatchMode(e.target.checked)}
                    className="accent-[#A62633]"
                  />
                </label>
              </div>

              {/* Taste Anchors */}
              <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                <label className="text-xs font-medium text-[#E4E5E7] block">
                  Taste Anchors (Because You Loved)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newAnchorTitle}
                    onChange={(e) => setNewAnchorTitle(e.target.value)}
                    placeholder="Add a title you loved..."
                    className="flex-1 px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newAnchorTitle.trim()) return;
                      addTasteAnchor({ title: newAnchorTitle.trim(), mediaType, weight: 0.9 });
                      setNewAnchorTitle("");
                    }}
                    className="px-3 py-2 rounded-lg bg-[#24272B] text-[#E4E5E7] text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
                {tasteAnchors.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {tasteAnchors.map((a) => (
                      <span
                        key={`${a.title}-${a.mediaType}`}
                        className="px-2 py-1 rounded bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7] inline-flex items-center gap-1.5"
                      >
                        <span>{a.title}</span>
                        <button
                          type="button"
                          onClick={() => removeTasteAnchor(a.title)}
                          className="text-[#92979E] hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-white/[0.08] flex items-center gap-2.5">
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-4 py-2.5 rounded-lg bg-[#181A1E] text-[#92979E] hover:text-[#E4E5E7] text-xs font-medium cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsFilterOpen(false);
                  fetchRecommendations(1);
                }}
                className="flex-1 py-2.5 rounded-lg bg-[#791B24] hover:bg-[#8E202B] text-white text-xs font-semibold cursor-pointer"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}

      {/* Optional Post-Watched Rating & Review Modal */}
      {watchedModalItem &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setWatchedModalItem(null)}
          >
          <div
            className="w-full max-w-md rounded-xl bg-[#111214] border border-white/10 p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs text-[#92979E]">Saved to your watched library</p>
                <h3 className="text-base font-semibold text-[#E4E5E7]">
                  Rate {watchedModalItem.title}?
                </h3>
                {watchedModalItem.type === "tv" && (
                  <p className="text-[11px] text-[#92979E] mt-0.5">
                    Saved without creating NOIRTRACKER episode records.
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setWatchedModalItem(null)}
                aria-label="Close"
                className="text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRecoveryRating(star)}
                  className="p-1.5 rounded-lg bg-[#08090A] border border-white/[0.06] cursor-pointer"
                >
                  <Star
                    className={`w-5 h-5 ${
                      star <= recoveryRating
                        ? "text-[#A62633] fill-[#A62633]"
                        : "text-[#92979E]/40"
                    }`}
                  />
                </button>
              ))}
            </div>

            <textarea
              rows={3}
              value={recoveryReview}
              onChange={(e) => setRecoveryReview(e.target.value)}
              placeholder="Optional short note or review..."
              className="w-full p-3 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7] placeholder:text-[#92979E]/50 focus:outline-none focus:border-white/20"
            />

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setWatchedModalItem(null)}
                className="px-3.5 py-2 rounded-lg text-xs text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
              >
                Skip
              </button>
              <button
                type="button"
                disabled={isSavingRecovery}
                onClick={async () => {
                  setIsSavingRecovery(true);
                  try {
                    setRating(watchedModalItem.id, recoveryRating as 1 | 2 | 3 | 4 | 5);
                    if (recoveryReview.trim().length >= 3) {
                      await addReview({
                        mediaId: watchedModalItem.id,
                        mediaTitle: watchedModalItem.title,
                        mediaType: watchedModalItem.type,
                        mediaPoster: watchedModalItem.posterUrl,
                        mediaYear: watchedModalItem.releaseYear,
                        authorName: userProfile.displayName || "Curator",
                        authorUsername: userProfile.username || "curator",
                        authorAvatar: userProfile.avatarUrl || "",
                        rating: recoveryRating as 1 | 2 | 3 | 4 | 5,
                        reviewText: recoveryReview.trim(),
                        containsSpoilers: false,
                      });
                    }
                    showToast("Rating Saved", `${watchedModalItem.title} rated ${recoveryRating}★.`, "gold");
                    setWatchedModalItem(null);
                  } finally {
                    setIsSavingRecovery(false);
                  }
                }}
                className="px-4 py-2 rounded-lg bg-[#791B24] hover:bg-[#8E202B] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {isSavingRecovery ? "Saving..." : "Save Rating"}
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
}
