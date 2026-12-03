"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Sparkles,
  Film,
  Tv,
  Star,
  Search,
  Filter,
  SlidersHorizontal,
  Upload,
  Anchor,
  CheckCircle2,
  Clock,
  Eye,
  Bookmark,
  ThumbsDown,
  Heart,
  RefreshCw,
  X,
  AlertCircle,
  FileArchive,
  FileSpreadsheet,
  Globe,
  ChevronDown,
  Info,
  Layers,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import {
  CATALOG_LANGUAGES,
  CATALOG_COUNTRIES,
  MOVIE_GENRES,
  TV_GENRES,
  FindMyTypeFilters,
} from "@/services/mediaFilters";
import { RecommendationResult, FindMyTypeResponse } from "@/services/findMyTypeEngine";
import { LetterboxdImportPreview } from "@/services/letterboxdImport";
import { TasteAnchorItem, RecommendationFeedbackType, MediaItem } from "@/types";
import MediaImage from "@/components/media/MediaImage";

const QUERY_PRESETS = [
  "High-tension psychological thrillers with slow-burn dread and moral ambiguity",
  "Atmospheric neo-noir in rain-slicked cities with existential detective themes",
  "Cerebral sci-fi puzzle boxes with non-linear timelines and time paradoxes",
  "Grim Scandinavian or European crime mysteries with unrelenting winter realism",
  "Visceral revenge sagas with intense emotional stakes and razor-sharp pacing",
  "Intricate corporate conspiracies and mind games with sharp, cynical dialogue",
];

