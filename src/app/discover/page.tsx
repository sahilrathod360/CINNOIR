"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  SlidersHorizontal,
  RotateCcw,
  Film,
  Loader2,
} from "lucide-react";
import { MOCK_GENRES } from "@/data/mockData";
import { MediaType, MediaItem } from "@/types";
import MediaPosterCard from "@/components/media/MediaPosterCard";
import MultiGenrePicker from "@/components/discovery/MultiGenrePicker";

const DISCOVERY_PRESETS = [
  { id: "all", label: "All Cinema" },
  { id: "trending", label: "Trending Now" },
  { id: "upcoming", label: "Upcoming Releases" },
  { id: "popular_movies", label: "Popular Movies" },
  { id: "popular_tv", label: "Popular TV Shows" },
  { id: "hidden_gems", label: "Hidden Gems & Underrated" },
];

const LANGUAGES = ["All Languages", "English", "Hindi", "Korean", "German", "French", "Japanese", "Spanish"];
const COUNTRIES = ["All Countries", "United States", "India", "South Korea", "Germany", "France", "Japan", "United Kingdom"];
const SORT_OPTIONS = [
  { id: "popularity_desc", label: "Most Popular" },
  { id: "rating_desc", label: "Highest Community Rating" },
  { id: "year_desc", label: "Release Year (Newest)" },
  { id: "year_asc", label: "Release Year (Oldest)" },
  { id: "title_asc", label: "Title (A-Z)" },
];

