"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import MediaImage from "@/components/media/MediaImage";
import {
  Film,
  Star,
  Heart,
  MessageSquare,
  Bookmark,
  Sparkles,
  Upload,
  Search,
  Filter,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Calendar,
  X,
  ExternalLink,
  RefreshCw,
  SlidersHorizontal,
} from "lucide-react";
import { UserLibraryItem } from "@/services/centralTasteEngine";
import { LetterboxdImportPreview, LetterboxdParsedData } from "@/services/letterboxdImport";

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
  // Library items state
  const [items, setItems] = useState<UserLibraryItem[]>([]);
  const [stats, setStats] = useState({
    totalItems: 0,
    totalWatched: 0,
    totalRatings: 0,
    totalReviews: 0,
    totalWatchlist: 0,
    totalFavorites: 0,
    totalLiked: 0,
    averageRating: 0,
  });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Filters state
  const [statusFilter, setStatusFilter] = useState<"all" | "watched" | "watchlist" | "favorites" | "liked" | "reviews">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"watched_date" | "rating" | "release_year" | "title">("watched_date");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [minRating, setMinRating] = useState<number | undefined>(undefined);

  // Expanded review state
  const [expandedReviewId, setExpandedReviewId] = useState<string | null>(null);

  // Import Modal State
  const [isImportModalOpen, setIsImportModalOpen] = useState(initialOpenImport);

  useEffect(() => {
    if (initialOpenImport) {
      setIsImportModalOpen(true);
    }
  }, [initialOpenImport]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get("import") === "true") {
        setIsImportModalOpen(true);
      }
    }
  }, []);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [importPreview, setImportPreview] = useState<LetterboxdImportPreview | null>(null);
  const [parsedData, setParsedData] = useState<LetterboxdParsedData | null>(null);
  const [importSuccessMessage, setImportSuccessMessage] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [replacementPrompt, setReplacementPrompt] = useState<{ existingCount: number; message: string } | null>(null);

  // Fetch Library
  const fetchLibrary = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        status: statusFilter,
        sortBy,
        sortOrder,
        page: String(page),
        pageSize: "24",
      });
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      if (minRating) params.set("minRating", String(minRating));

      const res = await fetch(`/api/user/library?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setTotalPages(data.totalPages || 1);
        if (data.stats) setStats(data.stats);
      }
    } catch (err) {
      console.error("Failed to fetch library:", err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery, sortBy, sortOrder, minRating, page]);

  useEffect(() => {
    fetchLibrary();
  }, [fetchLibrary]);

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
    <div className="space-y-8 animate-fade-in">
      {/* 1. Header Metrics Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-[#17171B] border border-white/8 space-y-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#C5A46D]/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#C5A46D] text-xs font-mono uppercase tracking-widest">
              <Film className="w-4 h-4" />
              <span>Personal Cinematic Vault</span>
            </div>
            <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3]">
              My Film Library
            </h2>
            <p className="text-xs text-[#77777F] max-w-xl">
              Your genuine cinematic journey—every rated masterpiece, reviewed revelation, diary entry, and watchlist ambition.
            </p>
          </div>

          {isOwnProfile && (
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs tracking-wider uppercase transition-all shadow-md cursor-pointer self-start sm:self-auto"
            >
              <Upload className="w-4 h-4" />
              <span>Import Letterboxd Archive</span>
            </button>
          )}
        </div>

        {/* Metric Badges */}
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-2">
          <div className="p-3.5 rounded-2xl bg-[#09090B] border border-white/5 space-y-0.5">
            <span className="text-[10px] font-mono uppercase text-[#77777F]">Watched</span>
            <div className="text-xl font-cinzel font-bold text-[#EDEAE3]">{stats.totalWatched}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#09090B] border border-white/5 space-y-0.5">
            <span className="text-[10px] font-mono uppercase text-[#77777F]">Rated</span>
            <div className="text-xl font-cinzel font-bold text-[#C5A46D] flex items-center gap-1">
              <Star className="w-4 h-4 fill-[#C5A46D]" />
              <span>{stats.totalRatings}</span>
            </div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#09090B] border border-white/5 space-y-0.5">
            <span className="text-[10px] font-mono uppercase text-[#77777F]">Reviews</span>
            <div className="text-xl font-cinzel font-bold text-[#EDEAE3]">{stats.totalReviews}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#09090B] border border-white/5 space-y-0.5">
            <span className="text-[10px] font-mono uppercase text-[#77777F]">Watchlist</span>
            <div className="text-xl font-cinzel font-bold text-[#EDEAE3]">{stats.totalWatchlist}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#09090B] border border-white/5 space-y-0.5">
            <span className="text-[10px] font-mono uppercase text-[#77777F]">Favorites</span>
            <div className="text-xl font-cinzel font-bold text-[#C5A46D]">{stats.totalFavorites}</div>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#09090B] border border-white/5 space-y-0.5">
            <span className="text-[10px] font-mono uppercase text-[#77777F]">Mean Rating</span>
            <div className="text-xl font-cinzel font-bold text-[#EDEAE3]">
              {stats.averageRating > 0 ? `${stats.averageRating}★` : "—"}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Search & Filter Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Status Category Pills */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-[#17171B] border border-white/8 overflow-x-auto no-scrollbar">
          {[
            { id: "all", label: `All (${stats.totalItems})` },
            { id: "watched", label: `Watched (${stats.totalWatched})` },
            { id: "reviews", label: `Reviews (${stats.totalReviews})` },
            { id: "watchlist", label: `Watchlist (${stats.totalWatchlist})` },
            { id: "favorites", label: `Favorites (${stats.totalFavorites})` },
            { id: "liked", label: `Liked (${stats.totalLiked})` },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                setStatusFilter(cat.id as any);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === cat.id
                  ? "bg-[#C5A46D] text-[#09090B] font-bold shadow-sm"
                  : "text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Search & Sort Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search Box */}
          <div className="relative min-w-[200px] flex-1 sm:flex-initial">
            <Search className="w-3.5 h-3.5 text-[#77777F] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search library title..."
              className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]/60"
            />
          </div>

          {/* Min Rating Filter */}
          <select
            value={minRating ?? ""}
            onChange={(e) => {
              setMinRating(e.target.value ? Number(e.target.value) : undefined);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/60 cursor-pointer"
          >
            <option value="">Any Rating</option>
            <option value="4.5">4.5★ Masterpieces</option>
            <option value="4.0">4.0★ and above</option>
            <option value="3.5">3.5★ and above</option>
            <option value="3.0">3.0★ and above</option>
          </select>

          {/* Sort Selector */}
          <select
            value={`${sortBy}-${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split("-") as [any, any];
              setSortBy(sb);
              setSortOrder(so);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]/60 cursor-pointer"
          >
            <option value="watched_date-desc">Recently Watched</option>
            <option value="rating-desc">Highest Rated</option>
            <option value="rating-asc">Lowest Rated</option>
            <option value="release_year-desc">Release Year (Newest)</option>
            <option value="release_year-asc">Release Year (Oldest)</option>
            <option value="title-asc">Title (A-Z)</option>
          </select>
        </div>
      </div>

      {/* 3. Grid of Items */}
      {loading ? (
        <div className="p-16 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#C5A46D]" />
          <p className="text-xs font-mono text-[#77777F] uppercase tracking-widest">
            Synchronizing Personal Film Vault...
          </p>
        </div>
      ) : items.length === 0 ? (
        <div className="p-16 rounded-3xl bg-[#17171B]/50 border border-white/8 text-center space-y-4">
          <Film className="w-12 h-12 text-[#77777F] mx-auto opacity-50" />
          <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">No Titles Found</h3>
          <p className="text-xs text-[#77777F] max-w-md mx-auto">
            {searchQuery || minRating
              ? "No films match your search and rating criteria. Try adjusting your filters."
              : isOwnProfile
              ? "Your personal library is empty. Import your Letterboxd archive or rate films across CINNOIR to start building your vault."
              : "This curator's library does not contain any films matching this category."}
          </p>
          {isOwnProfile && !searchQuery && (
            <button
              onClick={() => setIsImportModalOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-[#C5A46D] text-[#09090B] font-semibold text-xs tracking-wider uppercase cursor-pointer"
            >
              Import Letterboxd Archive
            </button>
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
                className="group relative flex flex-col rounded-2xl bg-[#17171B] border border-white/8 hover:border-[#C5A46D]/40 transition-all overflow-hidden shadow-sm"
              >
                {/* Poster / Backdrop */}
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
                    <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-lg bg-black/80 backdrop-blur-md border border-[#C5A46D]/40 text-[#C5A46D] font-mono text-[10px] font-bold flex items-center gap-1 z-10">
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
