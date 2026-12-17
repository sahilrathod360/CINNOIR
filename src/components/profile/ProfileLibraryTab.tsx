"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import MediaImage from "@/components/media/MediaImage";
import {
  Film,
  Tv,
  Star,
  Heart,
  MessageSquare,
  Upload,
  Search,
  ChevronDown,
  ChevronUp,
  Loader2,
  X,
  ExternalLink,
  SlidersHorizontal,
  Check,
  Trash2,
} from "lucide-react";
import { UserLibraryItem } from "@/services/centralTasteEngine";
import { LetterboxdImportPreview, LetterboxdParsedData } from "@/services/letterboxdImport";

const BASE_COUNTRIES = ["India", "South Korea", "Japan", "United States", "United Kingdom", "Spain"];
const LANGUAGE_DISPLAY_MAP: Record<string, string> = {
  hi: "Hindi",
  en: "English",
  ko: "Korean",
  ja: "Japanese",
  es: "Spanish",
  fr: "French",
  de: "German",
  ta: "Tamil",
  te: "Telugu",
  ml: "Malayalam",
  kn: "Kannada",
  mr: "Marathi",
  bn: "Bengali",
  zh: "Chinese",
  cn: "Chinese",
  it: "Italian",
  pt: "Portuguese",
  ru: "Russian",
  as: "Assamese",
  bs: "Bosnian",
  da: "Danish",
  fa: "Persian",
  id: "Indonesian",
  nl: "Dutch",
  no: "Norwegian",
  pa: "Punjabi",
  sr: "Serbian",
  sv: "Swedish",
  th: "Thai",
  tr: "Turkish",
  ar: "Arabic",
  pl: "Polish",
};
const normalizeLanguageName = (raw?: string): string => {
  if (!raw) return "";
  const trimmed = raw.trim();
  const mapped = LANGUAGE_DISPLAY_MAP[trimmed.toLowerCase()];
  return mapped || trimmed;
};
const BASE_LANGUAGES = ["Hindi", "English", "Korean", "Japanese", "Spanish"];
const BASE_GENRES = [
  "Crime",
  "Thriller",
  "Mystery",
  "Drama",
  "Action",
  "Romance",
  "Horror",
  "Comedy",
  "Sci-Fi",
  "Documentary",
];
const PAGE_SIZE = 24;

interface ProfileLibraryTabProps {
  isOwnProfile?: boolean;
  username?: string;
  initialOpenImport?: boolean;
  onLibraryUpdated?: () => void;
}