export default function FindMyTypePage() {
  const {
    userRatings,
    watchlist,
    trackedMovies,
    trackedShows,
    reviews,
    letterboxdImport,
    commitLetterboxdImport,
    clearLetterboxdImport,
    tasteAnchors,
    addTasteAnchor,
    removeTasteAnchor,
    recommendationFeedback,
    recordRecommendationFeedback,
    setWatchlistStatus,
    setMovieWatched,
    setRating,
    addReview,
    trackShow,
    cacheMedia,
    showToast,
  } = useCinnoirStore();

  // Mode: Movie vs TV (Strict Separation)
  const [mediaType, setMediaType] = useState<"movie" | "tv">("movie");

  // Filters State
  const [naturalQuery, setNaturalQuery] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState("all");
  const [selectedCountry, setSelectedCountry] = useState("all");
  const [selectedGenreId, setSelectedGenreId] = useState<number | undefined>(undefined);
  const [minRating, setMinRating] = useState<number | undefined>(undefined);
  const [maxRating, setMaxRating] = useState<number | undefined>(undefined);
  const [runtimeCategory, setRuntimeCategory] = useState<"any" | "short" | "standard" | "epic">("any");
  const [yearMin, setYearMin] = useState<number | undefined>(undefined);
  const [yearMax, setYearMax] = useState<number | undefined>(undefined);
  const [hiddenGemsOnly, setHiddenGemsOnly] = useState(false);
  const [rewatchMode, setRewatchMode] = useState(false);
  const [page, setPage] = useState(1);

  // Results State
  const [results, setResults] = useState<RecommendationResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [responseStats, setResponseStats] = useState<{
    candidatesRetrieved: number;
    watchedExcluded: number;
    finalReturned: number;
  } | null>(null);
  const [detectedIntent, setDetectedIntent] = useState<any>(null);
  const shownIdsRef = useRef<Set<string>>(new Set());

  // Modals
  const [isLetterboxdModalOpen, setIsLetterboxdModalOpen] = useState(false);
  const [isAnchorsModalOpen, setIsAnchorsModalOpen] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Letterboxd Upload State
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadPreview, setUploadPreview] = useState<LetterboxdImportPreview | null>(null);
  const [parsedRawData, setParsedRawData] = useState<any>(null);

  // New Anchor Input State
  const [newAnchorTitle, setNewAnchorTitle] = useState("");
  const [newAnchorYear, setNewAnchorYear] = useState<number | "">("");
  const [newAnchorType, setNewAnchorType] = useState<"movie" | "tv">("movie");
  const [newAnchorWeight, setNewAnchorWeight] = useState(1.0);
  const [newAnchorNotes, setNewAnchorNotes] = useState("");

  // Already-Watched Recovery Modal State
  const [watchedRecoveryItem, setWatchedRecoveryItem] = useState<MediaItem | null>(null);
  const [recoveryRating, setRecoveryRating] = useState<number>(4);
  const [recoveryReview, setRecoveryReview] = useState<string>("");
  const [isSavingRecovery, setIsSavingRecovery] = useState(false);

  const [serverWatchedCount, setServerWatchedCount] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/user/taste-dna")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (typeof d?.tasteDna?.evidence?.watchedCount === "number") {
          setServerWatchedCount(d.tasteDna.evidence.watchedCount);
        }
      })
      .catch(() => {});
  }, []);

  // Aggregate deduplicated watched count (preferring exact server-side Supabase library count when signed in)
  const totalExcludedCount = useMemo(() => {
    const uniqueWatched = new Set<string>();
    const normalizeKey = (id: string) => {
      const m = id.match(/\d+/);
      return m ? m[0] : id.toLowerCase();
    };
    Object.keys(userRatings).forEach((id) => uniqueWatched.add(normalizeKey(id)));
    Object.entries(trackedMovies).forEach(([id, rec]) => {
      if (rec?.isWatched) uniqueWatched.add(normalizeKey(id));
    });
    Object.entries(trackedShows).forEach(([id, rec]) => {
      if (rec?.status === "completed") uniqueWatched.add(normalizeKey(id));
    });
    if (letterboxdImport?.items) {
      letterboxdImport.items.forEach((it) => {
        if ((typeof it.rating === "number" && it.rating > 0) || Boolean(it.watchedDate)) {
          uniqueWatched.add(
            it.tmdbId ? String(it.tmdbId) : `${it.title.toLowerCase()}:${it.year || ""}`
          );
        }
      });
    }
    Object.entries(recommendationFeedback).forEach(([id, f]) => {
      if (f === "watched") uniqueWatched.add(normalizeKey(id));
    });
    return serverWatchedCount !== null
      ? Math.max(serverWatchedCount, uniqueWatched.size)
      : uniqueWatched.size;
  }, [serverWatchedCount, userRatings, trackedMovies, trackedShows, letterboxdImport, recommendationFeedback]);

  // Available genres depending on mediaType
  const currentGenres = useMemo(() => {
    return mediaType === "movie" ? MOVIE_GENRES : TV_GENRES;
  }, [mediaType]);

  // Construct Viewing History for engine call
  const buildViewingHistory = useCallback(() => {
    const ratingsArray = Object.entries(userRatings).map(([mediaId, r]) => ({
      mediaId,
      rating: r.rating,
      ratedAt: r.ratedAt,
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
      status: w.status,
    }));

    const reviewsArray = reviews.map((r) => ({
      mediaId: r.mediaId,
      rating: r.rating,
      content: r.reviewText,
    }));

    const letterboxdArray = letterboxdImport?.items || [];

    const feedbackAlreadyWatched = Object.entries(recommendationFeedback)
      .filter(([_, f]) => f === "watched")
      .map(([key]) => key);

    return {
      ratings: ratingsArray,
      tracker: trackerArray,
      watchlist: watchlistArray,
      reviews: reviewsArray,
      letterboxdWatched: letterboxdArray,
      feedbackAlreadyWatched,
    };
  }, [userRatings, trackedMovies, trackedShows, watchlist, reviews, letterboxdImport, recommendationFeedback]);

  // Fetch Recommendations Function (AbortController prevents stale responses on rapid filter changes)
  const abortRef = useRef<AbortController | null>(null);
  const fetchRecommendations = useCallback(
    async (targetPage = 1) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setErrorMessage(null);

      try {
        const viewingHistory = buildViewingHistory();

        // Only pass explicit user anchors and feedback; server loads real Supabase taste signals
        const tasteIntelligence = {
          tasteAnchors: tasteAnchors.map((a) => ({
            tmdbId: a.tmdbId,
            title: a.title,
            year: a.year,
            mediaType: a.mediaType,
            weight: a.weight,
            notes: a.notes,
          })),
          feedbackLovedIds: Object.entries(recommendationFeedback)
            .filter(([_, f]) => f === "loved")
            .map(([k]) => k),
          feedbackInterestedIds: Object.entries(recommendationFeedback)
            .filter(([_, f]) => f === "interested")
            .map(([k]) => k),
          feedbackNotMyTypeIds: Object.entries(recommendationFeedback)
            .filter(([_, f]) => f === "not_for_me")
            .map(([k]) => k),
        };

        if (targetPage === 1) {
          shownIdsRef.current.clear();
        }
        const excludeIdsList = targetPage > 1 ? Array.from(shownIdsRef.current) : undefined;

        const payload: {
          filters: FindMyTypeFilters;
          viewingHistory: any;
          tasteIntelligence: any;
        } = {
          filters: {
            mediaType,
            language: selectedLanguage !== "all" ? selectedLanguage : undefined,
            country: selectedCountry !== "all" ? selectedCountry : undefined,
            genreId: selectedGenreId,
            yearMin: yearMin ? Number(yearMin) : undefined,
            yearMax: yearMax ? Number(yearMax) : undefined,
            minRating: minRating ? Number(minRating) : undefined,
            maxRating: maxRating ? Number(maxRating) : undefined,
            runtimeCategory,
            hiddenGemsOnly,
            rewatchMode,
            naturalQuery: naturalQuery.trim() || undefined,
            excludeIds: excludeIdsList,
            page: targetPage,
          },
          viewingHistory,
          tasteIntelligence,
        };

        const res = await fetch("/api/media/find-my-type", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            ...payload.filters,
            viewingHistory: payload.viewingHistory,
            tasteIntelligence: payload.tasteIntelligence,
          }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || `HTTP ${res.status}: Failed to generate recommendations`);
        }

        const data: FindMyTypeResponse = await res.json();
        if (controller.signal.aborted) return;
        const incoming = data.results || [];
        for (const r of incoming) {
          if (r?.media?.id) shownIdsRef.current.add(r.media.id);
        }
        setResults(incoming);
        setResponseStats(data.stats || null);
        setDetectedIntent(data.detectedIntent || null);
        setPage(data.page || targetPage);
      } catch (err: unknown) {
        if (controller.signal.aborted) return;
        const msg = err instanceof Error ? err.message : "Error querying Find My Type engine";
        setErrorMessage(msg);
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    },
    [
      mediaType,
      selectedLanguage,
      selectedCountry,
      selectedGenreId,
      yearMin,
      yearMax,
      minRating,
      maxRating,
      runtimeCategory,
      hiddenGemsOnly,
      rewatchMode,
      naturalQuery,
      tasteAnchors,
      recommendationFeedback,
      buildViewingHistory,
    ]
  );

  // Initial load and reactive query refresh when any filter changes
  useEffect(() => {
    fetchRecommendations(1);
  }, [
    mediaType,
    selectedLanguage,
    selectedCountry,
    selectedGenreId,
    minRating,
    maxRating,
    runtimeCategory,
    yearMin,
    yearMax,
    hiddenGemsOnly,
    rewatchMode,
  ]);

  // Handle Letterboxd File Upload
  const handleLetterboxdFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadFile(file);
    setIsUploading(true);
    setUploadPreview(null);
    setParsedRawData(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/user/import-letterboxd", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to process Letterboxd archive.");
      }

      const data = await res.json();
      setUploadPreview(data.preview);
      setParsedRawData(data.parsedData);
      showToast("Archive Processed", "Review extracted records before committing to your vault.", "gold");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to upload Letterboxd file.";
      showToast("Import Error", msg, "crimson");
    } finally {
      setIsUploading(false);
    }
  };

  // Commit Letterboxd Import to Zustand
  const handleCommitLetterboxd = () => {
    if (!uploadPreview || !parsedRawData) return;

    // Aggregate unique items
    const itemsMap = new Map<string, any>();

    // From ratings
    if (Array.isArray(parsedRawData.ratings)) {
      for (const r of parsedRawData.ratings) {
        const key = `${r.name.toLowerCase()}::${r.year || ""}`;
        itemsMap.set(key, {
          title: r.name,
          year: r.year,
          rating: r.rating,
          mediaType: "movie",
        });
      }
    }

    // From watched
    if (Array.isArray(parsedRawData.watched)) {
      for (const w of parsedRawData.watched) {
        const key = `${w.name.toLowerCase()}::${w.year || ""}`;
        if (!itemsMap.has(key)) {
          itemsMap.set(key, {
            title: w.name,
            year: w.year,
            watchedDate: w.date,
            mediaType: "movie",
          });
        }
      }
    }

    // From diary
    if (Array.isArray(parsedRawData.diary)) {
      for (const d of parsedRawData.diary) {
        const key = `${d.name.toLowerCase()}::${d.year || ""}`;
        const existing = itemsMap.get(key) || { title: d.name, year: d.year, mediaType: "movie" };
        existing.watchedDate = d.watchedDate || existing.watchedDate;
        existing.rating = d.rating || existing.rating;
        itemsMap.set(key, existing);
      }
    }

    // Auto-calibrate Profile Top 4 Favorites as Taste Anchors
    if (Array.isArray(parsedRawData.favoriteFilms)) {
      for (const fav of parsedRawData.favoriteFilms) {
        if (fav.name) {
          addTasteAnchor({
            title: fav.name,
            year: fav.year,
            mediaType: "movie",
            weight: 1.0,
            notes: "Letterboxd Profile Top 4 Favorite",
          });
        }
      }
    }

    commitLetterboxdImport({
      importedAt: new Date().toISOString(),
      ratingsCount: uploadPreview.counts.ratings,
      watchedCount: uploadPreview.counts.watched,
      diaryCount: uploadPreview.counts.diary,
      watchlistCount: uploadPreview.counts.watchlist,
      items: Array.from(itemsMap.values()),
    });

    setIsLetterboxdModalOpen(false);
    setUploadFile(null);
    setUploadPreview(null);
    setParsedRawData(null);

    // Refresh recommendations with newly excluded titles
    fetchRecommendations(1);
  };

  // Handle Feedback
  const handleFeedback = (item: MediaItem, type: RecommendationFeedbackType) => {
    const key = `tmdb:${item.type}:${item.id}`;
    recordRecommendationFeedback(key, type);

    if (type === "interested") {
      setWatchlistStatus(item.id, "want_to_watch");
    } else if (type === "watched") {
      cacheMedia(item);
      if (item.type === "movie") {
        setMovieWatched(item.id, true);
      } else {
        trackShow(item.id, "completed");
      }
      // Remove from current displayed results immediately
      setResults((prev) => prev.filter((r) => r.media.id !== item.id));
      // Open compact rating/review recovery modal
      const existingRating = userRatings[item.id]?.rating;
      setRecoveryRating(existingRating || 4);
      setRecoveryReview("");
      setWatchedRecoveryItem(item);
    } else if (type === "not_for_me") {
      // Remove from current results
      setResults((prev) => prev.filter((r) => r.media.id !== item.id));
    }
  };

  // Add Taste Anchor
  const handleAddAnchor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAnchorTitle.trim()) return;

    addTasteAnchor({
      title: newAnchorTitle.trim(),
      year: newAnchorYear ? Number(newAnchorYear) : undefined,
      mediaType: newAnchorType,
      weight: newAnchorWeight,
      notes: newAnchorNotes.trim() || undefined,
    });

    setNewAnchorTitle("");
    setNewAnchorYear("");
    setNewAnchorNotes("");
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#EDEAE3] pt-6 pb-24 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* ========================================================= */}
        {/* HEADER & RADAR STATUS                                     */}
        {/* ========================================================= */}
        <div className="relative rounded-3xl bg-gradient-to-b from-[#17171B]/90 via-[#0E0E11]/90 to-[#09090B] border border-[#C5A46D]/20 p-6 sm:p-8 overflow-hidden shadow-[0_10px_40px_rgba(0,0,0,0.7)]">
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-80 h-80 bg-[#C5A46D]/5 rounded-full blur-3xl pointer-events-none" />

          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 relative z-10">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/10 border border-[#C5A46D]/30 text-[#C5A46D] text-xs font-mono tracking-wider uppercase">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Deterministic Narrative Engine & Gemini / Groq</span>
              </div>
              <h1 className="font-cinzel text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#EDEAE3]">
                FIND MY TYPE
              </h1>
              <p className="text-sm text-[#77777F] leading-relaxed">
                Zero fabricated mock titles. Every recommendation originates from verified TMDB catalogue records,
                calibrated against your personal taste anchors and strictly excluding your watched history.
              </p>
            </div>

            {/* Radar Stats Pill & Actions */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#17171B] border border-white/8 text-xs font-mono">
                <div className="flex items-center gap-1.5 text-[#C5A46D]">
                  <Eye className="w-4 h-4" />
                  <span>{totalExcludedCount} Watched Excluded</span>
                </div>
                <div className="w-[1px] h-4 bg-white/10" />
                <div className="flex items-center gap-1.5 text-[#EDEAE3]">
                  <Sparkles className="w-4 h-4 text-[#C5A46D]" />
                  <span>Natural Taste AI</span>
                </div>
              </div>

              <Link
                href="/profile?tab=library&import=true"
                className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#C5A46D] to-[#DFCA9F] hover:brightness-110 text-[#09090B] text-xs font-bold uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(197,164,109,0.3)] cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Import Letterboxd</span>
              </Link>

              <Link
                href="/profile?tab=library"
                className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#17171B] hover:bg-[#202026] text-[#EDEAE3] border border-white/10 hover:border-[#C5A46D]/40 text-xs font-medium tracking-wide transition-all cursor-pointer shadow-sm"
              >
                <Film className="w-4 h-4 text-[#C5A46D]" />
                <span>My Film Library</span>
              </Link>
            </div>
          </div>

          {/* ========================================================= */}
          {/* LETTERBOXD IMPORT & PERSONAL VAULT CALLOUT               */}
          {/* ========================================================= */}
          <div className="mt-6 pt-6 border-t border-white/8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-10 h-10 rounded-2xl bg-[#C5A46D]/15 border border-[#C5A46D]/30 flex items-center justify-center text-[#C5A46D] shrink-0 mt-0.5 sm:mt-0">
                <Upload className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xs font-bold text-[#EDEAE3] uppercase tracking-wide">
                    Personal Film Vault & Letterboxd History
                  </h3>
                  {letterboxdImport?.items && letterboxdImport.items.length > 0 ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{letterboxdImport.items.length} Titles Active & Excluded</span>
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-mono">
                      Archive Ingestion Available
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#77777F] leading-relaxed max-w-3xl">
                  Import your Letterboxd <code className="text-[#EDEAE3]">.zip</code> export to feed your ratings, diary, and reviews directly into your permanent personal profile. This ensures Find My Type strictly excludes every movie you&apos;ve already experienced and tailors recommendations to your genuine cinematic taste.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0 self-stretch sm:self-auto">
              <Link
                href="/profile?tab=library&import=true"
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-bold text-xs uppercase tracking-wider transition-all shadow-md cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{letterboxdImport?.items?.length ? "Re-import / Update" : "Import Letterboxd"}</span>
              </Link>
              <Link
                href="/profile?tab=library"
                className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 hover:border-[#C5A46D]/40 text-[#EDEAE3] text-xs font-medium transition-all whitespace-nowrap cursor-pointer"
              >
                <span>Library</span>
                <span>→</span>
              </Link>
            </div>
          </div>

          {/* ========================================================= */}
          {/* COMPACT ASK AI LAUNCHER -> DEDICATED /ai-chat PAGE        */}
          {/* ========================================================= */}
          <div className="mt-6 p-4 sm:p-5 rounded-2xl bg-[#17171B]/90 border border-[#C5A46D]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#C5A46D]/15 border border-[#C5A46D]/40 flex items-center justify-center text-[#C5A46D] shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-cinzel text-sm font-bold text-[#EDEAE3]">
                  Need Conversational Recommendations?
                </h3>
                <p className="text-xs text-[#77777F] truncate sm:whitespace-normal">
                  Chat directly with CINNOIR AI (Gemini & Groq) grounded in your personal taste profile and TMDB.
                </p>
              </div>
            </div>
            <Link
              href="/ai-chat"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-bold text-xs uppercase tracking-wider transition-all shrink-0 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask AI</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* ========================================================= */}
          {/* MEDIA TYPE SEPARATION TOGGLE (STRICT)                     */}
          {/* ========================================================= */}
          <div className="mt-8 pt-6 border-t border-white/8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center p-1 rounded-2xl bg-[#09090B] border border-white/10">
              <button
                onClick={() => setMediaType("movie")}
                className={`flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                  mediaType === "movie"
                    ? "bg-[#C5A46D] text-[#09090B] shadow-[0_0_20px_rgba(197,164,109,0.3)] font-bold"
                    : "text-[#77777F] hover:text-[#EDEAE3]"
                }`}
              >
                <Film className="w-4 h-4" />
                <span>Feature Cinema (Movies)</span>
              </button>

              <button
                onClick={() => setMediaType("tv")}
                className={`flex items-center gap-2.5 px-6 py-2.5 rounded-xl text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                  mediaType === "tv"
                    ? "bg-[#C5A46D] text-[#09090B] shadow-[0_0_20px_rgba(197,164,109,0.3)] font-bold"
                    : "text-[#77777F] hover:text-[#EDEAE3]"
                }`}
              >
                <Tv className="w-4 h-4" />
                <span>Serialized TV (Shows)</span>
              </button>
            </div>

            <div className="flex items-center gap-3 text-xs text-[#77777F]">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Strict {mediaType === "movie" ? "Movie-Only" : "TV-Only"} Guarantee
              </span>
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* NATURAL LANGUAGE QUERY & FILTERS TOOLBAR                  */}
        {/* ========================================================= */}
        <div className="rounded-3xl bg-[#17171B]/70 border border-white/8 p-6 space-y-6 shadow-xl">
          {/* Natural Query Input */}
          <div className="space-y-3">
            <label className="text-xs font-cinzel font-semibold tracking-wider text-[#C5A46D] uppercase flex items-center justify-between">
              <span>Natural Language Discovery Prompt</span>
              <span className="text-[10px] font-mono text-[#77777F] lowercase">
                ai interprets tone, themes & tropes
              </span>
            </label>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#77777F]" />
              <input
                type="text"
                value={naturalQuery}
                onChange={(e) => setNaturalQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") fetchRecommendations(1);
                }}
                placeholder={
                  mediaType === "movie"
                    ? "e.g. Gritty Korean revenge thrillers with moral ambiguity and rainy atmosphere..."
                    : "e.g. Mind-bending psychological mystery series with slow-burn dread like Severance..."
                }
                className="w-full pl-12 pr-32 py-3.5 rounded-2xl bg-[#09090B] border border-white/10 text-sm text-[#EDEAE3] placeholder:text-[#77777F]/60 focus:outline-none focus:border-[#C5A46D]/60 transition-colors"
              />
              <button
                onClick={() => fetchRecommendations(1)}
                disabled={isLoading}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-5 py-2 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs tracking-wider uppercase transition-all disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {isLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : "Discover"}
              </button>
            </div>

            {/* Quick Inspiration Presets */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar pt-1">
              <span className="text-[11px] font-mono text-[#77777F] shrink-0">Presets:</span>
              {QUERY_PRESETS.map((preset, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setNaturalQuery(preset);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#09090B] hover:bg-[#202026] border border-white/6 hover:border-[#C5A46D]/30 text-[11px] text-[#77777F] hover:text-[#EDEAE3] shrink-0 transition-colors cursor-pointer"
                >
                  {preset.split(" ")[0]} {preset.split(" ")[1]}...
                </button>
              ))}
            </div>
          </div>

          {/* Catalogue-Backed Primary Filters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-white/5">
            {/* Language Selector (24 Languages) */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-[#77777F] flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Original Language</span>
              </label>
              <div className="relative">
                <select
                  value={selectedLanguage}
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  className="w-full appearance-none pl-3.5 pr-8 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/50 cursor-pointer"
                >
                  {CATALOG_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code} className="bg-[#17171B] text-[#EDEAE3]">
                      {lang.name} {lang.nativeName ? `(${lang.nativeName})` : ""}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F] pointer-events-none" />
              </div>
            </div>

            {/* Country Selector (20 Countries) */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-[#77777F] flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Country of Origin</span>
              </label>
              <div className="relative">
                <select
                  value={selectedCountry}
                  onChange={(e) => setSelectedCountry(e.target.value)}
                  className="w-full appearance-none pl-3.5 pr-8 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/50 cursor-pointer"
                >
                  {CATALOG_COUNTRIES.map((ctry) => (
                    <option key={ctry.code} value={ctry.code} className="bg-[#17171B] text-[#EDEAE3]">
                      {ctry.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F] pointer-events-none" />
              </div>
            </div>

            {/* Genre Selector */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-[#77777F] flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Genre ({mediaType === "movie" ? "Cinema" : "TV"})</span>
              </label>
              <div className="relative">
                <select
                  value={selectedGenreId ?? ""}
                  onChange={(e) => setSelectedGenreId(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full appearance-none pl-3.5 pr-8 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/50 cursor-pointer"
                >
                  <option value="" className="bg-[#17171B] text-[#EDEAE3]">
                    All {mediaType === "movie" ? "Cinema" : "TV"} Genres
                  </option>
                  {currentGenres.map((g) => (
                    <option key={g.id} value={g.id} className="bg-[#17171B] text-[#EDEAE3]">
                      {g.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F] pointer-events-none" />
              </div>
            </div>

            {/* Minimum TMDB Rating */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-[#77777F] flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Minimum Rating</span>
              </label>
              <div className="relative">
                <select
                  value={minRating ?? ""}
                  onChange={(e) => setMinRating(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full appearance-none pl-3.5 pr-8 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/50 cursor-pointer"
                >
                  <option value="" className="bg-[#17171B] text-[#EDEAE3]">
                    Any Score (6.0+ minimum)
                  </option>
                  <option value="6.5" className="bg-[#17171B] text-[#EDEAE3]">
                    ★ 6.5 & Above
                  </option>
                  <option value="7.0" className="bg-[#17171B] text-[#EDEAE3]">
                    ★ 7.0 & Above (Recommended)
                  </option>
                  <option value="7.5" className="bg-[#17171B] text-[#EDEAE3]">
                    ★ 7.5 & Above (Acclaimed)
                  </option>
                  <option value="8.0" className="bg-[#17171B] text-[#EDEAE3]">
                    ★ 8.0 & Above (Masterpieces)
                  </option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F] pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Secondary Controls Bar: Hidden Gems, Rewatch Mode, Advanced Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex flex-wrap items-center gap-4">
              {/* Hidden Gems Toggle */}
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hiddenGemsOnly}
                  onChange={(e) => setHiddenGemsOnly(e.target.checked)}
                  className="w-4 h-4 rounded border-white/20 bg-[#09090B] text-[#C5A46D] focus:ring-0 cursor-pointer"
                />
                <span className="text-xs text-[#EDEAE3]">Hidden Gems Only (High Rating, Low Votes)</span>
              </label>

              {/* Rewatch Mode Toggle */}
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rewatchMode}
                  onChange={(e) => setRewatchMode(e.target.checked)}
                  className="w-4 h-4 rounded border-white/20 bg-[#09090B] text-[#C5A46D] focus:ring-0 cursor-pointer"
                />
                <span className={`text-xs ${rewatchMode ? "text-[#C5A46D] font-semibold" : "text-[#77777F]"}`}>
                  Rewatch Mode (Only Explore Watched Vault)
                </span>
              </label>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                className="text-xs text-[#77777F] hover:text-[#EDEAE3] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{showAdvancedFilters ? "Hide Year Range" : "Release Year Range"}</span>
              </button>

              <button
                onClick={() => {
                  setSelectedLanguage("all");
                  setSelectedCountry("all");
                  setSelectedGenreId(undefined);
                  setMinRating(undefined);
                  setMaxRating(undefined);
                  setRuntimeCategory("any");
                  setYearMin(undefined);
                  setYearMax(undefined);
                  setHiddenGemsOnly(false);
                  setRewatchMode(false);
                  setNaturalQuery("");
                }}
                className="text-xs text-[#77777F] hover:text-[#C5A46D] transition-colors cursor-pointer underline"
              >
                Reset Filters
              </button>
            </div>
          </div>

          {/* Advanced Filters Accordion */}
          {showAdvancedFilters && (
            <div className="p-4 rounded-xl bg-[#09090B] border border-white/8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] text-[#8E8E98]">Release Year (From)</label>
                <input
                  type="number"
                  placeholder="e.g. 1980"
                  min="1920"
                  max="2030"
                  value={yearMin ?? ""}
                  onChange={(e) => setYearMin(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/50"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#8E8E98]">Release Year (To)</label>
                <input
                  type="number"
                  placeholder="e.g. 2026"
                  min="1920"
                  max="2030"
                  value={yearMax ?? ""}
                  onChange={(e) => setYearMax(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/50"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] text-[#8E8E98]">Max TMDB Rating</label>
                <select
                  value={maxRating ?? ""}
                  onChange={(e) => setMaxRating(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/50"
                >
                  <option value="">No Upper Limit</option>
                  <option value="8.5">Up to 8.5</option>
                  <option value="8.0">Up to 8.0</option>
                  <option value="7.5">Up to 7.5</option>
                </select>
              </div>

              {mediaType === "movie" && (
                <div className="space-y-1">
                  <label className="text-[11px] text-[#8E8E98]">Runtime</label>
                  <select
                    value={runtimeCategory}
                    onChange={(e) => setRuntimeCategory(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-lg bg-[#141418] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/50"
                  >
                    <option value="any">Any Length</option>
                    <option value="short">Short (&le; 95 min)</option>
                    <option value="standard">Standard (95–135 min)</option>
                    <option value="epic">Epic (135+ min)</option>
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ========================================================= */}
        {/* EXECUTION STATS & DETECTED INTENT BANNER                  */}
        {/* ========================================================= */}
        {responseStats && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 rounded-2xl bg-[#17171B]/50 border border-white/5 text-xs">
            <div className="flex items-center gap-2 text-[#77777F]">
              <Info className="w-4 h-4 text-[#C5A46D]" />
              <span>
                Retrieved <strong className="text-[#EDEAE3]">{responseStats.candidatesRetrieved}</strong> catalogue
                candidates • Excluded <strong className="text-[#C5A46D]">{responseStats.watchedExcluded}</strong> watched
                titles • Displaying <strong className="text-[#EDEAE3]">{responseStats.finalReturned}</strong> calibrated
                matches.
              </span>
            </div>

            {detectedIntent && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {detectedIntent.tones?.slice(0, 3).map((tone: string, idx: number) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded-md bg-[#C5A46D]/10 text-[#C5A46D] text-[10px] font-mono"
                  >
                    #{tone}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* RECOMMENDATION RESULTS GRID                               */}
        {/* ========================================================= */}
        {isLoading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-4">
            <div className="w-12 h-12 rounded-full border-2 border-[#C5A46D] border-t-transparent animate-spin" />
            <p className="font-cinzel text-sm tracking-widest text-[#C5A46D] uppercase">
              Consulting Real TMDB Catalogue & Calibrating Narrative Weights...
            </p>
            <p className="text-xs text-[#77777F]">Zero mock records • Excluded viewed history</p>
          </div>
        ) : errorMessage ? (
          <div className="p-8 rounded-3xl bg-[#17171B] border border-red-500/20 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-red-400 mx-auto" />
            <h3 className="font-cinzel text-lg text-[#EDEAE3]">Discovery Pipeline Notice</h3>
            <p className="text-xs text-[#77777F] max-w-md mx-auto">{errorMessage}</p>
            <button
              onClick={() => fetchRecommendations(page)}
              className="px-5 py-2 rounded-xl bg-[#17171B] border border-white/10 hover:border-[#C5A46D] text-xs font-semibold uppercase tracking-wider text-[#C5A46D] transition-colors cursor-pointer"
            >
              Retry Query
            </button>
          </div>
        ) : results.length === 0 ? (
          <div className="py-16 rounded-3xl bg-[#17171B]/40 border border-white/5 text-center space-y-4 p-8">
            <Film className="w-10 h-10 text-[#77777F] mx-auto opacity-50" />
            <h3 className="font-cinzel text-lg text-[#EDEAE3]">No Unwatched Candidates Found</h3>
            <p className="text-xs text-[#77777F] max-w-lg mx-auto leading-relaxed">
              All candidate titles in this specific combination of filters have already been logged in your watched
              history, or the query is too narrow. Try relaxing filters or toggle <strong>Rewatch Mode</strong> to
              rediscover past favorites.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {results.map((rec) => {
                const item = rec.media;
                const releaseYear = item.releaseDate ? new Date(item.releaseDate).getFullYear() : undefined;
                const detailHref = item.type === "movie" ? `/movie/${item.id}` : `/tv/${item.id}`;

                return (
                  <div
                    key={`${item.type}-${item.id}`}
                    className="group rounded-3xl bg-[#17171B]/80 border border-white/8 hover:border-[#C5A46D]/40 transition-all duration-300 overflow-hidden flex flex-col justify-between shadow-xl"
                  >
                    <div>
                      {/* Top Media Header / Poster Area */}
                      <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#09090B]">
                        <MediaImage
                          src={item.backdropUrl || item.posterUrl}
                          alt={item.title}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform duration-500 opacity-80"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-[#17171B] via-transparent to-black/40" />

                        {/* Top Left Badges */}
                        <div className="absolute top-3 left-3 flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-[#0B0B0E]/90 border border-white/10 text-[10px] font-medium text-[#EDEAE3]">
                            {item.type === "movie" ? "Film" : "Series"}
                          </span>
                          {item.language && (
                            <span className="px-2 py-0.5 rounded bg-[#0B0B0E]/90 border border-white/10 text-[10px] text-[#C5A46D]">
                              {item.language}
                            </span>
                          )}
                        </div>

                        {/* Top Right Qualitative Alignment Label */}
                        <div className="absolute top-3 right-3">
                          <div className="px-2.5 py-0.5 rounded bg-[#C5A46D] text-[#09090B] text-[10px] font-semibold">
                            <span>{(rec as any).alignmentLabel || "Taste Match"}</span>
                          </div>
                        </div>

                        {/* Bottom Info Overlay */}
                        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between">
                          <div>
                            <span className="text-xs font-mono text-[#C5A46D]">
                              {releaseYear || "Unknown Year"}
                              {item.type === "movie" && item.runtime && ` • ${item.runtime}m`}
                              {item.type === "tv" && item.seasonsCount && ` • ${item.seasonsCount} Seasons`}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 text-xs font-mono text-[#EDEAE3] bg-black/60 px-2 py-0.5 rounded-md">
                            <Star className="w-3.5 h-3.5 text-[#C5A46D] fill-[#C5A46D]" />
                            <span>
                              {item.tmdbVoteAverage
                                ? item.tmdbVoteAverage.toFixed(1)
                                : item.communityRating
                                ? item.communityRating.toFixed(1)
                                : "N/A"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Content Area */}
                      <div className="p-5 space-y-4">
                        <div>
                          <Link
                            href={detailHref}
                            className="font-cinzel text-lg font-bold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors line-clamp-1"
                          >
                            {item.title}
                          </Link>
                          {item.originalTitle && item.originalTitle !== item.title && (
                            <p className="text-[11px] font-mono text-[#77777F] italic line-clamp-1">
                              {item.originalTitle}
                            </p>
                          )}
                        </div>

                        {/* Genres */}
                        {item.genres && item.genres.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {item.genres.slice(0, 3).map((g, idx) => (
                              <span
                                key={idx}
                                className="px-2 py-0.5 rounded-md bg-[#09090B] border border-white/5 text-[10px] text-[#77777F]"
                              >
                                {g}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* Overview Snippet */}
                        <p className="text-xs text-[#77777F] line-clamp-2 leading-relaxed">
                          {item.synopsis || "No synopsis available in catalogue record."}
                        </p>

                        {/* AI / Grounded Explanation Box */}
                        <div className="p-3.5 rounded-2xl bg-[#09090B] border border-white/5 space-y-2">
                          <div className="space-y-1">
                            <span className="text-[10px] font-mono uppercase tracking-wider text-[#C5A46D] flex items-center gap-1.5 font-semibold">
                              <Sparkles className="w-3 h-3" />
                              Why It Fits Your Taste
                            </span>
                            <p className="text-xs text-[#EDEAE3]/90 leading-relaxed italic">
                              "{rec.whyItMatches}"
                            </p>
                          </div>

                          {rec.potentialMismatch && (
                            <div className="pt-2 border-t border-white/5">
                              <span className="text-[9.5px] font-mono uppercase tracking-wider text-[#77777F]">
                                Potential Caveat:
                              </span>
                              <p className="text-[11px] text-[#77777F] leading-snug">
                                {rec.potentialMismatch}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action / Feedback Buttons */}
                    <div className="p-4 bg-[#0E0E11] border-t border-white/5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleFeedback(item, "loved")}
                          title="Loved it (Calibrate similar recommendations)"
                          className="p-2 rounded-xl bg-[#17171B] hover:bg-rose-950/40 text-[#77777F] hover:text-rose-400 border border-white/5 hover:border-rose-500/30 transition-colors cursor-pointer"
                        >
                          <Heart className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleFeedback(item, "interested")}
                          title="Save to Watchlist"
                          className="p-2 rounded-xl bg-[#17171B] hover:bg-[#202026] text-[#77777F] hover:text-[#C5A46D] border border-white/5 hover:border-[#C5A46D]/30 transition-colors cursor-pointer"
                        >
                          <Bookmark className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleFeedback(item, "watched")}
                          title="Already Watched (Exclude from future discovery)"
                          className="p-2 rounded-xl bg-[#17171B] hover:bg-emerald-950/40 text-[#77777F] hover:text-emerald-400 border border-white/5 hover:border-emerald-500/30 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => handleFeedback(item, "not_for_me")}
                          title="Not My Type (Avoid similar patterns)"
                          className="p-2 rounded-xl bg-[#17171B] hover:bg-red-950/40 text-[#77777F] hover:text-red-400 border border-white/5 hover:border-red-500/30 transition-colors cursor-pointer"
                        >
                          <ThumbsDown className="w-4 h-4" />
                        </button>
                      </div>

                      <Link
                        href={detailHref}
                        className="px-3.5 py-1.5 rounded-xl bg-[#17171B] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] border border-white/10 hover:border-transparent text-xs font-semibold tracking-wider transition-all flex items-center gap-1"
                      >
                        <span>Details</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Next Batch / Pagination */}
            <div className="flex items-center justify-center pt-8">
              <button
                onClick={() => fetchRecommendations(page + 1)}
                disabled={isLoading}
                className="px-8 py-3.5 rounded-2xl bg-[#17171B] hover:bg-[#202026] text-[#C5A46D] border border-[#C5A46D]/30 hover:border-[#C5A46D] font-cinzel font-bold text-xs uppercase tracking-widest transition-all cursor-pointer shadow-lg flex items-center gap-2"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
                <span>Generate Next Calibrated Batch</span>
              </button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: LETTERBOXD IMPORT                                  */}
        {/* ========================================================= */}
        {isLetterboxdModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-[#17171B] border border-white/10 rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
              <button
                onClick={() => setIsLetterboxdModalOpen(false)}
                className="absolute top-5 right-5 p-2 rounded-xl bg-[#09090B] text-[#77777F] hover:text-[#EDEAE3] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C5A46D]/10 text-[#C5A46D] text-[11px] font-mono">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Personal Archive Sync</span>
                </div>
                <h3 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3]">
                  Import Letterboxd Export
                </h3>
                <p className="text-xs text-[#77777F] leading-relaxed">
                  Upload your Letterboxd <code>.zip</code> archive or standalone <code>ratings.csv</code>,{" "}
                  <code>watched.csv</code>, or <code>diary.csv</code>. Titles will be safely parsed and permanently
                  excluded from your recommendations.
                </p>
              </div>

              {/* Upload Drop Area */}
              <div className="border-2 border-dashed border-white/10 hover:border-[#C5A46D]/40 rounded-2xl p-6 text-center space-y-3 bg-[#09090B]">
                <FileArchive className="w-10 h-10 text-[#C5A46D] mx-auto opacity-70" />
                <div className="space-y-1">
                  <p className="text-xs text-[#EDEAE3] font-medium">
                    Drag and drop your export ZIP or CSV here
                  </p>
                  <p className="text-[11px] text-[#77777F]">
                    Supports <code>.zip</code>, <code>ratings.csv</code>, <code>diary.csv</code>, <code>watched.csv</code>
                  </p>
                </div>
                <label className="inline-block px-4 py-2 rounded-xl bg-[#17171B] hover:bg-[#202026] text-[#C5A46D] border border-white/10 text-xs font-semibold cursor-pointer transition-colors">
                  <span>Browse File</span>
                  <input
                    type="file"
                    accept=".zip,.csv"
                    onChange={handleLetterboxdFileSelect}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Upload Progress */}
              {isUploading && (
                <div className="flex items-center justify-center gap-2 text-xs text-[#C5A46D]">
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Extracting archive safely (RFC 4180 parsing)...</span>
                </div>
              )}

              {/* Parsed Preview */}
              {uploadPreview && (
                <div className="space-y-4 p-4 rounded-2xl bg-[#09090B] border border-white/5">
                  <div className="flex items-center justify-between text-xs font-mono text-[#C5A46D] border-b border-white/5 pb-2">
                    <span>Archive Extracted</span>
                    <span>{uploadPreview.counts.totalUniqueWatched} Unique Titles</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-[#17171B]">
                      <span className="block text-sm font-bold text-[#EDEAE3] font-mono">
                        {uploadPreview.counts.ratings}
                      </span>
                      <span className="text-[10px] text-[#77777F] uppercase font-mono">Ratings</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#17171B]">
                      <span className="block text-sm font-bold text-[#EDEAE3] font-mono">
                        {uploadPreview.counts.watched}
                      </span>
                      <span className="text-[10px] text-[#77777F] uppercase font-mono">Watched</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#17171B]">
                      <span className="block text-sm font-bold text-[#EDEAE3] font-mono">
                        {uploadPreview.counts.diary}
                      </span>
                      <span className="text-[10px] text-[#77777F] uppercase font-mono">Diary</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#17171B]">
                      <span className="block text-sm font-bold text-[#EDEAE3] font-mono">
                        {uploadPreview.counts.watchlist}
                      </span>
                      <span className="text-[10px] text-[#77777F] uppercase font-mono">Watchlist (Unwatched)</span>
                    </div>
                  </div>

                  {/* Profile Top 4 Favorites as Taste Anchors */}
                  {uploadPreview.favoriteFilms && uploadPreview.favoriteFilms.length > 0 && (
                    <div className="p-3 rounded-xl bg-[#17171B] border border-[#C5A46D]/20 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#C5A46D]">
                        <span className="flex items-center gap-1.5">
                          <Anchor className="w-3.5 h-3.5" />
                          Profile Top 4 Favorites Detected
                        </span>
                        <span className="text-[10px] text-[#77777F]">Auto-Calibrated as Anchors</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {uploadPreview.favoriteFilms.map((fav, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-1 rounded-lg bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] font-medium"
                          >
                            ★ {fav.name || fav.uri} {fav.year ? `(${fav.year})` : ""}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Liked Films Signal */}
                  {uploadPreview.counts.likes > 0 && (
                    <div className="px-3 py-2 rounded-xl bg-[#17171B] border border-white/5 flex items-center justify-between text-xs">
                      <span className="text-[#77777F] flex items-center gap-1.5">
                        <Heart className="w-3.5 h-3.5 text-rose-400" />
                        <span>{uploadPreview.counts.likes} Liked Films</span>
                      </span>
                      <span className="text-[10px] font-mono text-[#C5A46D]">Positive Preference Signals</span>
                    </div>
                  )}

                  {uploadPreview.sampleWatched.length > 0 && (
                    <div className="space-y-1.5 pt-2">
                      <span className="text-[10px] font-mono text-[#77777F] uppercase">Sample Excluded Titles:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {uploadPreview.sampleWatched.slice(0, 6).map((s, idx) => (
                          <span
                            key={idx}
                            className="px-2 py-0.5 rounded-md bg-[#17171B] text-[10px] text-[#EDEAE3] border border-white/5"
                          >
                            {s.title} {s.year ? `(${s.year})` : ""}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-2 flex items-center justify-end gap-3">
                    <button
                      onClick={() => {
                        setUploadFile(null);
                        setUploadPreview(null);
                        setParsedRawData(null);
                      }}
                      className="px-4 py-2 rounded-xl bg-[#17171B] text-[#77777F] hover:text-[#EDEAE3] text-xs cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleCommitLetterboxd}
                      className="px-5 py-2 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer shadow-md"
                    >
                      Commit to Exclusion Engine
                    </button>
                  </div>
                </div>
              )}

              {/* Already Imported Status */}
              {letterboxdImport && (
                <div className="p-4 rounded-2xl bg-[#09090B] border border-emerald-500/20 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Letterboxd Archive Active
                    </span>
                    <span className="text-[10px] text-[#77777F] block">
                      {letterboxdImport.items.length} titles currently excluded from recommendations.
                    </span>
                  </div>
                  <button
                    onClick={clearLetterboxdImport}
                    className="px-3 py-1.5 rounded-xl bg-red-950/40 text-red-400 border border-red-500/20 text-xs hover:bg-red-900/50 cursor-pointer"
                  >
                    Clear Data
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* MODAL: TASTE ANCHORS                                      */}
        {/* ========================================================= */}
        {isAnchorsModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className="bg-[#17171B] border border-white/10 rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
              <button
                onClick={() => setIsAnchorsModalOpen(false)}
                className="absolute top-5 right-5 p-2 rounded-xl bg-[#09090B] text-[#77777F] hover:text-[#EDEAE3] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#C5A46D]/10 text-[#C5A46D] text-[11px] font-mono">
                  <Anchor className="w-3.5 h-3.5" />
                  <span>Taste Calibration Anchors</span>
                </div>
                <h3 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3]">
                  Personal Taste Anchors
                </h3>
                <p className="text-xs text-[#77777F] leading-relaxed">
                  Taste anchors are your personal gold standards. The engine uses them to measure narrative proximity,
                  moral tension, visual pacing, and thematic alignment.
                </p>
              </div>

              {/* Add New Anchor Form */}
              <form onSubmit={handleAddAnchor} className="p-4 rounded-2xl bg-[#09090B] border border-white/5 space-y-3">
                <span className="text-xs font-mono uppercase tracking-wider text-[#C5A46D] block">
                  Add New Calibration Anchor
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <input
                      type="text"
                      placeholder="Title (e.g. Sicario, Dark, Seven)"
                      value={newAnchorTitle}
                      onChange={(e) => setNewAnchorTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/50"
                    />
                  </div>
                  <div>
                    <input
                      type="number"
                      placeholder="Year (e.g. 2015)"
                      value={newAnchorYear}
                      onChange={(e) => setNewAnchorYear(e.target.value ? Number(e.target.value) : "")}
                      className="w-full px-3 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/50"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newAnchorType}
                    onChange={(e) => setNewAnchorType(e.target.value as "movie" | "tv")}
                    className="px-3 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/50"
                  >
                    <option value="movie">Movie</option>
                    <option value="tv">TV Series</option>
                  </select>

                  <select
                    value={newAnchorWeight}
                    onChange={(e) => setNewAnchorWeight(Number(e.target.value))}
                    className="px-3 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/50"
                  >
                    <option value={1.0}>100% Weight (Masterpiece)</option>
                    <option value={0.8}>80% Weight (Strong Reference)</option>
                    <option value={0.6}>60% Weight (Moderate Factor)</option>
                  </select>
                </div>

                <input
                  type="text"
                  placeholder="Notes (e.g. razor-sharp dialogue, bleak moral decay)"
                  value={newAnchorNotes}
                  onChange={(e) => setNewAnchorNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/50"
                />

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    Add Anchor
                  </button>
                </div>
              </form>

              {/* Active Anchors List */}
              <div className="space-y-2">
                <span className="text-xs font-mono uppercase tracking-wider text-[#77777F] block">
                  Active Anchors ({tasteAnchors.length})
                </span>

                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {tasteAnchors.map((anchor, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-2xl bg-[#09090B] border border-white/5 flex items-center justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-xs text-[#EDEAE3]">{anchor.title}</span>
                          {anchor.year && (
                            <span className="text-[10px] font-mono text-[#77777F]">({anchor.year})</span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-white/5 text-[9px] font-mono text-[#C5A46D] uppercase">
                            {anchor.mediaType}
                          </span>
                        </div>
                        {anchor.notes && (
                          <p className="text-[11px] text-[#77777F] italic line-clamp-1">"{anchor.notes}"</p>
                        )}
                      </div>

                      <button
                        onClick={() => removeTasteAnchor(anchor.title, anchor.year)}
                        className="p-1.5 rounded-lg bg-[#17171B] text-[#77777F] hover:text-red-400 transition-colors cursor-pointer"
                        title="Remove Anchor"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        {/* ========================================================= */}
        {/* MODAL: ALREADY WATCHED — RATE & REVIEW RECOVERY           */}
        {/* ========================================================= */}
        {watchedRecoveryItem && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
            <div className="w-full max-w-md rounded-xl bg-[#141418] border border-white/12 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-[#EDEAE3]">
                    {userRatings[watchedRecoveryItem.id]?.rating ? "Update Rating & Review" : "Rate This Watched Title"}
                  </h3>
                  <p className="text-xs text-[#8E8E98] mt-0.5">
                    {watchedRecoveryItem.title} ({watchedRecoveryItem.releaseYear}) · Excluded from future recommendations
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setWatchedRecoveryItem(null)}
                  className="p-1 rounded text-[#8E8E98] hover:text-[#EDEAE3] cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <span className="text-xs text-[#A1A1AA] block">Your Rating</span>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRecoveryRating(star)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                        recoveryRating >= star
                          ? "bg-[#C5A46D] text-[#09090B] border-[#C5A46D]"
                          : "bg-[#09090B] text-[#8E8E98] border-white/10"
                      }`}
                    >
                      {star} ★
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-[#A1A1AA] block">
                  Optional Review
                </label>
                <textarea
                  rows={3}
                  value={recoveryReview}
                  onChange={(e) => setRecoveryReview(e.target.value)}
                  placeholder="Add a brief note or critique (optional)..."
                  className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]/60"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setWatchedRecoveryItem(null)}
                  className="px-3.5 py-2 rounded-lg text-xs text-[#A1A1AA] hover:text-[#EDEAE3] cursor-pointer"
                >
                  Skip
                </button>
                <button
                  type="button"
                  disabled={isSavingRecovery}
                  onClick={async () => {
                    setIsSavingRecovery(true);
                    try {
                      setRating(watchedRecoveryItem.id, recoveryRating as 1 | 2 | 3 | 4 | 5);
                      if (recoveryReview.trim().length >= 3) {
                        await addReview({
                          mediaId: watchedRecoveryItem.id,
                          mediaTitle: watchedRecoveryItem.title,
                          mediaType: watchedRecoveryItem.type,
                          mediaPoster: watchedRecoveryItem.posterUrl,
                          mediaYear: watchedRecoveryItem.releaseYear,
                          authorName: "Curator",
                          authorUsername: "curator",
                          authorAvatar: "",
                          rating: recoveryRating as 1 | 2 | 3 | 4 | 5,
                          reviewText: recoveryReview.trim(),
                          containsSpoilers: false,
                        });
                      }
                      showToast(
                        "Saved to Library",
                        `${watchedRecoveryItem.title} rated ${recoveryRating}★ and excluded from recommendations.`,
                        "gold"
                      );
                      setWatchedRecoveryItem(null);
                      setServerWatchedCount((c) => (typeof c === "number" ? c + 1 : c));
                    } finally {
                      setIsSavingRecovery(false);
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {isSavingRecovery ? "Saving..." : "Save Rating"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
