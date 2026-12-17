"use client";

import { useState, useEffect } from "react";
import {
  Edit3,
  Check,
  Search,
  Loader2,
  Trash2,
  ChevronUp,
  ChevronDown,
  Film,
  Tv,
} from "lucide-react";
import { UserProfile, MediaItem } from "@/types";
import { dedupeCanonicalFavoriteIds } from "@/lib/mediaIdentity";
import { MOCK_GENRES } from "@/data/mockData";
import { requestJson } from "@/lib/api-client";

interface EditProfileModalProps {
  userProfile: UserProfile;
  mediaCatalog: Record<string, MediaItem>;
  onSave: (updated: Partial<UserProfile>) => void;
  onClose: () => void;
  onCacheMedia?: (media: MediaItem) => void;
}

const normalizeFavoriteIds = (ids: string[] | undefined): string[] =>
  Array.from(new Set(ids || [])).slice(0, 5);

export default function EditProfileModal({
  userProfile,
  mediaCatalog,
  onSave,
  onClose,
  onCacheMedia,
}: EditProfileModalProps) {
  const [editDisplayName, setEditDisplayName] = useState(userProfile.displayName);
  const [editUsername, setEditUsername] = useState(userProfile.username);
  const [editBio, setEditBio] = useState(userProfile.bio);
  const [editLocation, setEditLocation] = useState(userProfile.location || "");
  const [editGenres, setEditGenres] = useState<string[]>(userProfile.favoriteGenres || []);
  const [editIsPrivate, setEditIsPrivate] = useState(userProfile.isPrivate);
  const [editAvatarUrl, setEditAvatarUrl] = useState(userProfile.avatarUrl);

  const [editFavoriteMovieIds, setEditFavoriteMovieIds] = useState<string[]>(
    dedupeCanonicalFavoriteIds(
      normalizeFavoriteIds(
        userProfile.favoriteMovieIds?.length
          ? userProfile.favoriteMovieIds
          : userProfile.favoriteMediaIds.filter(
              (id) => mediaCatalog[id]?.type === "movie"
            )
      ),
      mediaCatalog,
      "movie",
      4
    )
  );

  const [editFavoriteTVIds, setEditFavoriteTVIds] = useState<string[]>(
    dedupeCanonicalFavoriteIds(
      normalizeFavoriteIds(
        userProfile.favoriteTVIds?.length
          ? userProfile.favoriteTVIds
          : userProfile.favoriteMediaIds.filter(
              (id) => mediaCatalog[id]?.type === "tv"
            )
      ),
      mediaCatalog,
      "tv",
      4
    )
  );

  const [movieSearch, setMovieSearch] = useState("");
  const [movieResults, setMovieResults] = useState<MediaItem[]>([]);
  const [isSearchingMovies, setIsSearchingMovies] = useState(false);

  const [tvSearch, setTvSearch] = useState("");
  const [tvResults, setTvResults] = useState<MediaItem[]>([]);
  const [isSearchingTv, setIsSearchingTv] = useState(false);

  // Debounced TMDB Movie Search
  useEffect(() => {
    if (!movieSearch.trim()) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearchingMovies(true);
      try {
        const data = await requestJson<{ results?: MediaItem[] }>(
          `/api/media/search?query=${encodeURIComponent(movieSearch.trim())}&type=movie`,
          { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) }
        );
        if (!controller.signal.aborted) setMovieResults(Array.isArray(data.results) ? data.results : []);
      } catch {
        // Ignored if aborted
      } finally {
        if (!controller.signal.aborted) setIsSearchingMovies(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [movieSearch]);

  // Debounced TMDB TV Search
  useEffect(() => {
    if (!tvSearch.trim()) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearchingTv(true);
      try {
        const data = await requestJson<{ results?: MediaItem[] }>(
          `/api/media/search?query=${encodeURIComponent(tvSearch.trim())}&type=tv`,
          { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) }
        );
        if (!controller.signal.aborted) setTvResults(Array.isArray(data.results) ? data.results : []);
      } catch {
        // Ignored if aborted
      } finally {
        if (!controller.signal.aborted) setIsSearchingTv(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [tvSearch]);

  const favoriteMedia = (ids: string[]) =>
    ids
      .map((id) => mediaCatalog[id])
      .filter((item): item is MediaItem => Boolean(item));

  const moveFavorite = (type: "movie" | "tv", index: number, direction: "up" | "down") => {
    const list = type === "movie" ? [...editFavoriteMovieIds] : [...editFavoriteTVIds];
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;
    if (type === "movie") setEditFavoriteMovieIds(list);
    else setEditFavoriteTVIds(list);
  };

  const removeFavorite = (type: "movie" | "tv", id: string) => {
    if (type === "movie") {
      setEditFavoriteMovieIds(editFavoriteMovieIds.filter((item) => item !== id));
    } else {
      setEditFavoriteTVIds(editFavoriteTVIds.filter((item) => item !== id));
    }
  };

  const addFavorite = (item: MediaItem) => {
    if (onCacheMedia) onCacheMedia(item);
    const nextCatalog = { ...mediaCatalog, [item.id]: item };
    if (item.type === "movie") {
      const next = dedupeCanonicalFavoriteIds([...editFavoriteMovieIds, item.id], nextCatalog, "movie", 4);
      if (next.length > editFavoriteMovieIds.length) {
        setEditFavoriteMovieIds(next);
        setMovieSearch("");
        setMovieResults([]);
      }
    } else {
      const next = dedupeCanonicalFavoriteIds([...editFavoriteTVIds, item.id], nextCatalog, "tv", 4);
      if (next.length > editFavoriteTVIds.length) {
        setEditFavoriteTVIds(next);
        setTvSearch("");
        setTvResults([]);
      }
    }
  };

  const toggleGenreSelection = (genre: string) => {
    if (editGenres.includes(genre)) {
      setEditGenres(editGenres.filter((g) => g !== genre));
    } else {
      setEditGenres([...editGenres, genre]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const favoriteMovieIds = dedupeCanonicalFavoriteIds(normalizeFavoriteIds(editFavoriteMovieIds), mediaCatalog, "movie", 4);
    const favoriteTVIds = dedupeCanonicalFavoriteIds(normalizeFavoriteIds(editFavoriteTVIds), mediaCatalog, "tv", 4);

    onSave({
      displayName: editDisplayName.trim() || userProfile.displayName,
      username: editUsername.trim().toLowerCase().replace(/[^a-z0-9_]/g, "") || userProfile.username,
      bio: editBio.trim(),
      location: editLocation.trim(),
      favoriteGenres: editGenres,
      favoriteMediaIds: [...favoriteMovieIds, ...favoriteTVIds],
      favoriteMovieIds,
      favoriteTVIds,
      isPrivate: editIsPrivate,
      avatarUrl: editAvatarUrl,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-6 sm:p-8 rounded-2xl bg-[#17171B] border border-[#C5A46D]/40 space-y-5 animate-fade-in"
    >
      <div className="flex items-center justify-between pb-3 border-b border-white/8">
        <div className="flex items-center gap-2">
          <Edit3 className="w-4 h-4 text-[#C5A46D]" />
          <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
            EDIT PROFILE & PREFERENCES
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-[#77777F] hover:text-[#EDEAE3] cursor-pointer"
        >
          Cancel
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
            Display Name
          </label>
          <input
            type="text"
            value={editDisplayName}
            onChange={(e) => setEditDisplayName(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
            required
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
            Username
          </label>
          <input
            type="text"
            value={editUsername}
            onChange={(e) => setEditUsername(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
            required
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
          Biography
        </label>
        <textarea
          rows={3}
          value={editBio}
          onChange={(e) => setEditBio(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D] leading-relaxed"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
            Location
          </label>
          <input
            type="text"
            value={editLocation}
            onChange={(e) => setEditLocation(e.target.value)}
            placeholder="e.g. Mumbai, India"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
            Profile Picture (Gallery / File Explorer or URL)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <label className="px-3.5 py-2.5 rounded-xl bg-[#C5A46D]/15 hover:bg-[#C5A46D]/25 border border-[#C5A46D]/35 text-xs font-semibold text-[#C5A46D] cursor-pointer transition-colors shrink-0">
              <span>Upload Photo</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    const img = new window.Image();
                    img.onload = () => {
                      const size = 256;
                      const canvas = document.createElement("canvas");
                      canvas.width = size;
                      canvas.height = size;
                      const ctx = canvas.getContext("2d");
                      if (!ctx) return;
                      const minSide = Math.min(img.width, img.height);
                      const sx = (img.width - minSide) / 2;
                      const sy = (img.height - minSide) / 2;
                      ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
                      setEditAvatarUrl(canvas.toDataURL("image/jpeg", 0.85));
                    };
                    if (typeof reader.result === "string") img.src = reader.result;
                  };
                  reader.readAsDataURL(file);
                }}
              />
            </label>
            <input
              type="url"
              value={editAvatarUrl}
              onChange={(e) => setEditAvatarUrl(e.target.value)}
              placeholder="Or paste image URL (https://...)"
              className="flex-1 min-w-[160px] px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
            />
            {editAvatarUrl && (
              <div className="w-10 h-10 rounded-xl overflow-hidden bg-black shrink-0 border border-white/10">
                <img
                  src={editAvatarUrl}
                  alt="Avatar preview"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Favorite Genres Selection */}
      <div className="space-y-2 pt-2 border-t border-white/8">
        <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F] block">
          Curated Preferred Genres
        </label>
        <div className="flex flex-wrap gap-1.5">
          {MOCK_GENRES.map((g) => {
            const isSelected = editGenres.includes(g);
            return (
              <button
                type="button"
                key={g}
                onClick={() => toggleGenreSelection(g)}
                className={`px-3 py-1 rounded-full text-xs transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                    : "bg-[#09090B] text-[#77777F] border border-white/8 hover:border-white/20 hover:text-[#EDEAE3]"
                }`}
              >
                {g}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top 5 Favorite Movies Selection */}
      <div className="space-y-3 pt-3 border-t border-white/8">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F] flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5 text-[#C5A46D]" /> Top 4 Favorite Movies ({editFavoriteMovieIds.length}/4)
          </label>
          <span className="text-[10px] text-[#77777F]">Search live TMDB titles or select below</span>
        </div>

        <div className="space-y-2">
          {favoriteMedia(editFavoriteMovieIds).map((item, index) => (
            <div
              key={item.id}
              className="flex items-center justify-between p-2.5 rounded-xl bg-[#09090B] border border-white/8"
            >
              <div className="flex items-center gap-2.5 overflow-hidden">
                <span className="w-5 text-center font-mono text-xs text-[#C5A46D] font-bold">
                  #{index + 1}
                </span>
                <div className="w-8 h-10 rounded bg-[#17171B] overflow-hidden shrink-0">
                  <img
                    src={item.posterUrl}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="truncate">
                  <span className="text-xs font-semibold text-[#EDEAE3] block truncate">
                    {item.title}
                  </span>
                  <span className="text-[10px] text-[#77777F] font-mono">
                    {item.releaseYear} • {item.genres.slice(0, 2).join(", ")}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => moveFavorite("movie", index, "up")}
                  disabled={index === 0}
                  className="p-1 rounded text-[#77777F] hover:text-[#EDEAE3] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveFavorite("movie", index, "down")}
                  disabled={index === editFavoriteMovieIds.length - 1}
                  className="p-1 rounded text-[#77777F] hover:text-[#EDEAE3] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeFavorite("movie", item.id)}
                  className="p-1 rounded text-red-400 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {editFavoriteMovieIds.length < 4 && (
          <div className="relative pt-1">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#77777F] absolute left-3 top-3 pointer-events-none" />
              <input
                type="text"
                value={movieSearch}
                onChange={(e) => { setMovieResults([]); setIsSearchingMovies(false); setMovieSearch(e.target.value); }}
                placeholder="Search TMDB movies to add..."
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
              />
              {isSearchingMovies && (
                <Loader2 className="w-3.5 h-3.5 text-[#C5A46D] animate-spin absolute right-3 top-3" />
              )}
            </div>

            {movieResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-[#09090B] border border-white/10 rounded-xl shadow-2xl z-20 divide-y divide-white/5">
                {movieResults.slice(0, 6).map((res) => (
                  <button
                    type="button"
                    key={res.id}
                    onClick={() => addFavorite(res)}
                    className="w-full p-2.5 flex items-center justify-between hover:bg-white/5 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <div className="w-6 h-8 rounded bg-[#17171B] overflow-hidden shrink-0">
                        <img
                          src={res.posterUrl}
                          alt={res.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-xs text-[#EDEAE3] truncate">{res.title}</span>
                      <span className="text-[10px] text-[#77777F] font-mono">({res.releaseYear})</span>
                    </div>
                    <span className="text-[10px] text-[#C5A46D] font-mono px-2 py-0.5 rounded bg-[#C5A46D]/10">
                      Add
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Top 5 Favorite TV Shows Selection */}
      <div className="space-y-3 pt-3 border-t border-white/8">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F] flex items-center gap-1.5">
            <Tv className="w-3.5 h-3.5 text-[#C5A46D]" /> Top 4 Favorite TV Shows ({editFavoriteTVIds.length}/4)
          </label>
          <span className="text-[10px] text-[#77777F]">Search live TMDB series or select below</span>
        </div>

        <div className="space-y-2">
          {favoriteMedia(editFavoriteTVIds).map((item, index) => (
            <div
              key={item.id}
              className="flex items-center justify-between p-2.5 rounded-xl bg-[#09090B] border border-white/8"
            >
              <div className="flex items-center gap-2.5 overflow-hidden">
                <span className="w-5 text-center font-mono text-xs text-[#C5A46D] font-bold">
                  #{index + 1}
                </span>
                <div className="w-8 h-10 rounded bg-[#17171B] overflow-hidden shrink-0">
                  <img
                    src={item.posterUrl}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="truncate">
                  <span className="text-xs font-semibold text-[#EDEAE3] block truncate">
                    {item.title}
                  </span>
                  <span className="text-[10px] text-[#77777F] font-mono">
                    {item.releaseYear} • {item.genres.slice(0, 2).join(", ")}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => moveFavorite("tv", index, "up")}
                  disabled={index === 0}
                  className="p-1 rounded text-[#77777F] hover:text-[#EDEAE3] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveFavorite("tv", index, "down")}
                  disabled={index === editFavoriteTVIds.length - 1}
                  className="p-1 rounded text-[#77777F] hover:text-[#EDEAE3] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeFavorite("tv", item.id)}
                  className="p-1 rounded text-red-400 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {editFavoriteTVIds.length < 4 && (
          <div className="relative pt-1">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#77777F] absolute left-3 top-3 pointer-events-none" />
              <input
                type="text"
                value={tvSearch}
                onChange={(e) => { setTvResults([]); setIsSearchingTv(false); setTvSearch(e.target.value); }}
                placeholder="Search TMDB TV shows to add..."
                className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
              />
              {isSearchingTv && (
                <Loader2 className="w-3.5 h-3.5 text-[#C5A46D] animate-spin absolute right-3 top-3" />
              )}
            </div>

            {tvResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-[#09090B] border border-white/10 rounded-xl shadow-2xl z-20 divide-y divide-white/5">
                {tvResults.slice(0, 6).map((res) => (
                  <button
                    type="button"
                    key={res.id}
                    onClick={() => addFavorite(res)}
                    className="w-full p-2.5 flex items-center justify-between hover:bg-white/5 text-left transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <div className="w-6 h-8 rounded bg-[#17171B] overflow-hidden shrink-0">
                        <img
                          src={res.posterUrl}
                          alt={res.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="text-xs text-[#EDEAE3] truncate">{res.title}</span>
                      <span className="text-[10px] text-[#77777F] font-mono">({res.releaseYear})</span>
                    </div>
                    <span className="text-[10px] text-[#C5A46D] font-mono px-2 py-0.5 rounded bg-[#C5A46D]/10">
                      Add
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Privacy Option */}
      <div className="flex items-center justify-between p-3.5 rounded-xl bg-[#09090B] border border-white/8">
        <div>
          <span className="text-xs font-semibold text-[#EDEAE3] block">
            Private Profile & Vault
          </span>
          <p className="text-[11px] text-[#77777F]">
            Keep ratings, watchlists, and activity visible only to yourself.
          </p>
        </div>
        <input
          type="checkbox"
          checked={editIsPrivate}
          onChange={(e) => setEditIsPrivate(e.target.checked)}
          className="w-4 h-4 accent-[#C5A46D] cursor-pointer"
        />
      </div>

      {/* Submit Actions */}
      <div className="pt-2 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 rounded-xl text-xs text-[#77777F] hover:text-[#EDEAE3] cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-5 py-2 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer shadow-[0_0_15px_rgba(197,164,109,0.3)]"
        >
          <Check className="w-3.5 h-3.5" />
          <span>Save Changes</span>
        </button>
      </div>
    </form>
  );
}