export default function ProfileLibraryTab({
  isOwnProfile = true,
  username,
  initialOpenImport = false,
  onLibraryUpdated,
}: ProfileLibraryTabProps) {
  // Library items state (full slice cached client-side for instant 0ms filtering/pagination)
  const [allItems, setAllItems] = useState<UserLibraryItem[]>([]);
  const [stats, setStats] = useState({
    totalItems: 0,
    totalWatchedMovies: 0,
    totalWatched: 0,
    totalWatchedTV: 0,
    totalRatings: 0,
    totalReviews: 0,
    totalWatchlist: 0,
    totalFavorites: 0,
    totalLiked: 0,
    averageRating: 0,
  });
  const [loading, setLoading] = useState(true);
  const [statsLoaded, setStatsLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionMenuId, setActionMenuId] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  // Filters state
  const [statusFilter, setStatusFilter] = useState<"all" | "watched" | "watchlist" | "favorites" | "liked" | "reviews">("watched");
  const [mediaTypeFilter, setMediaTypeFilter] = useState<"all" | "movie" | "tv">("all");
  const [countryFilter, setCountryFilter] = useState<string>("all");
  const [languageFilter, setLanguageFilter] = useState<string>("all");
  const [genreFilter, setGenreFilter] = useState<string>("all");
  const [ratingBucket, setRatingBucket] = useState<string>("all");
  const [minRating, setMinRating] = useState<number | undefined>(undefined);
  const [yearFrom, setYearFrom] = useState<string>("");
  const [yearTo, setYearTo] = useState<string>("");
  const [decadeFilter, setDecadeFilter] = useState<string>("all");
  const [watchedYearFilter, setWatchedYearFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"watched_date" | "rating" | "release_year" | "title">("watched_date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  // Expanded review state
  const [expandedReviewId, setExpandedReviewId] = useState<string | null>(null);

  // Import Modal State
  const [isImportModalOpen, setIsImportModalOpen] = useState(initialOpenImport);

  useEffect(() => {
    if (!initialOpenImport) return;
    const idRaf = requestAnimationFrame(() => setIsImportModalOpen(true));
    return () => cancelAnimationFrame(idRaf);
  }, [initialOpenImport]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("import") !== "true") return;
    const idRaf = requestAnimationFrame(() => setIsImportModalOpen(true));
    return () => cancelAnimationFrame(idRaf);
  }, []);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [importPreview, setImportPreview] = useState<LetterboxdImportPreview | null>(null);
  const [parsedData, setParsedData] = useState<LetterboxdParsedData | null>(null);
  const [importSuccessMessage, setImportSuccessMessage] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [replacementPrompt, setReplacementPrompt] = useState<{ existingCount: number; message: string } | null>(null);

  // Fetch Library: fast initial page (pageSize=48, no blocking TMDB enrichment), then progressively load remaining pages
  const fetchLibrary = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const baseParams = {
        status: statusFilter,
        sortBy: "watched_date",
        sortOrder: "desc",
        pageSize: "48",
        enrichMeta: "false",
      };

      const res = await fetch(`/api/user/library?${new URLSearchParams({ ...baseParams, page: "1" }).toString()}`);
      if (!res.ok) {
        setLoadError("Unable to load your library right now.");
        setLoading(false);
        return;
      }
      const data = await res.json();
      const firstItems: UserLibraryItem[] = Array.isArray(data.items) ? data.items : [];
      setAllItems(firstItems);
      if (data.stats) {
        setStats((prev) => ({ ...prev, ...data.stats }));
        setStatsLoaded(true);
      }
      setLoading(false);

      const totalPages = Math.min(20, Number(data.pagination?.totalPages || 1));
      for (let p = 2; p <= totalPages; p += 1) {
        const nextRes = await fetch(`/api/user/library?${new URLSearchParams({ ...baseParams, page: String(p) }).toString()}`);
        if (!nextRes.ok) break;
        const nextData = await nextRes.json();
        if (Array.isArray(nextData.items) && nextData.items.length > 0) {
          setAllItems((prev) => {
            const seen = new Set(prev.map((x) => x.id));
            return [...prev, ...nextData.items.filter((x: UserLibraryItem) => !seen.has(x.id))];
          });
        }
      }
    } catch (err) {
      console.error("Failed to fetch library:", err);
      setLoadError("Network error while loading your library.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  const handleLibraryAction = async (
    item: UserLibraryItem,
    mode: "unwatch" | "delete_rating" | "delete_review" | "remove_all"
  ) => {
    if (mode === "remove_all" && typeof window !== "undefined") {
      if (!window.confirm(`Remove all personal activity for "${item.title}"?`)) return;
    }
    setActionMenuId(null);
    const res = await fetch(
      `/api/user/library?mediaId=${encodeURIComponent(item.mediaId)}&mode=${mode}`,
      { method: "DELETE" }
    );
    if (!res.ok) return;
    setAllItems((prev) => {
      if (mode === "remove_all") return prev.filter((x) => x.mediaId !== item.mediaId);
      return prev.map((x) => {
        if (x.mediaId !== item.mediaId) return x;
        if (mode === "unwatch") return { ...x, isWatched: false, watchedDate: undefined };
        if (mode === "delete_rating") return { ...x, rating: undefined };
        if (mode === "delete_review") return { ...x, reviewText: undefined };
        return x;
      });
    });
    onLibraryUpdated?.();
  };

  useEffect(() => {
    const idRaf = requestAnimationFrame(() => {
      void fetchLibrary();
    });
    return () => cancelAnimationFrame(idRaf);
  }, [fetchLibrary]);

  // Dynamic filter options derived from actual library metadata + core presets
  const countryOptions = useMemo(() => {
    const present = new Set<string>();
    allItems.forEach((it) => {
      if (it.country) present.add(it.country);
    });
    const extras = Array.from(present)
      .filter((c) => !BASE_COUNTRIES.some((b) => b.toLowerCase() === c.toLowerCase()))
      .sort();
    return [...BASE_COUNTRIES, ...extras];
  }, [allItems]);

  const languageOptions = useMemo(() => {
    const present = new Set<string>();
    allItems.forEach((it) => {
      if (it.language) present.add(normalizeLanguageName(it.language));
    });
    const extras = Array.from(present)
      .filter((l) => !BASE_LANGUAGES.some((b) => b.toLowerCase() === l.toLowerCase()))
      .sort();
    return [...BASE_LANGUAGES, ...extras];
  }, [allItems]);

  const genreOptions = useMemo(() => {
    const present = new Set<string>();
    allItems.forEach((it) => {
      (it.genres || []).forEach((g) => present.add(g));
    });
    const extras = Array.from(present)
      .filter((g) => !BASE_GENRES.some((b) => b.toLowerCase() === g.toLowerCase()))
      .sort();
    return [...BASE_GENRES, ...extras];
  }, [allItems]);

  const watchedYearOptions = useMemo(() => {
    const years = new Set<number>();
    allItems.forEach((it) => {
      if (it.watchedDate) {
        const y = new Date(it.watchedDate).getFullYear();
        if (Number.isFinite(y) && y > 1900) years.add(y);
      }
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [allItems]);

  // Filtered & sorted items
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const yFrom = yearFrom ? parseInt(yearFrom, 10) : undefined;
    const yTo = yearTo ? parseInt(yearTo, 10) : undefined;
    const wYear = watchedYearFilter !== "all" ? parseInt(watchedYearFilter, 10) : undefined;

    const list = allItems.filter((item) => {
      // Strict watched correctness when browsing watched tab
      if (statusFilter === "watched") {
        const genuinelyWatched =
          Boolean(item.isWatched) ||
          (typeof item.rating === "number" && item.rating > 0) ||
          Boolean(item.watchedDate);
        if (!genuinelyWatched) return false;
      }

      if (mediaTypeFilter !== "all" && item.mediaType !== mediaTypeFilter) return false;

      if (countryFilter !== "all") {
        if (!item.country || item.country.toLowerCase() !== countryFilter.toLowerCase()) return false;
      }

      if (languageFilter !== "all") {
        if (!item.language || normalizeLanguageName(item.language).toLowerCase() !== languageFilter.toLowerCase()) {
          return false;
        }
      }

      if (genreFilter !== "all") {
        const gLower = genreFilter.toLowerCase();
        const normalizedGenreMatch = (g: string) => {
          const gl = g.toLowerCase();
          if (gLower === "sci-fi") return gl === "sci-fi" || gl === "science fiction" || gl === "sci-fi & fantasy";
          return gl === gLower;
        };
        if (!(item.genres || []).some(normalizedGenreMatch)) return false;
      }

      if (ratingBucket !== "all") {
        const r = item.rating;
        if (ratingBucket === "unrated") {
          if (typeof r === "number" && r > 0) return false;
        } else if (typeof r !== "number" || r <= 0) {
          return false;
        } else if (ratingBucket === "0-1" && (r < 0 || r > 1)) return false;
        else if (ratingBucket === "1-2" && (r <= 1 || r > 2)) return false;
        else if (ratingBucket === "2-3" && (r <= 2 || r > 3)) return false;
        else if (ratingBucket === "3-4" && (r <= 3 || r > 4)) return false;
        else if (ratingBucket === "4-5" && (r <= 4 || r > 5)) return false;
      }

      if (minRating && (!item.rating || item.rating < minRating)) return false;

      if (yFrom && Number.isFinite(yFrom) && (!item.releaseYear || item.releaseYear < yFrom)) return false;
      if (yTo && Number.isFinite(yTo) && (!item.releaseYear || item.releaseYear > yTo)) return false;

      if (decadeFilter !== "all") {
        if (!item.releaseYear) return false;
        if (decadeFilter === "classic") {
          if (item.releaseYear >= 1980) return false;
        } else {
          const dec = parseInt(decadeFilter, 10);
          if (Number.isFinite(dec) && (item.releaseYear < dec || item.releaseYear >= dec + 10)) return false;
        }
      }

      if (wYear && Number.isFinite(wYear)) {
        if (!item.watchedDate) return false;
        if (new Date(item.watchedDate).getFullYear() !== wYear) return false;
      }

      if (q) {
        const inTitle = item.title?.toLowerCase().includes(q);
        const inOrig = item.originalTitle?.toLowerCase().includes(q);
        const inDir = item.directors?.some((d) => d.toLowerCase().includes(q));
        const inAct = item.actors?.some((a) => a.toLowerCase().includes(q));
        if (!inTitle && !inOrig && !inDir && !inAct) return false;
      }

      return true;
    });

    const sorted = [...list].sort((a, b) => {
      const dir = sortOrder === "asc" ? 1 : -1;
      if (sortBy === "rating") {
        const ra = a.rating ?? -1;
        const rb = b.rating ?? -1;
        if (ra !== rb) return (ra - rb) * dir;
      } else if (sortBy === "release_year") {
        const ya = a.releaseYear ?? 0;
        const yb = b.releaseYear ?? 0;
        if (ya !== yb) return (ya - yb) * dir;
      } else if (sortBy === "title") {
        return a.title.localeCompare(b.title) * dir;
      } else {
        const da = a.watchedDate ? new Date(a.watchedDate).getTime() : 0;
        const db = b.watchedDate ? new Date(b.watchedDate).getTime() : 0;
        if (da !== db) return (da - db) * dir;
      }
      return a.title.localeCompare(b.title);
    });

    return sorted;
  }, [
    allItems,
    statusFilter,
    mediaTypeFilter,
    countryFilter,
    languageFilter,
    genreFilter,
    ratingBucket,
    minRating,
    yearFrom,
    yearTo,
    decadeFilter,
    watchedYearFilter,
    searchQuery,
    sortBy,
    sortOrder,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const items = useMemo(
    () => filteredItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filteredItems, page]
  );

  const activeFilterChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; clear: () => void }> = [];
    if (mediaTypeFilter !== "all") {
      chips.push({
        key: "mediaType",
        label: mediaTypeFilter === "movie" ? "Movies" : "TV Shows",
        clear: () => setMediaTypeFilter("all"),
      });
    }
    if (countryFilter !== "all") {
      chips.push({ key: "country", label: `Country: ${countryFilter}`, clear: () => setCountryFilter("all") });
    }
    if (languageFilter !== "all") {
      chips.push({ key: "language", label: `Lang: ${languageFilter}`, clear: () => setLanguageFilter("all") });
    }
    if (genreFilter !== "all") {
      chips.push({ key: "genre", label: `Genre: ${genreFilter}`, clear: () => setGenreFilter("all") });
    }
    if (ratingBucket !== "all") {
      chips.push({
        key: "ratingBucket",
        label: ratingBucket === "unrated" ? "Unrated" : `Rating: ${ratingBucket}★`,
        clear: () => setRatingBucket("all"),
      });
    }
    if (minRating) {
      chips.push({ key: "minRating", label: `Min: ${minRating}★`, clear: () => setMinRating(undefined) });
    }
    if (yearFrom || yearTo) {
      chips.push({
        key: "yearRange",
        label: `Year: ${yearFrom || "…"}–${yearTo || "…"}`,
        clear: () => {
          setYearFrom("");
          setYearTo("");
        },
      });
    }
    if (decadeFilter !== "all") {
      chips.push({
        key: "decade",
        label: decadeFilter === "classic" ? "Pre-1980" : `${decadeFilter}s`,
        clear: () => setDecadeFilter("all"),
      });
    }
    if (watchedYearFilter !== "all") {
      chips.push({
        key: "watchedYear",
        label: `Watched: ${watchedYearFilter}`,
        clear: () => setWatchedYearFilter("all"),
      });
    }
    if (searchQuery.trim()) {
      chips.push({
        key: "search",
        label: `"${searchQuery.trim()}"`,
        clear: () => setSearchQuery(""),
      });
    }
    return chips;
  }, [
    mediaTypeFilter,
    countryFilter,
    languageFilter,
    genreFilter,
    ratingBucket,
    minRating,
    yearFrom,
    yearTo,
    decadeFilter,
    watchedYearFilter,
    searchQuery,
  ]);

  const clearAllFilters = () => {
    setMediaTypeFilter("all");
    setCountryFilter("all");
    setLanguageFilter("all");
    setGenreFilter("all");
    setRatingBucket("all");
    setMinRating(undefined);
    setYearFrom("");
    setYearTo("");
    setDecadeFilter("all");
    setWatchedYearFilter("all");
    setSearchQuery("");
    setPage(1);
  };

  // Handle Archive File Selection
  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportFile(file);
    setIsUploading(true);
    setImportError(null);
    setImportSuccessMessage(null);
    setImportPreview(null);
    setParsedData(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/user/import-letterboxd", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Server responded with ${res.status}`);
      }

      const data = await res.json();
      setImportPreview(data.preview);
      setParsedData(data.parsedData);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to parse Letterboxd archive.";
      setImportError(msg);
    } finally {
      setIsUploading(false);
    }
  };

  // Confirm and Save into Personal Library
  const handleConfirmImport = async (replaceExisting = false) => {
    if (!parsedData || isSaving) return;
    setIsSaving(true);
    setImportError(null);

    try {
      const res = await fetch("/api/user/import-letterboxd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "confirm_import",
          replaceExisting,
          parsedData,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (data?.requiresReplacement) {
        setReplacementPrompt({
          existingCount: data.existingCount || 0,
          message:
            data.message ||
            "You already have a Letterboxd import. To import a new archive, your previous imported Letterboxd data must first be replaced.",
        });
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || `Failed to commit import (HTTP ${res.status})`);
      }

      setReplacementPrompt(null);
      setImportSuccessMessage(
        `Successfully imported ${data.importedCount} cinematic records! Your central taste profile has been calibrated to "${data.archetype?.title || "The Eclectic Observer"}".`
      );
      setImportPreview(null);
      setParsedData(null);
      setImportFile(null);
      // Refresh user's library view
      fetchLibrary();
      onLibraryUpdated?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to persist import.";
      setImportError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 min-w-0 max-w-full overflow-x-clip">
      {/* 1. Compact Library Header & Import Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-white/8">
        <div>
          <h2 className="font-cinzel text-lg sm:text-xl font-bold text-[#EDEAE3]">
            My Film Library
          </h2>
          <p className="text-xs text-[#77777F]">
            Browse, search, and filter your watched films, series, ratings, and reviews.
          </p>
        </div>

        {isOwnProfile && (
          <button
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Letterboxd (.zip)</span>
          </button>
        )}
      </div>

      {/* 2. Search & Filter Bar */}
      <div className="space-y-3 min-w-0 max-w-full">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 min-w-0 max-w-full">
          {/* Status Category Pills */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#17171B] border border-white/8 overflow-x-auto no-scrollbar max-w-full min-w-0">
            {([
              { id: "watched", label: `Watched (${statsLoaded ? stats.totalWatched : "—"})` },
              { id: "all", label: `All (${statsLoaded ? stats.totalItems : "—"})` },
              { id: "reviews", label: `Reviews (${statsLoaded ? stats.totalReviews : "—"})` },
              { id: "watchlist", label: `Watchlist (${statsLoaded ? stats.totalWatchlist : "—"})` },
              { id: "favorites", label: `Favorites (${statsLoaded ? stats.totalFavorites : "—"})` },
              { id: "liked", label: `Liked (${statsLoaded ? stats.totalLiked : "—"})` },
            ] as const).map((cat) => (
              <button
                key={cat.id}
                onClick={() => {
                  setStatusFilter(cat.id);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium uppercase tracking-wider transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === cat.id
                    ? "bg-[#791B24] text-white font-semibold shadow-sm"
                    : "text-[#92979E] hover:text-[#E4E5E7]"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Media Type Switcher (All / Movies / TV Shows) + Search + Mobile Filter Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center p-1 rounded-xl bg-[#17171B] border border-white/8">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "movie", label: "Movies" },
                  { id: "tv", label: "TV Shows" },
                ] as const
              ).map((mt) => (
                <button
                  key={mt.id}
                  type="button"
                  onClick={() => {
                    setMediaTypeFilter(mt.id);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    mediaTypeFilter === mt.id
                      ? "bg-[#24272B] text-[#E4E5E7]"
                      : "text-[#92979E] hover:text-[#E4E5E7]"
                  }`}
                >
                  {mt.label}
                </button>
              ))}
            </div>

            <div className="relative min-w-[180px] flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-[#92979E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                placeholder="Title, original, director, actor..."
                className="w-full pl-8 pr-3 py-2 rounded-lg bg-[#111214] border border-white/[0.08] text-xs text-[#E4E5E7] placeholder-[#92979E]/70 focus:outline-none focus:border-white/25"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowMobileFilters((p) => !p)}
              className="lg:hidden px-3 py-2 rounded-lg bg-[#111214] border border-white/[0.08] text-xs text-[#E4E5E7] flex items-center gap-1.5 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#A62633]" />
              <span>Filters{activeFilterChips.length > 0 ? ` (${activeFilterChips.length})` : ""}</span>
            </button>
          </div>
        </div>

        {/* Compact Multi-Facet Filter Bar (Always visible on desktop, collapsible on mobile) */}
        <div
          className={`${
            showMobileFilters ? "grid" : "hidden lg:grid"
          } grid-cols-2 sm:grid-cols-3 lg:grid-cols-8 gap-2 p-3 rounded-2xl bg-[#17171B]/90 border border-white/8`}
        >
          {/* Country */}
          <select
            aria-label="Filter by country"
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/60 cursor-pointer"
          >
            <option value="all">All Countries</option>
            {countryOptions.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {/* Language */}
          <select
            aria-label="Filter by language"
            value={languageFilter}
            onChange={(e) => {
              setLanguageFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/60 cursor-pointer"
          >
            <option value="all">All Languages</option>
            {languageOptions.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          {/* Genre */}
          <select
            aria-label="Filter by genre"
            value={genreFilter}
            onChange={(e) => {
              setGenreFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/60 cursor-pointer"
          >
            <option value="all">All Genres</option>
            {genreOptions.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          {/* User Rating Bucket */}
          <select
            aria-label="Filter by user rating range"
            value={ratingBucket}
            onChange={(e) => {
              setRatingBucket(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/60 cursor-pointer"
          >
            <option value="all">Any Rating</option>
            <option value="4-5">4–5 ★</option>
            <option value="3-4">3–4 ★</option>
            <option value="2-3">2–3 ★</option>
            <option value="1-2">1–2 ★</option>
            <option value="0-1">0–1 ★</option>
            <option value="unrated">Unrated</option>
          </select>

          {/* Decade */}
          <select
            aria-label="Filter by decade"
            value={decadeFilter}
            onChange={(e) => {
              setDecadeFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/60 cursor-pointer"
          >
            <option value="all">All Decades</option>
            <option value="2020">2020s</option>
            <option value="2010">2010s</option>
            <option value="2000">2000s</option>
            <option value="1990">1990s</option>
            <option value="1980">1980s</option>
            <option value="classic">Pre-1980</option>
          </select>

          {/* Release Year Range */}
          <div className="flex items-center gap-1">
            <input
              type="number"
              min={1900}
              max={2030}
              value={yearFrom}
              onChange={(e) => {
                setYearFrom(e.target.value);
                setPage(1);
              }}
              placeholder="From"
              aria-label="Release year from"
              className="w-1/2 px-2 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]/60"
            />
            <input
              type="number"
              min={1900}
              max={2030}
              value={yearTo}
              onChange={(e) => {
                setYearTo(e.target.value);
                setPage(1);
              }}
              placeholder="To"
              aria-label="Release year to"
              className="w-1/2 px-2 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]/60"
            />
          </div>

          {/* Watched Year */}
          <select
            aria-label="Filter by watched year"
            value={watchedYearFilter}
            onChange={(e) => {
              setWatchedYearFilter(e.target.value);
              setPage(1);
            }}
            className="px-2.5 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/60 cursor-pointer"
          >
            <option value="all">Watched Year</option>
            {watchedYearOptions.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
          </select>

          {/* Sort Selector */}
          <select
            aria-label="Sort library"
            value={`${sortBy}-${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split("-") as [typeof sortBy, typeof sortOrder];
              setSortBy(sb);
              setSortOrder(so);
              setPage(1);
            }}
            className="px-2.5 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/60 cursor-pointer"
          >
            <option value="watched_date-desc">Recently Watched</option>
            <option value="release_year-desc">Newest Release</option>
            <option value="release_year-asc">Oldest Release</option>
            <option value="rating-desc">Highest Rated</option>
            <option value="rating-asc">Lowest Rated</option>
            <option value="title-asc">Title (A–Z)</option>
          </select>
        </div>

        {/* Active Filter Chips + Matching Count */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-mono text-[#A1A1AA] mr-1">
              {filteredItems.length} {filteredItems.length === 1 ? "title" : "titles"}
            </span>
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => {
                  chip.clear();
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/35 text-[#C5A46D] text-[11px] hover:bg-[#C5A46D]/25 cursor-pointer"
              >
                <span>{chip.label}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
          </div>

          {activeFilterChips.length > 0 && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-[11px] font-mono text-[#C5A46D] hover:underline cursor-pointer"
            >
              Clear All Filters
            </button>
          )}
        </div>
      </div>

      {/* 3. Grid of Items */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {Array.from({ length: 12 }).map((_, idx) => (
            <div key={idx} className="aspect-[2/3] rounded-2xl bg-[#17171B] border border-white/8 animate-pulse" />
          ))}
        </div>
      ) : loadError ? (
        <div className="p-12 rounded-3xl bg-[#17171B]/50 border border-white/8 text-center space-y-4">
          <p className="text-sm text-[#EDEAE3]">{loadError}</p>
          <button
            type="button"
            onClick={() => void fetchLibrary()}
            className="px-5 py-2 rounded-xl bg-[#C5A46D] text-[#09090B] font-semibold text-xs uppercase tracking-wider cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="p-14 rounded-3xl bg-[#17171B]/50 border border-white/8 text-center space-y-4">
          <Film className="w-12 h-12 text-[#77777F] mx-auto opacity-50" />
          <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">No Matching Titles</h3>
          <p className="text-xs text-[#77777F] max-w-md mx-auto">
            {activeFilterChips.length > 0
              ? "No titles match your selected filters and search query."
              : isOwnProfile
              ? "Your personal library is empty. Import your Letterboxd archive or rate films across CINNOIR to start building your vault."
              : "This curator's library does not contain any titles matching this category."}
          </p>
          {activeFilterChips.length > 0 ? (
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-5 py-2.5 rounded-xl bg-[#C5A46D] text-[#09090B] font-semibold text-xs tracking-wider uppercase cursor-pointer"
            >
              Clear All Filters
            </button>
          ) : (
            isOwnProfile && (
              <button
                onClick={() => setIsImportModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-[#C5A46D] text-[#09090B] font-semibold text-xs tracking-wider uppercase cursor-pointer"
              >
                Import Letterboxd Archive
              </button>
            )
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {items.map((item) => {
            const isExpanded = expandedReviewId === item.id;
            const itemSlug = item.tmdbId ? String(item.tmdbId) : item.mediaId;
            const targetHref = item.mediaType === "tv" ? `/tv/${itemSlug}` : `/movie/${itemSlug}`;

            return (
              <div
                key={item.id}
                className="group relative flex flex-col rounded-2xl bg-[#17171B] border border-white/8 hover:border-[#C5A46D]/40 transition-colors overflow-hidden shadow-sm"
              >
                {/* Poster / Backdrop */}
                {isOwnProfile && actionMenuId === item.id && (
                  <div className="p-2 bg-[#0B0C0E] border-b border-white/10 space-y-1 text-[11px]">
                    {item.isWatched && (
                      <button
                        type="button"
                        onClick={() => void handleLibraryAction(item, "unwatch")}
                        className="w-full text-left px-2 py-1 rounded hover:bg-white/[0.06] text-[#EDEAE3] cursor-pointer"
                      >
                        Remove watched status
                      </button>
                    )}
                    {typeof item.rating === "number" && item.rating > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleLibraryAction(item, "delete_rating")}
                        className="w-full text-left px-2 py-1 rounded hover:bg-white/[0.06] text-[#EDEAE3] cursor-pointer"
                      >
                        Remove rating
                      </button>
                    )}
                    {item.reviewText && (
                      <button
                        type="button"
                        onClick={() => void handleLibraryAction(item, "delete_review")}
                        className="w-full text-left px-2 py-1 rounded hover:bg-white/[0.06] text-[#EDEAE3] cursor-pointer"
                      >
                        Delete review
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleLibraryAction(item, "remove_all")}
                      className="w-full text-left px-2 py-1 rounded hover:bg-[#791B24]/30 text-[#E05260] cursor-pointer"
                    >
                      Remove all activity
                    </button>
                  </div>
                )}
                <Link
                  href={targetHref}
                  className="relative aspect-[2/3] w-full bg-[#09090B] overflow-hidden block cursor-pointer"
                >
                  <MediaImage
                    src={
                      item.posterPath
                        ? item.posterPath.startsWith("http")
                          ? item.posterPath
                          : `https://image.tmdb.org/t/p/w500${item.posterPath}`
                        : null
                    }
                    alt={item.title}
                    title={item.title}
                    type={item.mediaType === "tv" ? "tv" : "movie"}
                    fill
                    sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 16vw"
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                  />

                  {/* Media Type Pill (top-right) */}
                  <span className="absolute top-2 right-2 z-10 px-1.5 py-0.5 rounded bg-[#09090B]/90 border border-white/10 text-[9px] font-mono uppercase text-[#EDEAE3] flex items-center gap-1">
                    {item.mediaType === "tv" ? (
                      <>
                        <Tv className="w-2.5 h-2.5 text-[#DFCA9F]" /> TV
                      </>
                    ) : (
                      <>
                        <Film className="w-2.5 h-2.5 text-[#C5A46D]" /> Film
                      </>
                    )}
                  </span>

                  {isOwnProfile && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setActionMenuId((cur) => (cur === item.id ? null : item.id));
                      }}
                      title="Edit or remove activity"
                      aria-label={`Manage ${item.title}`}
                      className="absolute bottom-2 right-2 z-20 p-1.5 rounded-lg bg-[#09090B]/85 hover:bg-[#791B24] border border-white/15 text-[#EDEAE3] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {/* Badges Over Poster */}
                  <div className="absolute top-2 left-2 flex flex-col gap-1 z-10">
                    {item.isFavorite && (
                      <span className="p-1 rounded-lg bg-[#C5A46D] text-[#09090B] shadow-sm" title="Profile Favorite">
                        <Star className="w-3 h-3 fill-current" />
                      </span>
                    )}
                    {item.isLiked && (
                      <span className="p-1 rounded-lg bg-[#722D35] text-[#EDEAE3] shadow-sm" title="Liked Film">
                        <Heart className="w-3 h-3 fill-current" />
                      </span>
                    )}
                  </div>

                  {/* Rating Tag */}
                  {item.rating && (
                    <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-lg bg-[#09090B]/90 border border-[#C5A46D]/40 text-[#C5A46D] font-mono text-[10px] font-bold flex items-center gap-1 z-10">
                      <Star className="w-2.5 h-2.5 fill-[#C5A46D]" />
                      <span>{item.rating.toFixed(1)}</span>
                    </div>
                  )}
                </Link>

                {/* Details */}
                <div className="p-3 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <Link href={targetHref} className="block">
                      <h4 className="text-xs font-semibold text-[#EDEAE3] line-clamp-1 group-hover:text-[#C5A46D] transition-colors" title={item.title}>
                        {item.title}
                      </h4>
                    </Link>
                    <div className="flex items-center justify-between text-[10px] text-[#77777F] font-mono mt-0.5">
                      <span>{item.releaseYear || "—"}</span>
                      {item.watchedDate && (
                        <span>{new Date(item.watchedDate).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</span>
                      )}
                    </div>
                    {(item.country || (item.genres && item.genres.length > 0)) && (
                      <div className="flex flex-wrap items-center gap-1 mt-1.5">
                        {item.country && (
                          <span className="px-1.5 py-0.5 rounded bg-white/5 text-[9px] text-[#A1A1AA] truncate max-w-[90px]">
                            {item.country}
                          </span>
                        )}
                        {item.genres?.[0] && (
                          <span className="px-1.5 py-0.5 rounded bg-white/5 text-[9px] text-[#A1A1AA] truncate max-w-[80px]">
                            {item.genres[0]}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Review Snippet Toggle */}
                  {item.reviewText && (
                    <div className="pt-2 border-t border-white/5">
                      <button
                        onClick={() => setExpandedReviewId(isExpanded ? null : item.id)}
                        className="w-full flex items-center justify-between text-[10px] text-[#C5A46D] hover:underline cursor-pointer"
                      >
                        <span className="flex items-center gap-1">
                          <MessageSquare className="w-2.5 h-2.5" />
                          <span>Review</span>
                        </span>
                        {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      </button>

                      {isExpanded && (
                        <div className="mt-2 p-2.5 rounded-xl bg-[#09090B] border border-white/5 text-[11px] text-[#EDEAE3]/90 leading-relaxed max-h-48 overflow-y-auto space-y-1">
                          <p className="italic font-serif">&ldquo;{item.reviewText}&rdquo;</p>
                          {item.letterboxdUri && (
                            <a
                              href={item.letterboxdUri}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[9px] text-[#77777F] hover:text-[#C5A46D]"
                            >
                              <span>View on Letterboxd</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-6 border-t border-white/8">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-4 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] disabled:opacity-40 cursor-pointer"
          >
            Previous
          </button>
          <span className="text-xs font-mono text-[#77777F]">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-4 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] disabled:opacity-40 cursor-pointer"
          >
            Next
          </button>
        </div>
      )}

      {/* 4. Letterboxd Import Modal */}
      {isImportModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#17171B] border border-white/10 rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            {/* Close Button */}
            <button
              onClick={() => {
                setIsImportModalOpen(false);
                setImportPreview(null);
                setParsedData(null);
                setImportFile(null);
                setImportError(null);
                setImportSuccessMessage(null);
              }}
              className="absolute top-5 right-5 p-2 rounded-xl bg-[#09090B] text-[#77777F] hover:text-[#EDEAE3] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#C5A46D] text-xs font-mono uppercase tracking-widest">
                <Upload className="w-4 h-4" />
                <span>Account Archive Ingestion</span>
              </div>
              <h3 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3]">
                Import Letterboxd Archive
              </h3>
              <p className="text-xs text-[#77777F]">
                Upload your Letterboxd export ZIP file to import your full history into your CINNOIR personal vault.
              </p>
            </div>

            {/* Success Message */}
            {importSuccessMessage && (
              <div className="p-4 rounded-2xl bg-[#C5A46D]/15 border border-[#C5A46D]/40 text-[#C5A46D] text-xs space-y-1">
                <div className="font-semibold flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  <span>Import Completed Successfully</span>
                </div>
                <p className="text-[#EDEAE3]/80">{importSuccessMessage}</p>
              </div>
            )}

            {/* Error Message */}
            {importError && (
              <div className="p-4 rounded-2xl bg-red-950/40 border border-red-500/30 text-red-400 text-xs">
                {importError}
              </div>
            )}

            {/* Dropzone */}
            {!importPreview && (
              <label className="flex flex-col items-center justify-center p-8 sm:p-12 border-2 border-dashed border-white/10 hover:border-[#C5A46D]/50 rounded-3xl bg-[#09090B]/60 transition-all cursor-pointer group">
                <input
                  type="file"
                  accept=".zip,.csv"
                  onChange={handleFileSelect}
                  disabled={isUploading}
                  className="hidden"
                />
                {isUploading ? (
                  <div className="flex flex-col items-center space-y-2">
                    <Loader2 className="w-8 h-8 animate-spin text-[#C5A46D]" />
                    <span className="text-xs text-[#EDEAE3] font-medium">Parsing archive files...</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center space-y-2 text-center">
                    <Upload className="w-8 h-8 text-[#77777F] group-hover:text-[#C5A46D] transition-colors" />
                    <span className="text-xs font-medium text-[#EDEAE3]">
                      Click to browse or drop your Letterboxd ZIP here
                    </span>
                    <span className="text-[10px] text-[#77777F]">
                      Supports ratings.csv, diary.csv, watched.csv, reviews.csv, watchlist.csv & profile.csv (Max 25MB)
                    </span>
                  </div>
                )}
              </label>
            )}

            {/* Preview Breakdown */}
            {importPreview && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#09090B] border border-white/5 space-y-3">
                  <div className="flex items-center justify-between border-b border-white/5 pb-2">
                    <span className="text-xs font-mono text-[#C5A46D] uppercase">Detected Archive Contents</span>
                    <span className="text-[10px] text-[#77777F] font-mono">
                      {importPreview.detectedFiles.join(", ")}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                    <div className="p-2.5 rounded-xl bg-[#17171B]">
                      <span className="text-[9px] uppercase text-[#77777F] font-mono">Watched</span>
                      <div className="text-lg font-bold text-[#EDEAE3] font-cinzel">
                        {importPreview.counts.totalUniqueWatched}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#17171B]">
                      <span className="text-[9px] uppercase text-[#77777F] font-mono">Ratings</span>
                      <div className="text-lg font-bold text-[#C5A46D] font-cinzel">
                        {importPreview.counts.ratings}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#17171B]">
                      <span className="text-[9px] uppercase text-[#77777F] font-mono">Reviews</span>
                      <div className="text-lg font-bold text-[#EDEAE3] font-cinzel">
                        {importPreview.counts.reviews}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-[#17171B]">
                      <span className="text-[9px] uppercase text-[#77777F] font-mono">Watchlist</span>
                      <div className="text-lg font-bold text-[#EDEAE3] font-cinzel">
                        {importPreview.counts.watchlist}
                      </div>
                    </div>
                  </div>

                  {/* Profile Favorites Sample */}
                  {importPreview.favoriteFilms && importPreview.favoriteFilms.length > 0 && (
                    <div className="pt-2 border-t border-white/5">
                      <span className="text-[10px] font-mono uppercase text-[#77777F]">
                        Profile Favorites Identified ({importPreview.favoriteFilms.length})
                      </span>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {importPreview.favoriteFilms.map((fav, i) => (
                          <span
                            key={i}
                            className="px-2 py-0.5 rounded-md bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[10px] text-[#C5A46D]"
                          >
                            {fav.name || fav.uri.split("/").filter(Boolean).pop()}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {replacementPrompt && (
                  <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 space-y-3 text-xs">
                    <p className="font-semibold text-amber-200">{replacementPrompt.message}</p>
                    <p className="text-amber-200/80">
                      Existing Letterboxd records ({replacementPrompt.existingCount}) will be replaced. Manually added ratings, reviews, and trackers will be preserved.
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleConfirmImport(true)}
                        className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#09090B] font-bold cursor-pointer disabled:opacity-50"
                      >
                        {isSaving ? "Replacing..." : "Replace existing Letterboxd import"}
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => setReplacementPrompt(null)}
                        className="px-4 py-2 rounded-xl bg-[#09090B] border border-white/10 text-[#A1A1AA] hover:text-[#EDEAE3] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    onClick={() => {
                      setImportPreview(null);
                      setParsedData(null);
                      setImportFile(null);
                      setReplacementPrompt(null);
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#77777F] hover:text-[#EDEAE3] cursor-pointer"
                  >
                    Select Different File
                  </button>
                  <button
                    onClick={() => void handleConfirmImport(false)}
                    disabled={isSaving}
                    className="px-6 py-2.5 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
                  >
                    {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                    <span>{isSaving ? "Saving into Personal Vault..." : "Confirm & Ingest Archive"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
