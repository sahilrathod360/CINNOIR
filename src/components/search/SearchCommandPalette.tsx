"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import MediaImage from "@/components/media/MediaImage";
import {
  Search,
  X,
  Star,
  History,
  ArrowRight,
  Filter,
  Loader2,
  User,
  Tv,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { MOCK_GENRES } from "@/data/mockData";
import { MediaItem, PersonSearchResult, EpisodeSearchResult } from "@/types";
import { fetchPublicWithCache } from "@/lib/publicCatalogCache";

const clientSearchCache = new Map<
  string,
  { results: MediaItem[]; people: PersonSearchResult[]; episodes: EpisodeSearchResult[] }
>();

const RECENT_SEARCHES_KEY = "cinnoir_recent_searches_v1";
const DEFAULT_RECENT_SEARCHES = [
  "Oppenheimer",
  "Dune",
  "Christopher Nolan",
  "Psychological Thriller",
];

export default function SearchCommandPalette() {
  const router = useRouter();
  const { isSearchOpen, closeSearch, cacheMedia, mediaCatalog } = useCinnoirStore();
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "movie" | "tv" | "person" | "episode">("all");
  const [liveResults, setLiveResults] = useState<MediaItem[]>([]);
  const [peopleResults, setPeopleResults] = useState<PersonSearchResult[]>([]);
  const [episodeResults, setEpisodeResults] = useState<EpisodeSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    if (typeof window === "undefined") return DEFAULT_RECENT_SEARCHES;
    try {
      const saved = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.slice(0, 6);
      }
    } catch {}
    return DEFAULT_RECENT_SEARCHES;
  });
  const inputRef = useRef<HTMLInputElement>(null);

  const saveRecentSearch = (term: string) => {
    setRecentSearches((prev) => {
      const next = [term, ...prev.filter((t) => t !== term)].slice(0, 6);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Keyboard shortcut listener (Cmd/Ctrl + K and Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (isSearchOpen) closeSearch();
        else useCinnoirStore.getState().openSearch();
      }
      if (e.key === "Escape" && isSearchOpen) {
        closeSearch();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSearchOpen, closeSearch]);

  // Focus input when opened
  useEffect(() => {
    if (isSearchOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    } else {
      // Reset transient search state when the modal closes.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuery("");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLiveResults([]);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPeopleResults([]);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEpisodeResults([]);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSearchError(null);
    }
  }, [isSearchOpen]);

  // Live debounced TMDB Universal Search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLiveResults([]);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPeopleResults([]);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEpisodeResults([]);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSearchError(null);
      return;
    }

    const cacheKey = `${filterType}::${trimmed.toLowerCase()}`;
    const cached = clientSearchCache.get(cacheKey);
    if (cached) {
      setLiveResults(cached.results);
      setPeopleResults(cached.people);
      setEpisodeResults(cached.episodes);
      setIsSearching(false);
      setSearchError(null);
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setIsSearching(true);
    setSearchError(null);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const searchUrl = `/api/media/search?query=${encodeURIComponent(trimmed)}&type=${filterType}`;
        const { data } = await fetchPublicWithCache<{
          results?: MediaItem[];
          people?: PersonSearchResult[];
          episodes?: EpisodeSearchResult[];
        }>(`search:${cacheKey}`, searchUrl, "search", controller.signal);
        const nextPayload = {
          results: Array.isArray(data.results) ? data.results : [],
          people: Array.isArray(data.people) ? data.people : [],
          episodes: Array.isArray(data.episodes) ? data.episodes : [],
        };
        if (clientSearchCache.size > 60) {
          const firstKey = clientSearchCache.keys().next().value;
          if (firstKey) clientSearchCache.delete(firstKey);
        }
        clientSearchCache.set(cacheKey, nextPayload);
        setLiveResults(nextPayload.results);
        setPeopleResults(nextPayload.people);
        setEpisodeResults(nextPayload.episodes);
      } catch (err) {
        if (!controller.signal.aborted) {
          console.error("Search failed:", err);
          setSearchError("Search request failed. Check your connection and try again.");
        }
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    }, 260);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, filterType]);

  if (!isSearchOpen) return null;

  // Search active query in liveResults and local media catalog
  const cleanQuery = query.toLowerCase().trim();
  const localMatches = cleanQuery && (filterType === "all" || filterType === "movie" || filterType === "tv")
    ? Object.values(mediaCatalog).filter((item) => {
        if (filterType === "movie" && item.type !== "movie") return false;
        if (filterType === "tv" && item.type !== "tv") return false;
        return (
          item.title?.toLowerCase().includes(cleanQuery) ||
          item.director?.toLowerCase().includes(cleanQuery) ||
          item.genres?.some((g) => g.toLowerCase().includes(cleanQuery))
        );
      })
    : [];

  const combinedMap = new Map<string, MediaItem>();
  if (filterType === "all" || filterType === "movie" || filterType === "tv") {
    liveResults.forEach((item) => combinedMap.set(item.id, item));
    localMatches.forEach((item) => {
      if (!combinedMap.has(item.id)) combinedMap.set(item.id, item);
    });
  }

  const displayMedia = cleanQuery ? Array.from(combinedMap.values()) : [];

  const matchingGenres = cleanQuery && filterType === "all"
    ? MOCK_GENRES.filter((g) => g.toLowerCase().includes(cleanQuery))
    : [];

  const handleSelectItem = (item: MediaItem) => {
    cacheMedia(item);
    saveRecentSearch(item.title);
    closeSearch();
    router.push(`/${item.type}/${item.slug}`);
  };

  const handleSelectPerson = (person: PersonSearchResult) => {
    saveRecentSearch(person.name);
    closeSearch();
    router.push(`/person/${person.id}`);
  };

  const handleSelectEpisode = (ep: EpisodeSearchResult) => {
    const label = `${ep.showTitle} S${ep.seasonNumber}E${ep.episodeNumber}`;
    saveRecentSearch(label);
    closeSearch();
    router.push(`/tv/${ep.showSlug}`);
  };

  const handleSearchGenre = (genre: string) => {
    closeSearch();
    router.push(`/discover?genre=${encodeURIComponent(genre)}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-14 sm:pt-24 px-4 bg-[#09090B]/92">
      {/* Backdrop click to dismiss */}
      <div className="absolute inset-0" onClick={closeSearch} aria-hidden="true" />

      {/* Modal Container */}
      <div className="relative w-full max-w-2xl rounded-2xl bg-[#17171B] border border-white/10 shadow-[0_25px_70px_rgba(0,0,0,0.9)] overflow-hidden z-10 flex flex-col max-h-[80vh]">
        {/* Input Bar */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-white/8 bg-[#09090B]/60">
          {isSearching ? (
            <Loader2 className="w-5 h-5 text-[#C5A46D] animate-spin shrink-0" />
          ) : (
            <Search className="w-5 h-5 text-[#C5A46D] shrink-0" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, TV shows, directors, actors, episodes..."
            className="w-full bg-transparent text-sm text-[#EDEAE3] placeholder-[#77777F] focus:outline-none"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="p-1 text-[#77777F] hover:text-[#EDEAE3] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={closeSearch}
            className="text-[11px] font-mono px-2 py-1 rounded bg-[#222228] text-[#77777F] hover:text-[#EDEAE3]"
          >
            ESC
          </button>
        </div>

        {/* Filters pills */}
        <div className="flex items-center gap-2 px-5 py-2.5 bg-[#17171B]/80 border-b border-white/5 text-xs overflow-x-auto no-scrollbar">
          <span className="text-[#77777F] flex items-center gap-1 shrink-0 text-[11px]">
            <Filter className="w-3 h-3 text-[#C5A46D]" /> Filter:
          </span>
          {(["all", "movie", "tv", "person", "episode"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={`px-3 py-1 rounded-full capitalize text-xs tracking-wide transition-all cursor-pointer shrink-0 ${
                filterType === t
                  ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                  : "bg-[#222228] text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              {t === "all"
                ? "All"
                : t === "movie"
                ? "Movies"
                : t === "tv"
                ? "TV Shows"
                : t === "person"
                ? "People"
                : "Episodes"}
            </button>
          ))}
          {query && (
            <span className="ml-auto text-[10px] font-mono text-[#C5A46D]">
              TMDB Live Index
            </span>
          )}
        </div>

        {/* Search Results Area */}
        <div className="overflow-y-auto p-4 space-y-4 flex-1">
          {/* Recent Searches (if empty query) */}
          {!query && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#77777F] px-2 font-medium">
                <span className="flex items-center gap-1.5 uppercase tracking-wider text-[10px]">
                  <History className="w-3 h-3 text-[#C5A46D]" /> Recent Searches
                </span>
                <button
                  onClick={() => {
                    setRecentSearches([]);
                    try {
                      localStorage.setItem(RECENT_SEARCHES_KEY, "[]");
                    } catch {}
                  }}
                  className="hover:text-[#EDEAE3] transition-colors text-[10px] cursor-pointer"
                >
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-2 px-1">
                {recentSearches.map((rec) => (
                  <button
                    key={rec}
                    onClick={() => setQuery(rec)}
                    className="px-3 py-1.5 rounded-lg bg-[#222228]/80 hover:bg-[#222228] text-xs text-[#EDEAE3]/80 hover:text-[#C5A46D] border border-white/5 transition-colors flex items-center gap-2 cursor-pointer"
                  >
                    <span>{rec}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Error Banner */}
          {searchError && query && (
            <div className="px-3 py-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-300">
              {searchError}
            </div>
          )}

          {/* Loading Skeleton */}
          {isSearching &&
            query &&
            displayMedia.length === 0 &&
            peopleResults.length === 0 &&
            episodeResults.length === 0 && (
              <div className="space-y-2 py-2">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-[#222228]/50 animate-pulse"
                  >
                    <div className="w-10 h-14 rounded bg-white/5 shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3.5 w-44 rounded bg-white/10" />
                      <div className="h-2.5 w-28 rounded bg-white/5" />
                    </div>
                  </div>
                ))}
              </div>
            )}

          {/* People Results (Directors, Actors, Writers) */}
          {peopleResults.length > 0 && (filterType === "all" || filterType === "person") && (
            <div className="space-y-2">
              <div className="text-[10px] uppercase tracking-widest text-[#77777F] px-2 flex items-center justify-between">
                <span>People ({peopleResults.length})</span>
                <span className="text-[10px] text-[#C5A46D]">Cast &amp; Crew</span>
              </div>
              <div className="space-y-1">
                {peopleResults.slice(0, filterType === "person" ? 12 : 4).map((person) => (
                  <div
                    key={`person-${person.id}`}
                    onClick={() => handleSelectPerson(person)}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[#222228] transition-colors cursor-pointer group border border-transparent hover:border-white/5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-10 h-10 rounded-full overflow-hidden bg-[#09090B] shrink-0 border border-white/10 flex items-center justify-center">
                        {person.profileUrl ? (
                          <Image
                            src={person.profileUrl}
                            alt={person.name}
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        ) : (
                          <User className="w-4 h-4 text-[#77777F]" />
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors truncate">
                            {person.name}
                          </span>
                          <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-[#C5A46D]/15 text-[#C5A46D] shrink-0">
                            {person.knownForDepartment || "Cinema"}
                          </span>
                        </div>
                        {person.knownForTitles.length > 0 && (
                          <p className="text-xs text-[#77777F] truncate mt-0.5">
                            Known for: {person.knownForTitles.join(", ")}
                          </p>
                        )}
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#77777F] group-hover:text-[#C5A46D] group-hover:translate-x-1 transition-all shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Media Items Results */}
          {displayMedia.length > 0 && (
            <div className="space-y-2">
              <div className="text-[10px] uppercase tracking-widest text-[#77777F] px-2 flex items-center justify-between">
                <span>Results ({displayMedia.length})</span>
                {query && <span className="text-[10px] text-[#C5A46D]">Real-time TMDB</span>}
              </div>
              <div className="space-y-1">
                {displayMedia.slice(0, 8).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => handleSelectItem(item)}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[#222228] transition-colors cursor-pointer group border border-transparent hover:border-white/5"
                  >
                    <div className="flex items-center gap-3">
                      <div className="relative w-10 h-14 rounded overflow-hidden bg-[#09090B] shrink-0 border border-white/5">
                        <MediaImage
                          src={item.posterUrl}
                          alt={item.title}
                          title={item.title}
                          type={item.type}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors">
                            {item.title}
                          </span>
                          <span className="text-[11px] text-[#77777F]">
                            ({item.releaseYear})
                          </span>
                          <span className="text-[10px] uppercase px-1.5 py-0.2 rounded bg-white/5 text-[#77777F]">
                            {item.type}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-[#77777F] mt-0.5">
                          {item.director && <span>Dir. {item.director}</span>}
                          {item.director && <span>•</span>}
                          <span className="text-[#C5A46D] flex items-center gap-1">
                            <Star className="w-3 h-3 fill-[#C5A46D]" /> {item.communityRating}
                          </span>
                          <span>•</span>
                          <span className="truncate max-w-[200px]">{item.genres.join(", ")}</span>
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#77777F] group-hover:text-[#C5A46D] group-hover:translate-x-1 transition-all" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TV Episodes Results */}
          {episodeResults.length > 0 && (filterType === "all" || filterType === "episode") && (
            <div className="space-y-2">
              <div className="text-[10px] uppercase tracking-widest text-[#77777F] px-2 flex items-center justify-between">
                <span>Episodes ({episodeResults.length})</span>
                <span className="text-[10px] text-[#C5A46D]">TV Episodes</span>
              </div>
              <div className="space-y-1">
                {episodeResults.slice(0, filterType === "episode" ? 12 : 4).map((ep) => (
                  <div
                    key={`ep-${ep.id}-${ep.seasonNumber}-${ep.episodeNumber}`}
                    onClick={() => handleSelectEpisode(ep)}
                    className="flex items-center justify-between p-2.5 rounded-xl hover:bg-[#222228] transition-colors cursor-pointer group border border-transparent hover:border-white/5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-14 h-10 rounded overflow-hidden bg-[#09090B] shrink-0 border border-white/10 flex items-center justify-center">
                        {ep.stillUrl ? (
                          <Image
                            src={ep.stillUrl}
                            alt={ep.episodeTitle}
                            fill
                            sizes="56px"
                            className="object-cover"
                          />
                        ) : (
                          <Tv className="w-4 h-4 text-[#77777F]" />
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors truncate">
                            {ep.episodeTitle}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-[#C5A46D] shrink-0">
                            S{String(ep.seasonNumber).padStart(2, "0")}E{String(ep.episodeNumber).padStart(2, "0")}
                          </span>
                        </div>
                        <p className="text-xs text-[#77777F] truncate mt-0.5">
                          {ep.showTitle}
                          {ep.airDate ? ` • ${ep.airDate}` : ""}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#77777F] group-hover:text-[#C5A46D] group-hover:translate-x-1 transition-all shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Genre Tags Suggestions */}
          {query && matchingGenres.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-white/5">
              <div className="text-[10px] uppercase tracking-widest text-[#77777F] px-2">
                Explore Genres
              </div>
              <div className="flex flex-wrap gap-2 px-1">
                {matchingGenres.map((genre) => (
                  <button
                    key={genre}
                    onClick={() => handleSearchGenre(genre)}
                    className="px-3 py-1.5 rounded-lg bg-[#222228] hover:bg-[#C5A46D]/20 hover:text-[#C5A46D] text-xs text-[#EDEAE3] border border-white/5 transition-all cursor-pointer"
                  >
                    Explore {genre}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Empty State */}
          {!isSearching &&
            query &&
            displayMedia.length === 0 &&
            peopleResults.length === 0 &&
            episodeResults.length === 0 &&
            matchingGenres.length === 0 && (
            <div className="text-center py-12 px-4 space-y-3">
              <div className="w-12 h-12 rounded-full bg-[#222228] flex items-center justify-center mx-auto text-[#77777F]">
                <Search className="w-6 h-6" />
              </div>
              <p className="text-sm font-medium text-[#EDEAE3]">No cinema matches found</p>
              <p className="text-xs text-[#77777F] max-w-sm mx-auto">
                No titles, people, or episodes matched &quot;{query}&quot;. Try searching for another film, creator, or actor.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
