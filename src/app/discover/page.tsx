"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  SlidersHorizontal,
  RotateCcw,
  Film,
  Loader2,
  X,
} from "lucide-react";
import { MediaType, MediaItem } from "@/types";
import MediaPosterCard from "@/components/media/MediaPosterCard";
import MultiGenrePicker from "@/components/discovery/MultiGenrePicker";
import { fetchPublicWithCache } from "@/lib/publicCatalogCache";

const DISCOVERY_PRESETS = [
  { id: "all", label: "All Cinema" },
  { id: "trending", label: "Trending" },
  { id: "upcoming", label: "Upcoming" },
  { id: "popular_movies", label: "Popular Movies" },
  { id: "popular_tv", label: "Popular TV" },
  { id: "hidden_gems", label: "Hidden Gems" },
];

const LANGUAGES = [
  "All Languages",
  "English",
  "Hindi",
  "Korean",
  "German",
  "French",
  "Japanese",
  "Spanish",
];

const COUNTRIES = [
  "All Countries",
  "United States",
  "India",
  "South Korea",
  "Germany",
  "France",
  "Japan",
  "United Kingdom",
];

const SORT_OPTIONS = [
  { id: "popularity_desc", label: "Most Popular" },
  { id: "rating_desc", label: "Highest Rated" },
  { id: "year_desc", label: "Newest Releases" },
  { id: "year_asc", label: "Oldest Releases" },
  { id: "title_asc", label: "Title (A–Z)" },
];

const GENRE_NAME_TO_ID: Record<string, number> = {
  Action: 28,
  Adventure: 12,
  Animation: 16,
  Comedy: 35,
  Crime: 80,
  Documentary: 99,
  Drama: 18,
  Family: 10751,
  Fantasy: 14,
  History: 36,
  Horror: 27,
  Music: 10402,
  Mystery: 9648,
  Romance: 10749,
  "Science Fiction": 878,
  Thriller: 53,
  War: 10752,
  Western: 37,
  "Psychological Thriller": 53,
  "Neo-Noir": 80,
};