function DiscoverContent() {
  const searchParams = useSearchParams();
  const initialGenre = searchParams.get("genre") || "all";
  const initialGenresParam = searchParams.get("genres") || "";
  const rawFilter = searchParams.get("filter") || "all";
  const initialFilter = rawFilter === "top_rated" ? "all" : rawFilter;
  const initialType = (searchParams.get("type") as MediaType) || "all";

  const GENRE_NAME_TO_ID: Record<string, number> = {
    Action: 28, Adventure: 12, Animation: 16, Comedy: 35, Crime: 80,
    Documentary: 99, Drama: 18, Family: 10751, Fantasy: 14, History: 36,
    Horror: 27, Music: 10402, Mystery: 9648, Romance: 10749,
    "Science Fiction": 878, "TV Movie": 10770, Thriller: 53, War: 10752,
    Western: 37, "Psychological Thriller": 53, "Neo-Noir": 80,
  };
  const parsedInitialGenreIds = initialGenresParam
    ? initialGenresParam
        .split(",")
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => Number.isFinite(n) && n > 0)
    : initialGenre !== "all" && GENRE_NAME_TO_ID[initialGenre]
    ? [GENRE_NAME_TO_ID[initialGenre]]
    : [];

  // State
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"all" | "movie" | "tv">(
    initialType === "movie" || initialType === "tv" ? initialType : "all"
  );
  const [presetCategory, setPresetCategory] = useState<string>(initialFilter);
  const [selectedGenre, setSelectedGenre] = useState<string>(initialGenre);
  const [selectedGenreIds, setSelectedGenreIds] = useState<number[]>(parsedInitialGenreIds);
  const [selectedSubgenre, setSelectedSubgenre] = useState<string>("all");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("All Languages");
  const [selectedCountry, setSelectedCountry] = useState<string>("All Countries");
  const [minRating, setMinRating] = useState<number>(0);
  const [maxRuntime, setMaxRuntime] = useState<number>(360);
  const [sortBy, setSortBy] = useState<string>("popularity_desc");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Live TMDB state
  const [liveMedia, setLiveMedia] = useState<MediaItem[]>([]);
  const [isLoadingLive, setIsLoadingLive] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalResults, setTotalResults] = useState(0);
  const filterSignatureRef = useRef("");

  // Live TMDB API discovery
  useEffect(() => {
    let cancelled = false;
    const filterSignature = [
      typeFilter,
      presetCategory,
      selectedGenre,
      selectedGenreIds.join(","),
      selectedLanguage,
      selectedCountry,
      sortBy,
      searchQuery,
      minRating,
      maxRuntime,
    ].join("|");
    const filtersChanged = filterSignature !== filterSignatureRef.current;
    const requestPage = filtersChanged ? 1 : page;

    async function loadData() {
      setIsLoadingLive(true);
      try {
        if (searchQuery.trim()) {
          const res = await fetch(
            `/api/media/search?query=${encodeURIComponent(searchQuery)}&type=${typeFilter}`
          );
          if (res.ok) {
            const data = await res.json();
            if (!cancelled && data.results) {
              filterSignatureRef.current = filterSignature;
              if (filtersChanged) setPage(1);
              setLiveMedia((current) =>
                requestPage === 1
                  ? data.results
                  : [...current, ...data.results.filter((item: MediaItem) => !current.some((existing) => existing.id === item.id))]
              );
              setTotalPages(data.totalPages || 0);
              setTotalResults(data.totalResults || 0);
              setIsLoadingLive(false);
              return;
            }
          }
        } else {
          const genreMap: Record<string, number> = {
            Action: 28, Adventure: 12, Animation: 16, Comedy: 35, Crime: 80,
            Documentary: 99, Drama: 18, Family: 10751, Fantasy: 14, History: 36,
            Horror: 27, Music: 10402, Mystery: 9648, Romance: 10749,
            "Science Fiction": 878, "TV Movie": 10770, Thriller: 53, War: 10752,
            Western: 37, "Psychological Thriller": 53, "Neo-Noir": 80,
          };
          const sortMap: Record<string, string> = {
            popularity_desc: "popularity.desc",
            rating_desc: "vote_average.desc",
            year_desc: typeFilter === "tv" ? "first_air_date.desc" : "primary_release_date.desc",
            year_asc: typeFilter === "tv" ? "first_air_date.asc" : "primary_release_date.asc",
            title_asc: typeFilter === "tv" ? "name.asc" : "title.asc",
          };
          const typeParam =
            presetCategory === "popular_tv"
              ? "tv"
              : presetCategory === "popular_movies"
                ? "movie"
                : typeFilter;
          const discoverUrl =
            selectedGenreIds.length > 0
              ? `/api/media/discover?type=${typeParam === "tv" ? "tv" : "movie"}&page=${requestPage}` +
                `&sortBy=${encodeURIComponent(sortMap[sortBy] || "popularity.desc")}` +
                `&genreIds=${selectedGenreIds.join(",")}&minRating=${minRating}&maxRuntime=${maxRuntime}` +
                `&language=${encodeURIComponent(selectedLanguage)}&originCountry=${encodeURIComponent(selectedCountry)}`
              : `/api/media/category?category=${encodeURIComponent(presetCategory)}&type=${typeParam}&page=${requestPage}` +
                `&sortBy=${encodeURIComponent(sortMap[sortBy] || "popularity.desc")}` +
                `&genreId=${genreMap[selectedGenre] || ""}&minRating=${minRating}&maxRuntime=${maxRuntime}` +
                `&language=${encodeURIComponent(selectedLanguage)}&originCountry=${encodeURIComponent(selectedCountry)}`;
          const res = await fetch(discoverUrl);

          if (res.ok) {
            const data = await res.json();
            if (!cancelled && data.results) {
              filterSignatureRef.current = filterSignature;
              if (filtersChanged) setPage(1);
              setLiveMedia((current) =>
                requestPage === 1
                  ? data.results
                  : [...current, ...data.results.filter((item: MediaItem) => !current.some((existing) => existing.id === item.id))]
              );
              setTotalPages(data.totalPages || 0);
              setTotalResults(data.totalResults || 0);
              setIsLoadingLive(false);
              return;
            }
          }
        }
      } catch (err) {
        console.warn("Live discover error:", err);
      }
      if (!cancelled) {
        if (requestPage === 1) setLiveMedia([]);
        setIsLoadingLive(false);
      }
    }

    const timer = setTimeout(loadData, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    typeFilter,
    presetCategory,
    selectedGenre,
    selectedGenreIds,
    selectedLanguage,
    selectedCountry,
    sortBy,
    searchQuery,
    minRating,
    maxRuntime,
    page,
  ]);

  // Handle format selector with category auto-sync
  const handleTypeSelect = (type: "all" | "movie" | "tv") => {
    setTypeFilter(type);
    if (type === "movie" && presetCategory === "popular_tv") {
      setPresetCategory("popular_movies");
    } else if (type === "tv" && presetCategory === "popular_movies") {
      setPresetCategory("popular_tv");
    }
    setPage(1);
  };

  // Handle preset category selection with format auto-sync
  const handlePresetSelect = (id: string) => {
    setPresetCategory(id);
    if (id === "popular_movies") {
      setTypeFilter("movie");
    } else if (id === "popular_tv") {
      setTypeFilter("tv");
    }
    setPage(1);
  };

  // Reset all filters
  const resetFilters = () => {
    setSearchQuery("");
    setTypeFilter("all");
    setPresetCategory("all");
    setSelectedGenre("all");
    setSelectedSubgenre("all");
    setSelectedLanguage("All Languages");
    setSelectedCountry("All Countries");
    setMinRating(0);
    setMaxRuntime(360);
    setSortBy("popularity_desc");
    setPage(1);
    setTotalPages(0);
    setTotalResults(0);
  };

  const displayedMedia = liveMedia;

  return (
    <div className="w-full min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8 relative z-1">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/8 pb-8">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-2 h-2 rounded-full bg-[#C5A46D] animate-pulse" />
            <span className="text-xs uppercase tracking-[0.25em] text-[#C5A46D] font-mono">
              TMDB WORLD INDEX & REPERTORY
            </span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl md:text-5xl font-bold text-[#EDEAE3]">
            DISCOVER CINEMA
          </h1>
          <p className="text-sm text-[#77777F] mt-2 max-w-xl">
            Explore world cinema and episodic storytelling through live TMDB indexing, multi-language curations, auteur aesthetics, and thematic filtering.
          </p>
        </div>

        {/* Global Format Selector */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#17171B] border border-white/10 self-start md:self-auto">
          {(["all", "movie", "tv"] as const).map((type) => (
            <button
              key={type}
              onClick={() => handleTypeSelect(type)}
              className={`px-4 py-2 rounded-lg text-xs font-medium tracking-wide uppercase transition-all cursor-pointer ${
                typeFilter === type
                  ? "bg-[#C5A46D] text-[#09090B] font-semibold shadow-[0_0_15px_rgba(197,164,109,0.3)]"
                  : "text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              {type === "all" ? "All Formats" : type === "movie" ? "Movies" : "TV Series"}
            </button>
          ))}
        </div>
      </div>

      {/* Preset Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
        {DISCOVERY_PRESETS.map((preset) => (
          <button
            key={preset.id}
            onClick={() => handlePresetSelect(preset.id)}
            className={`px-4 py-2 rounded-xl text-xs whitespace-nowrap transition-all border cursor-pointer ${
              presetCategory === preset.id
                ? "bg-[#EDEAE3] text-[#09090B] font-semibold border-[#EDEAE3]"
                : "bg-[#17171B] text-[#77777F] border-white/8 hover:text-[#EDEAE3] hover:border-white/20"
            }`}
          >
            {preset.label}
          </button>
        ))}
      </div>

      {/* Main Filter Control Bar */}
      <div className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Keyword Search */}
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by title, director..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
            />
          </div>

          {/* Primary Genre Dropdown */}
          <div>
            <select
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D] cursor-pointer"
            >
              <option value="all">All Genres</option>
              {MOCK_GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          {/* Language Selector */}
          <div>
            <select
              value={selectedLanguage}
              onChange={(e) => setSelectedLanguage(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D] cursor-pointer"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>
          </div>

          {/* Sort By Dropdown */}
          <div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D] cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Multi-Genre Intersection Picker */}
        <div className="pt-2 border-t border-white/5">
          <MultiGenrePicker
            mediaType={typeFilter}
            selectedGenreIds={selectedGenreIds}
            onChange={(nextIds) => {
              setSelectedGenreIds(nextIds);
              setSelectedGenre("all");
            }}
          />
        </div>

        {/* Advanced Filters Expand Toggle */}
        <div className="flex items-center justify-between pt-2 border-t border-white/5">
          <button
            onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
            className="flex items-center gap-2 text-xs text-[#C5A46D] hover:underline cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>
              {showAdvancedFilters ? "Hide Fine-Tuning" : "Advanced Filters (Origin, Rating)"}
            </span>
          </button>

          <div className="flex items-center gap-3">
            {isLoadingLive && (
              <span className="text-xs text-[#C5A46D] flex items-center gap-1.5 font-mono">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Querying TMDB...
              </span>
            )}
            {liveMedia.length > 0 && !isLoadingLive && (
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#C5A46D]/15 text-[#C5A46D] border border-[#C5A46D]/30">
                TMDB Live Data
              </span>
            )}
          </div>
        </div>

        {/* Collapsible Fine-Tuning Panel */}
        {showAdvancedFilters && (
          <div className="pt-4 border-t border-white/5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-fade-in">
            {/* Origin Country */}
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider text-[#77777F]">
                Country of Origin
              </label>
              <select
                value={selectedCountry}
                onChange={(e) => setSelectedCountry(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
              >
                {COUNTRIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Minimum Community Rating */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] uppercase tracking-wider text-[#77777F]">
                <span>Minimum Rating</span>
                <span className="text-[#C5A46D] font-mono">{minRating.toFixed(1)} / 5.0</span>
              </div>
              <input
                type="range"
                min="0"
                max="4.8"
                step="0.2"
                value={minRating}
                onChange={(e) => setMinRating(parseFloat(e.target.value))}
                className="w-full accent-[#C5A46D] cursor-pointer"
              />
            </div>
          </div>
        )}

        {/* Active Filters Summary & Reset */}
        <div className="flex items-center justify-between text-xs pt-1 text-[#77777F]">
          <span>
            Showing <strong className="text-[#EDEAE3]">{displayedMedia.length}</strong> titles
          </span>
          <button
            onClick={resetFilters}
            className="flex items-center gap-1.5 hover:text-[#C5A46D] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset Filters</span>
          </button>
        </div>
      </div>

      {/* Grid of Results */}
      {displayedMedia.length > 0 ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
            {displayedMedia.map((item, idx) => (
              <MediaPosterCard key={item.id} media={item} priority={idx < 5} />
            ))}
          </div>
          {liveMedia.length > 0 && page < totalPages && (
            <div className="flex flex-col items-center gap-2 pt-4">
              <button
                type="button"
                onClick={() => setPage((current) => current + 1)}
                disabled={isLoadingLive}
                className="px-6 py-3 rounded-xl border border-[#C5A46D]/40 text-[#C5A46D] text-xs font-semibold uppercase tracking-wider hover:bg-[#C5A46D]/10 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isLoadingLive ? "Loading..." : "Load More Results"}
              </button>
              {totalResults > 0 && (
                <span className="text-[11px] text-[#77777F]">
                  {liveMedia.length} of {totalResults.toLocaleString()} titles
                </span>
              )}
            </div>
          )}
        </>
      ) : (
        /* Empty State */
        <div className="text-center py-20 p-8 rounded-2xl bg-[#17171B]/40 border border-white/5 space-y-4">
          <div className="w-14 h-14 rounded-full bg-[#222228] flex items-center justify-center mx-auto text-[#77777F]">
            <Film className="w-7 h-7" />
          </div>
          <h3 className="font-cinzel text-xl text-[#EDEAE3] font-semibold">
            No Cinema Matches
          </h3>
          <p className="text-xs text-[#77777F] max-w-md mx-auto">
            We couldn&apos;t find any titles matching your combined filter criteria. Try resetting your subgenre, language, or rating threshold.
          </p>
          <button
            onClick={resetFilters}
            className="px-5 py-2.5 rounded-xl bg-[#C5A46D] text-[#09090B] font-semibold text-xs tracking-wider uppercase hover:bg-[#DFCA9F] transition-all cursor-pointer"
          >
            Clear All Filters
          </button>
        </div>
      )}
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full min-h-[60vh] flex items-center justify-center text-xs text-[#77777F]">
          Loading CINNOIR Repertory...
        </div>
      }
    >
      <DiscoverContent />
    </Suspense>
  );
}