function DiscoverContent() {
  const searchParams = useSearchParams();
  const initialGenre = searchParams.get("genre") || "all";
  const initialGenresParam = searchParams.get("genres") || "";
  const rawFilter = searchParams.get("filter") || "all";
  const initialFilter = rawFilter === "top_rated" ? "all" : rawFilter;
  const initialType = (searchParams.get("type") as MediaType) || "all";

  const parsedInitialGenreIds = initialGenresParam
    ? initialGenresParam
        .split(",")
        .map((s) => parseInt(s.trim(), 10))
        .filter((n) => Number.isFinite(n) && n > 0)
    : initialGenre !== "all" && GENRE_NAME_TO_ID[initialGenre]
    ? [GENRE_NAME_TO_ID[initialGenre]]
    : [];

  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");
  const [typeFilter, setTypeFilter] = useState<"all" | "movie" | "tv">(
    initialType === "movie" || initialType === "tv" ? initialType : "all"
  );
  const [presetCategory, setPresetCategory] = useState<string>(initialFilter);
  const [selectedGenre, setSelectedGenre] = useState<string>(initialGenre);
  const [selectedGenreIds, setSelectedGenreIds] = useState<number[]>(parsedInitialGenreIds);
  const [selectedLanguage, setSelectedLanguage] = useState<string>(
    searchParams.get("language") || "All Languages"
  );
  const [selectedCountry, setSelectedCountry] = useState<string>(
    searchParams.get("country") || "All Countries"
  );
  const [minRating, setMinRating] = useState<number>(
    Number(searchParams.get("minRating") || "0") || 0
  );
  const [sortBy, setSortBy] = useState<string>(
    searchParams.get("sortBy") || "popularity_desc"
  );
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const [liveMedia, setLiveMedia] = useState<MediaItem[]>([]);
  const [isLoadingLive, setIsLoadingLive] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalResults, setTotalResults] = useState(0);
  const filterSignatureRef = useRef("");

  // Sync filter state into URL cleanly without full navigation
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams();
    if (typeFilter !== "all") params.set("type", typeFilter);
    if (presetCategory !== "all") params.set("filter", presetCategory);
    if (selectedGenreIds.length > 0) params.set("genres", selectedGenreIds.join(","));
    if (selectedLanguage !== "All Languages") params.set("language", selectedLanguage);
    if (selectedCountry !== "All Countries") params.set("country", selectedCountry);
    if (minRating > 0) params.set("minRating", String(minRating));
    if (sortBy !== "popularity_desc") params.set("sortBy", sortBy);
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    const qs = params.toString();
    const nextUrl = qs ? `/discover?${qs}` : "/discover";
    window.history.replaceState(null, "", nextUrl);
  }, [
    typeFilter,
    presetCategory,
    selectedGenreIds,
    selectedLanguage,
    selectedCountry,
    minRating,
    sortBy,
    searchQuery,
  ]);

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
    ].join("|");
    const filtersChanged = filterSignature !== filterSignatureRef.current;
    const requestPage = filtersChanged ? 1 : page;

    async function loadData() {
      setIsLoadingLive(true);
      try {
        if (searchQuery.trim()) {
          const searchUrl = `/api/media/search?query=${encodeURIComponent(searchQuery)}&type=${typeFilter}&page=${requestPage}`;
          const { data } = await fetchPublicWithCache<{
            results?: MediaItem[];
            totalPages?: number;
            totalResults?: number;
          }>(searchUrl, searchUrl, "search");
          if (!cancelled && data?.results) {
            filterSignatureRef.current = filterSignature;
            if (filtersChanged) setPage(1);
            setLiveMedia((current) =>
              requestPage === 1
                ? data.results!
                : [
                    ...current,
                    ...data.results!.filter(
                      (item: MediaItem) => !current.some((ex) => ex.id === item.id)
                    ),
                  ]
            );
            setTotalPages(data.totalPages || 0);
            setTotalResults(data.totalResults || 0);
            setIsLoadingLive(false);
            return;
          }
        } else {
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
                `&genreIds=${selectedGenreIds.join(",")}&minRating=${minRating}` +
                `&language=${encodeURIComponent(selectedLanguage)}&originCountry=${encodeURIComponent(selectedCountry)}`
              : `/api/media/category?category=${encodeURIComponent(presetCategory)}&type=${typeParam}&page=${requestPage}` +
                `&sortBy=${encodeURIComponent(sortMap[sortBy] || "popularity.desc")}` +
                `&genreId=${GENRE_NAME_TO_ID[selectedGenre] || ""}&minRating=${minRating}` +
                `&language=${encodeURIComponent(selectedLanguage)}&originCountry=${encodeURIComponent(selectedCountry)}`;
          const { data } = await fetchPublicWithCache<{
            results?: MediaItem[];
            totalPages?: number;
            totalResults?: number;
          }>(discoverUrl, discoverUrl, "discover");
          if (!cancelled && data?.results) {
            filterSignatureRef.current = filterSignature;
            if (filtersChanged) setPage(1);
            setLiveMedia((current) =>
              requestPage === 1
                ? data.results!
                : [
                    ...current,
                    ...data.results!.filter(
                      (item: MediaItem) => !current.some((ex) => ex.id === item.id)
                    ),
                  ]
            );
            setTotalPages(data.totalPages || 0);
            setTotalResults(data.totalResults || 0);
            setIsLoadingLive(false);
            return;
          }
        }
      } catch (err) {
        console.warn("Discover error:", err);
      }
      if (!cancelled) {
        if (requestPage === 1) setLiveMedia([]);
        setIsLoadingLive(false);
      }
    }

    const timer = setTimeout(loadData, 160);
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
    page,
  ]);

  const activeFiltersCount =
    selectedGenreIds.length +
    (selectedLanguage !== "All Languages" ? 1 : 0) +
    (selectedCountry !== "All Countries" ? 1 : 0) +
    (minRating > 0 ? 1 : 0) +
    (sortBy !== "popularity_desc" ? 1 : 0);

  const resetFilters = () => {
    setSearchQuery("");
    setTypeFilter("all");
    setPresetCategory("all");
    setSelectedGenre("all");
    setSelectedGenreIds([]);
    setSelectedLanguage("All Languages");
    setSelectedCountry("All Countries");
    setMinRating(0);
    setSortBy("popularity_desc");
    setPage(1);
  };

  return (
    <div className="w-full min-h-screen bg-transparent text-[#F2EFE9] pb-24">
      {/* Compact Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight text-[#E4E5E7]">
            Discover Cinema
          </h1>
          <p className="text-xs sm:text-sm text-[#92979E] mt-0.5">
            {totalResults > 0
              ? `Showing ${liveMedia.length} of ${totalResults.toLocaleString("en-US")} titles`
              : "Browse films and television series with strict multi-genre and regional filtering."}
          </p>
        </div>

        {/* Format Switcher */}
        <div className="inline-flex rounded-lg bg-[#111214] border border-[#24272B] p-0.5 self-start sm:self-auto">
          {(["all", "movie", "tv"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTypeFilter(t);
                if (t === "movie" && presetCategory === "popular_tv") setPresetCategory("popular_movies");
                if (t === "tv" && presetCategory === "popular_movies") setPresetCategory("popular_tv");
                setPage(1);
              }}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                typeFilter === t
                  ? "bg-[#791B24] text-[#E4E5E7]"
                  : "text-[#92979E] hover:text-[#E4E5E7]"
              }`}
            >
              {t === "all" ? "All" : t === "movie" ? "Movies" : "TV Shows"}
            </button>
          ))}
        </div>
      </div>

      {/* Compact Sticky Filter Toolbar */}
      <div className="sticky top-14 sm:top-16 z-30 bg-[#08090A]/95 backdrop-blur-md border-y border-[#24272B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center gap-2.5">
          {/* Search Input */}
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#92979E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search title..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#111214] border border-[#24272B] text-xs text-[#E4E5E7] placeholder:text-[#92979E] focus:outline-none focus:border-[#92979E]"
            />
          </div>

          {/* Preset Pills */}
          <div className="hidden md:flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {DISCOVERY_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPresetCategory(p.id);
                  if (p.id === "popular_movies") setTypeFilter("movie");
                  if (p.id === "popular_tv") setTypeFilter("tv");
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  presetCategory === p.id
                    ? "bg-[#24272B] text-[#E4E5E7] font-semibold"
                    : "text-[#92979E] hover:text-[#E4E5E7]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Filters Drawer Toggle */}
          <div className="flex items-center gap-2 ml-auto">
            {(activeFiltersCount > 0 || searchQuery || presetCategory !== "all" || typeFilter !== "all") && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                title="Reset all filters"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setFilterDrawerOpen(true)}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                activeFiltersCount > 0
                  ? "bg-[#791B24]/25 border-[#791B24] text-[#E4E5E7]"
                  : "bg-[#111214] border-[#24272B] text-[#E4E5E7] hover:border-[#92979E]/60"
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filters</span>
              {activeFiltersCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#791B24] text-[10px] font-mono">
                  {activeFiltersCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Poster Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-8">
        {isLoadingLive && liveMedia.length === 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {Array.from({ length: 18 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[2/3] rounded-xl bg-[#111214] border border-[#24272B] animate-pulse"
              />
            ))}
          </div>
        ) : liveMedia.length === 0 ? (
          <div className="p-12 rounded-xl bg-[#111214] border border-[#24272B] text-center space-y-3 max-w-lg mx-auto my-8">
            <Film className="w-8 h-8 text-[#92979E] mx-auto" />
            <h2 className="text-base font-bold text-[#E4E5E7]">No matching titles</h2>
            <p className="text-xs text-[#92979E] leading-relaxed">
              No titles satisfied all of your active strict filters. Adjust or reset your filters to broaden the catalogue.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="px-4 py-2 rounded-lg bg-[#791B24] hover:bg-[#96232E] text-[#E4E5E7] text-xs font-semibold cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {liveMedia.map((item) => (
                <MediaPosterCard key={`${item.type}-${item.id}`} media={item} />
              ))}
            </div>

            {page < totalPages && (
              <div className="flex justify-center pt-4">
                <button
                  type="button"
                  disabled={isLoadingLive}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-6 py-2.5 rounded-lg bg-[#111214] hover:bg-[#1A1D21] border border-[#24272B] text-xs font-semibold text-[#E4E5E7] inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isLoadingLive && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isLoadingLive ? "Loading..." : "Load More"}</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Responsive Filter Drawer (Desktop Side Drawer / Mobile Bottom Sheet) */}
      {filterDrawerOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-sm flex items-end sm:items-stretch sm:justify-end"
          onClick={() => setFilterDrawerOpen(false)}
        >
          <div
            className="w-full sm:w-[420px] max-h-[85vh] sm:max-h-full bg-[#08090A] border-t sm:border-t-0 sm:border-l border-[#24272B] rounded-t-2xl sm:rounded-none p-5 sm:p-6 overflow-y-auto space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#24272B] pb-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[#E4E5E7]">
                Filter Catalogue
              </h2>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                className="p-1.5 rounded-lg text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                aria-label="Close filters"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Category Preset (especially handy on mobile where toolbar pills are hidden) */}
            <div className="space-y-2 md:hidden">
              <label className="text-[11px] font-mono uppercase tracking-wider text-[#92979E]">
                Collection Preset
              </label>
              <div className="flex flex-wrap gap-1.5">
                {DISCOVERY_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPresetCategory(p.id);
                      setPage(1);
                    }}
                    className={`px-2.5 py-1.5 rounded-md text-xs border cursor-pointer ${
                      presetCategory === p.id
                        ? "bg-[#791B24] border-[#791B24] text-[#E4E5E7]"
                        : "bg-[#111214] border-[#24272B] text-[#92979E]"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Strict Multi-Genre AND Picker (separate Movie & TV mappings) */}
            <div className="space-y-2">
              <label className="text-[11px] font-mono uppercase tracking-wider text-[#92979E]">
                Genres (Strict AND Match)
              </label>
              <MultiGenrePicker
                selectedGenreIds={selectedGenreIds}
                onChange={(ids) => {
                  setSelectedGenreIds(ids);
                  setPage(1);
                }}
                mediaType={typeFilter === "tv" ? "tv" : "movie"}
              />
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-mono uppercase tracking-wider text-[#92979E]">
                  Language
                </label>
                <select
                  value={selectedLanguage}
                  onChange={(e) => {
                    setSelectedLanguage(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#111214] border border-[#24272B] text-xs text-[#E4E5E7]"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono uppercase tracking-wider text-[#92979E]">
                  Country
                </label>
                <select
                  value={selectedCountry}
                  onChange={(e) => {
                    setSelectedCountry(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#111214] border border-[#24272B] text-xs text-[#E4E5E7]"
                >
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono uppercase tracking-wider text-[#92979E]">
                  Minimum TMDB Rating: {minRating > 0 ? `${minRating}/10` : "Any"}
                </label>
                <input
                  type="range"
                  min={0}
                  max={8.5}
                  step={0.5}
                  value={minRating}
                  onChange={(e) => {
                    setMinRating(parseFloat(e.target.value));
                    setPage(1);
                  }}
                  className="w-full accent-[#791B24]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-mono uppercase tracking-wider text-[#92979E]">
                  Sort By
                </label>
                <select
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value);
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#111214] border border-[#24272B] text-xs text-[#E4E5E7]"
                >
                  {SORT_OPTIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-4 border-t border-[#24272B] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-lg bg-[#111214] border border-[#24272B] text-xs text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                className="px-5 py-2 rounded-lg bg-[#791B24] hover:bg-[#96232E] text-xs font-semibold text-[#E4E5E7] cursor-pointer"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DiscoverPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-transparent flex items-center justify-center text-xs text-[#969BA3]">
          Loading Discover...
        </div>
      }
    >
      <DiscoverContent />
    </Suspense>
  );
}
