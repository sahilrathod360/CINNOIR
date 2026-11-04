"use client";

import { useState, useMemo, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  User,
  Star,
  Bookmark,
  MessageSquare,
  ListOrdered,
  Sparkles,
  Plus,
  Share2,
  Calendar,
  Lock,
  Globe,
  Film,
  Tv,
  Check,
  X,
  Trash2,
  Edit3,
  BarChart2,
  PieChart,
  Clock,
  Eye,
  TrendingUp,
  MapPin,
  Camera,
  Search,
  Loader2,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { MOCK_MEDIA, MOCK_GENRES } from "@/data/mockData";
import { MediaItem, StarRatingValue } from "@/types";
import MediaPosterCard from "@/components/media/MediaPosterCard";
import MediaImage from "@/components/media/MediaImage";

interface ProfileClientProps {
  username?: string;
  isOwnProfile?: boolean;
}

export default function ProfileClient({
  username = "sahilrathod",
  isOwnProfile = true,
}: ProfileClientProps) {
  const {
    userProfile,
    updateProfile,
    userRatings,
    watchlist,
    reviews,
    customLists,
    createCustomList,
    deleteCustomList,
    trackedShows,
    trackedMovies,
    calculateLiveTasteProfile,
    mediaCatalog,
    cacheMedia,
  } = useCinnoirStore();

  const [activeTab, setActiveTab] = useState<
    "overview" | "analytics" | "rated" | "reviews" | "lists"
  >("overview");

  // Profile Edit State
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState(userProfile.displayName);
  const [editUsername, setEditUsername] = useState(userProfile.username);
  const [editBio, setEditBio] = useState(userProfile.bio);
  const [editLocation, setEditLocation] = useState(userProfile.location || "");
  const [editGenres, setEditGenres] = useState<string[]>(userProfile.favoriteGenres);
  const [editIsPrivate, setEditIsPrivate] = useState(userProfile.isPrivate);
  const [editAvatarUrl, setEditAvatarUrl] = useState(userProfile.avatarUrl);
  const [editFavoriteMovieIds, setEditFavoriteMovieIds] = useState<string[]>(
    userProfile.favoriteMovieIds || userProfile.favoriteMediaIds.filter((id) => MOCK_MEDIA.find((m) => m.id === id)?.type === "movie")
  );
  const [editFavoriteTVIds, setEditFavoriteTVIds] = useState<string[]>(
    userProfile.favoriteTVIds || userProfile.favoriteMediaIds.filter((id) => MOCK_MEDIA.find((m) => m.id === id)?.type === "tv")
  );
  const [favoriteSearchType, setFavoriteSearchType] = useState<"movie" | "tv">("movie");
  const [favoriteSearch, setFavoriteSearch] = useState("");
  const [favoriteResults, setFavoriteResults] = useState<MediaItem[]>([]);
  const [isSearchingFavorites, setIsSearchingFavorites] = useState(false);

  // Custom List Creator Modal State
  const [isCreateListOpen, setIsCreateListOpen] = useState(false);
  const [listTitle, setListTitle] = useState("");
  const [listDesc, setListDesc] = useState("");
  const [listIsPrivate, setListIsPrivate] = useState(false);
  const [selectedMediaForList, setSelectedMediaForList] = useState<string[]>([]);

  // 1. Calculate Real Metrics from Zustand Store
  const totalRatingsCount = Object.keys(userRatings).length;
  const userReviews = reviews.filter(
    (r) => r.authorUsername === userProfile.username || r.authorUsername === "sahilrathod"
  );
  const totalReviewsCount = userReviews.length;

  const watchedMoviesCount = Object.values(watchlist).filter(
    (item) => item.status === "watched"
  ).length;

  const watchingShowsCount = Object.values(trackedShows).filter(
    (s) => s.status === "watching" || s.status === "completed"
  ).length;

  const totalEpisodesWatched = useMemo(() => {
    let count = 0;
    Object.values(trackedShows).forEach((s) => {
      count += s.watchedEpisodeIds.length;
    });
    return count;
  }, [trackedShows]);

  const tasteProfile = calculateLiveTasteProfile();

  // 2. Rated Media Items resolved from catalog
  const ratedItems = useMemo(() => {
    return Object.entries(userRatings)
      .map(([mediaId, rec]) => {
        const item = MOCK_MEDIA.find((m) => m.id === mediaId);
        return item
          ? {
              media: item,
              rating: rec.rating,
              ratedAt: rec.ratedAt,
            }
          : null;
      })
      .filter(Boolean) as { media: MediaItem; rating: StarRatingValue; ratedAt: string }[];
  }, [userRatings]);

  // 3. Rating Analytics Calculations (1-5 stars)
  const ratingDistribution = useMemo(() => {
    const counts: Record<StarRatingValue, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    Object.values(userRatings).forEach((r) => {
      if (counts[r.rating] !== undefined) {
        counts[r.rating]++;
      }
    });
    const total = Object.values(userRatings).length;
    return ([5, 4, 3, 2, 1] as StarRatingValue[]).map((star) => ({
      star,
      count: counts[star],
      percentage: total > 0 ? Math.round((counts[star] / total) * 100) : 0,
    }));
  }, [userRatings]);

  const averagePersonalRating = useMemo(() => {
    const ratings = Object.values(userRatings);
    if (ratings.length === 0) return 0;
    const sum = ratings.reduce((acc, curr) => acc + curr.rating, 0);
    return Number((sum / ratings.length).toFixed(1));
  }, [userRatings]);

  // 4. Genre Breakdown from actual rated items
  const genreBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    ratedItems.forEach(({ media }) => {
      media.genres.forEach((g) => {
        counts[g] = (counts[g] || 0) + 1;
      });
    });
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return Object.entries(counts)
      .map(([name, count]) => ({
        name,
        count,
        percentage: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [ratedItems]);

  // Handle Save Profile
  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      displayName: editDisplayName.trim() || userProfile.displayName,
      username: editUsername.trim().toLowerCase().replace(/[^a-z0-9_]/g, "") || userProfile.username,
      bio: editBio.trim(),
      location: editLocation.trim(),
      favoriteGenres: editGenres,
      favoriteMediaIds: [...editFavoriteMovieIds, ...editFavoriteTVIds],
      favoriteMovieIds: editFavoriteMovieIds,
      favoriteTVIds: editFavoriteTVIds,
      isPrivate: editIsPrivate,
      avatarUrl: editAvatarUrl,
    });
    setIsEditingProfile(false);
  };

  useEffect(() => {
    if (!favoriteSearch.trim() || !isEditingProfile) {
      setFavoriteResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setIsSearchingFavorites(true);
      try {
        const response = await fetch(
          `/api/media/search?query=${encodeURIComponent(favoriteSearch.trim())}&type=${favoriteSearchType}`
        );
        if (!response.ok) throw new Error(`Favorite search failed with ${response.status}`);
        const data = await response.json();
        const results = Array.isArray(data.results) ? data.results : [];
        results.forEach((item: MediaItem) => cacheMedia(item));
        setFavoriteResults(results);
      } catch (error) {
        console.error("Unable to search TMDB favorites:", error);
        setFavoriteResults([]);
      } finally {
        setIsSearchingFavorites(false);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [favoriteSearch, favoriteSearchType, isEditingProfile, cacheMedia]);

  const favoriteMedia = (ids: string[]) =>
    ids
      .map((id) => mediaCatalog[id] || MOCK_MEDIA.find((item) => item.id === id))
      .filter((item): item is MediaItem => Boolean(item));

  const toggleFavorite = (item: MediaItem) => {
    const setter = item.type === "movie" ? setEditFavoriteMovieIds : setEditFavoriteTVIds;
    const current = item.type === "movie" ? editFavoriteMovieIds : editFavoriteTVIds;
    if (current.includes(item.id)) {
      setter(current.filter((id) => id !== item.id));
    } else if (current.length < 5) {
      setter([...current, item.id]);
    }
  };

  const toggleGenreSelection = (genre: string) => {
    if (editGenres.includes(genre)) {
      setEditGenres(editGenres.filter((g) => g !== genre));
    } else {
      setEditGenres([...editGenres, genre]);
    }
  };

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    if (!listTitle.trim()) return;

    createCustomList(
      listTitle.trim(),
      listDesc.trim(),
      listIsPrivate,
      selectedMediaForList
    );

    setListTitle("");
    setListDesc("");
    setListIsPrivate(false);
    setSelectedMediaForList([]);
    setIsCreateListOpen(false);
  };

  return (
    <div className="w-full min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10">
      {/* 1. HERO PROFILE CARD */}
      <div className="p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-[#17171B] via-[#141418] to-[#09090B] border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#C5A46D]/10 rounded-full blur-[100px] pointer-events-none" />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
          {/* Avatar & Identifiers */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="relative group">
              <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden bg-[#09090B] border-2 border-[#C5A46D]/40 flex items-center justify-center shadow-xl">
                {userProfile.avatarUrl ? (
                  <Image
                    src={userProfile.avatarUrl}
                    alt={userProfile.displayName}
                    width={96}
                    height={96}
                    className="object-cover w-full h-full"
                  />
                ) : (
                  <span className="font-cinzel text-3xl font-bold text-[#C5A46D]">
                    {userProfile.displayName.charAt(0)}
                  </span>
                )}
              </div>
              {isOwnProfile && (
                <button
                  onClick={() => setIsEditingProfile(true)}
                  className="absolute -bottom-1 -right-1 p-1.5 rounded-lg bg-[#C5A46D] text-[#09090B] shadow-md hover:bg-[#DFCA9F] transition-all cursor-pointer"
                  title="Edit Avatar"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3]">
                  {userProfile.displayName}
                </h1>
                <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/5 text-[#77777F]">
                  @{userProfile.username}
                </span>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-[#C5A46D]/15 text-[#C5A46D] border border-[#C5A46D]/30">
                  {userProfile.isPrivate ? "Private Vault" : "Public Profile"}
                </span>
              </div>

              <p className="text-xs text-[#EDEAE3]/80 max-w-xl leading-relaxed">
                {userProfile.bio}
              </p>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#77777F] pt-1 font-mono">
                {userProfile.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#C5A46D]" />
                    {userProfile.location}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#C5A46D]" />
                  Member since {userProfile.joinedDate}
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3 self-stretch sm:self-auto">
            {isOwnProfile ? (
              <button
                onClick={() => setIsEditingProfile(!isEditingProfile)}
                className="px-4 py-2.5 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs transition-all shadow-[0_0_15px_rgba(197,164,109,0.2)] flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            ) : (
              <span className="text-xs text-[#77777F] font-mono">Verified Member</span>
            )}
          </div>
        </div>

        {/* Favorite Genres Tags */}
        {userProfile.favoriteGenres.length > 0 && (
          <div className="mt-6 pt-6 border-t border-white/5 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#77777F] mr-2">
              Signature Tastes:
            </span>
            {userProfile.favoriteGenres.map((g) => (
              <span
                key={g}
                className="text-xs px-2.5 py-1 rounded-lg bg-[#09090B] border border-white/8 text-[#EDEAE3]"
              >
                {g}
              </span>
            ))}
          </div>
        )}
      </div>

      <section className="space-y-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.25em] text-[#C5A46D] font-mono">
            MY CINEMATIC FAVOURITES
          </p>
          <h2 className="font-cinzel text-2xl font-bold text-[#EDEAE3] mt-1">
            Personal Top Fives
          </h2>
        </div>
        {([
          ["FAVOURITE MOVIES", userProfile.favoriteMovieIds || []],
          ["FAVOURITE TV SHOWS", userProfile.favoriteTVIds || []],
        ] as const).map(([label, ids]) => (
          <div key={label} className="space-y-3">
            <h3 className="text-xs uppercase tracking-widest text-[#77777F] font-mono">{label}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              {favoriteMedia([...ids]).map((item, index) => (
                <Link href={`/${item.type}/${item.slug}`} key={item.id} className="group space-y-2">
                  <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[#17171B] border border-white/10">
                    <MediaImage src={item.posterUrl} alt={item.title} title={item.title} type={item.type} className="object-cover group-hover:scale-105 transition-transform" />
                    <span className="absolute top-2 left-2 w-6 h-6 rounded-full bg-[#09090B]/85 text-[#C5A46D] text-xs font-mono flex items-center justify-center">{index + 1}</span>
                  </div>
                  <p className="text-xs text-[#EDEAE3] line-clamp-1 group-hover:text-[#C5A46D]">{item.title}</p>
                  <p className="text-[10px] text-[#77777F]">{item.releaseYear}</p>
                </Link>
              ))}
              {ids.length === 0 && (
                <p className="col-span-full p-6 rounded-xl bg-[#17171B]/50 border border-white/5 text-xs text-[#77777F]">
                  No favourites selected yet.
                </p>
              )}
            </div>
          </div>
        ))}
      </section>

      {/* 2. PROFILE EDIT FORM DRAWER (WHEN ACTIVE) */}
      {isEditingProfile && (
        <form
          onSubmit={handleSaveProfile}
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
              onClick={() => setIsEditingProfile(false)}
              className="text-xs text-[#77777F] hover:text-[#EDEAE3]"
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
                Location / Country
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
                Profile Image URL
              </label>
              <input
                type="url"
                value={editAvatarUrl}
                onChange={(e) => setEditAvatarUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
              />
            </div>
          </div>

          {/* Favorite Genres Selector */}
          <div className="space-y-2">
            <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F] block">
              Favorite Cinema Genres
            </label>
            <div className="flex flex-wrap gap-2">
              {MOCK_GENRES.map((genre) => {
                const isSelected = editGenres.includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => toggleGenreSelection(genre)}
                    className={`px-3 py-1 rounded-lg text-xs transition-all cursor-pointer ${
                      isSelected
                        ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                        : "bg-[#09090B] text-[#77777F] border border-white/5 hover:text-[#EDEAE3]"
                    }`}
                  >
                    {genre}
                  </button>
                );
              })}
            </div>

            <div className="space-y-4 pt-4 border-t border-white/5">
              <div>
                <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F] block">
                  My Cinematic Favourites
                </label>
                <p className="text-[11px] text-[#77777F] mt-1">Choose up to five movies and five TV shows. Rankings follow the order shown.</p>
              </div>
              <div className="flex gap-2">
                {(["movie", "tv"] as const).map((type) => (
                  <button
                    type="button"
                    key={type}
                    onClick={() => setFavoriteSearchType(type)}
                    className={`px-3 py-1.5 rounded-lg text-xs ${favoriteSearchType === type ? "bg-[#C5A46D] text-[#09090B]" : "bg-[#09090B] text-[#77777F] border border-white/10"}`}
                  >
                    {type === "movie" ? "Favourite Movies" : "Favourite TV Shows"}
                  </button>
                ))}
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F]" />
                <input
                  value={favoriteSearch}
                  onChange={(event) => setFavoriteSearch(event.target.value)}
                  placeholder={`Search TMDB ${favoriteSearchType === "movie" ? "movies" : "TV shows"}...`}
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
                />
                {isSearchingFavorites && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#C5A46D] animate-spin" />}
              </div>
              {favoriteResults.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {favoriteResults.map((item) => {
                    const selectedIds = item.type === "movie" ? editFavoriteMovieIds : editFavoriteTVIds;
                    const selected = selectedIds.includes(item.id);
                    return (
                      <button type="button" key={item.id} onClick={() => toggleFavorite(item)} className={`text-left rounded-xl overflow-hidden border ${selected ? "border-[#C5A46D]" : "border-white/10"} bg-[#09090B]`}>
                        <div className="relative aspect-[2/3]">
                          <MediaImage src={item.posterUrl} alt={item.title} title={item.title} type={item.type} className="object-cover" />
                        </div>
                        <div className="p-2">
                          <p className="text-xs text-[#EDEAE3] line-clamp-1">{item.title}</p>
                          <p className="text-[10px] text-[#77777F]">{item.releaseYear} {selected ? "• Selected" : ""}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {[...editFavoriteMovieIds, ...editFavoriteTVIds].map((id, index) => {
                  const item = mediaCatalog[id] || MOCK_MEDIA.find((media) => media.id === id);
                  if (!item) return null;
                  return (
                    <div key={id} className="flex items-center gap-2 rounded-lg bg-[#09090B] border border-white/5 p-2 text-[10px] text-[#EDEAE3]">
                      <span className="text-[#C5A46D] font-mono">{index + 1}</span>
                      <span className="truncate">{item.title}</span>
                      <button type="button" onClick={() => toggleFavorite(item)} className="ml-auto text-[#77777F] hover:text-[#EDEAE3]" aria-label={`Remove ${item.title}`}>
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Privacy Toggle */}
          <div className="flex items-center justify-between pt-2 border-t border-white/5">
            <div>
              <span className="text-xs font-semibold text-[#EDEAE3] block">
                Make Profile Private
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
              onClick={() => setIsEditingProfile(false)}
              className="px-4 py-2 rounded-xl text-xs text-[#77777F] hover:text-[#EDEAE3]"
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
      )}

      {/* 3. METRIC COUNTERS RIBBON */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-4 rounded-2xl bg-[#17171B] border border-white/8 space-y-1">
          <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F]">
            Films Watched
          </span>
          <div className="text-2xl font-cinzel font-bold text-[#EDEAE3]">
            {watchedMoviesCount}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#17171B] border border-white/8 space-y-1">
          <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F]">
            Series Active
          </span>
          <div className="text-2xl font-cinzel font-bold text-[#EDEAE3]">
            {watchingShowsCount}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#17171B] border border-white/8 space-y-1">
          <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F]">
            Episodes Tracked
          </span>
          <div className="text-2xl font-cinzel font-bold text-[#C5A46D]">
            {totalEpisodesWatched}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#17171B] border border-white/8 space-y-1">
          <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F]">
            Ratings Given
          </span>
          <div className="text-2xl font-cinzel font-bold text-[#EDEAE3]">
            {totalRatingsCount}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#17171B] border border-white/8 space-y-1">
          <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F]">
            Reviews Authored
          </span>
          <div className="text-2xl font-cinzel font-bold text-[#EDEAE3]">
            {totalReviewsCount}
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#17171B] border border-white/8 space-y-1">
          <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F]">
            Mean Rating
          </span>
          <div className="text-2xl font-cinzel font-bold text-[#C5A46D] flex items-center gap-1">
            <Star className="w-4 h-4 fill-[#C5A46D]" />
            <span>{averagePersonalRating > 0 ? averagePersonalRating : "—"}</span>
          </div>
        </div>
      </div>

      {/* 4. NAVIGATION TABS */}
      <div className="flex items-center gap-2 border-b border-white/8 pb-4 overflow-x-auto no-scrollbar">
        {[
          { id: "overview", label: "Vault Overview", icon: Eye },
          { id: "analytics", label: "Rating Analytics", icon: BarChart2 },
          { id: "rated", label: `Rated Titles (${totalRatingsCount})`, icon: Star },
          { id: "reviews", label: `Authored Reviews (${totalReviewsCount})`, icon: MessageSquare },
          { id: "lists", label: `Custom Lists (${customLists.length})`, icon: ListOrdered },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-4 py-2 rounded-xl text-xs font-medium tracking-wide transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                isActive
                  ? "bg-[#C5A46D] text-[#09090B] font-semibold shadow-[0_0_15px_rgba(197,164,109,0.3)]"
                  : "bg-[#17171B] text-[#77777F] border border-white/8 hover:text-[#EDEAE3]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 5. TAB CONTENT */}

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-8 animate-fade-in">
          {/* Taste Analysis Archetype Preview */}
          {tasteProfile && (
            <div className="p-6 sm:p-8 rounded-2xl bg-[#17171B] border border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#C5A46D]" />
                  <span className="text-[11px] uppercase tracking-widest text-[#C5A46D] font-mono">
                    CALCULATED TASTE ARCHETYPE
                  </span>
                </div>
                <Link
                  href="/taste-analysis"
                  className="text-xs text-[#C5A46D] hover:underline flex items-center gap-1 font-mono"
                >
                  <span>Full Taste Report</span>
                  <span>→</span>
                </Link>
              </div>

              <div>
                <h3 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3]">
                  {tasteProfile.archetype.title}
                </h3>
                <p className="text-xs text-[#77777F] mt-1">
                  "{tasteProfile.archetype.subtitle}"
                </p>
                <p className="text-xs text-[#EDEAE3]/80 leading-relaxed max-w-3xl mt-3">
                  {tasteProfile.archetype.description}
                </p>
              </div>
            </div>
          )}

          {/* Quick Rated Highlights Grid */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                HIGHLY RATED FAVOURITES (5★)
              </h3>
              <button
                onClick={() => setActiveTab("rated")}
                className="text-xs text-[#C5A46D] hover:underline font-mono"
              >
                View all ({totalRatingsCount})
              </button>
            </div>

            {ratedItems.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
                {ratedItems.slice(0, 4).map(({ media, rating }) => (
                  <div key={media.id} className="relative group">
                    <MediaPosterCard media={media} />
                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/85 border border-[#C5A46D]/40 text-[#C5A46D] text-[10px] font-mono flex items-center gap-1 z-20">
                      <Star className="w-2.5 h-2.5 fill-[#C5A46D]" />
                      <span>{rating}.0</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 rounded-2xl bg-[#17171B]/50 border border-white/5 text-center text-xs text-[#77777F]">
                No films or television shows rated yet. Explore the catalog and assign star ratings to populate your personal vault.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: ANALYTICS & GRAPHS (PRIORITY 4.D) */}
      {activeTab === "analytics" && (
        <div className="space-y-8 animate-fade-in">
          {totalRatingsCount > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Graph 1: Rating Distribution (1-5 stars) */}
              <div className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/5">
                  <div>
                    <h4 className="font-cinzel text-sm font-bold text-[#EDEAE3]">
                      RATING DISTRIBUTION
                    </h4>
                    <p className="text-[11px] text-[#77777F]">
                      Personal ratings assigned across 1 to 5 stars.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#C5A46D]">
                    {totalRatingsCount} Total
                  </span>
                </div>

                <div className="space-y-3 pt-2">
                  {ratingDistribution.map(({ star, count, percentage }) => (
                    <div key={star} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-[#EDEAE3] flex items-center gap-1">
                          {star} <Star className="w-3 h-3 fill-[#C5A46D] text-[#C5A46D]" />
                        </span>
                        <span className="text-[#77777F]">
                          {count} ({percentage}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#09090B] overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#C5A46D] to-[#DFCA9F] rounded-full transition-all duration-500"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Graph 2: Top Watched Genres */}
              <div className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/5">
                  <div>
                    <h4 className="font-cinzel text-sm font-bold text-[#EDEAE3]">
                      GENRE AFFINITY BREAKDOWN
                    </h4>
                    <p className="text-[11px] text-[#77777F]">
                      Calculated from your rated and tracked titles.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#C5A46D]">
                    {genreBreakdown.length} Genres
                  </span>
                </div>

                <div className="space-y-3 pt-2">
                  {genreBreakdown.map((g) => (
                    <div key={g.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-[#EDEAE3]">{g.name}</span>
                        <span className="text-[#77777F]">{g.count} titles</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#09090B] overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#722D35] to-[#C5A46D] rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, g.percentage * 2)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Graph 3: Format Ratio (Feature Films vs TV Series) */}
              <div className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4">
                <div className="pb-2 border-b border-white/5">
                  <h4 className="font-cinzel text-sm font-bold text-[#EDEAE3]">
                    FORMAT VELOCITY (FILMS VS SERIES)
                  </h4>
                  <p className="text-[11px] text-[#77777F]">
                    Ratio of feature-length cinema to episodic television.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 pt-2 text-center">
                  <div className="p-4 rounded-xl bg-[#09090B] border border-white/5 space-y-1">
                    <Film className="w-5 h-5 text-[#C5A46D] mx-auto mb-1" />
                    <span className="text-2xl font-cinzel font-bold text-[#EDEAE3]">
                      {watchedMoviesCount}
                    </span>
                    <span className="text-[10px] uppercase font-mono text-[#77777F] block">
                      Movies Watched
                    </span>
                  </div>

                  <div className="p-4 rounded-xl bg-[#09090B] border border-white/5 space-y-1">
                    <Tv className="w-5 h-5 text-[#C5A46D] mx-auto mb-1" />
                    <span className="text-2xl font-cinzel font-bold text-[#EDEAE3]">
                      {totalEpisodesWatched}
                    </span>
                    <span className="text-[10px] uppercase font-mono text-[#77777F] block">
                      Episodes Logged
                    </span>
                  </div>
                </div>
              </div>

              {/* Graph 4: Community vs Personal Rating Accuracy */}
              <div className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4">
                <div className="pb-2 border-b border-white/5">
                  <h4 className="font-cinzel text-sm font-bold text-[#EDEAE3]">
                    PERSONAL RATING CALIBRATION
                  </h4>
                  <p className="text-[11px] text-[#77777F]">
                    Comparing your mean score against TMDB worldwide averages.
                  </p>
                </div>

                <div className="space-y-4 pt-2 text-xs">
                  <div className="p-4 rounded-xl bg-[#09090B] border border-white/5 flex items-center justify-between">
                    <div>
                      <span className="text-[#EDEAE3] font-semibold block">Your Average Rating</span>
                      <span className="text-[11px] text-[#77777F]">Calculated across your personal ratings</span>
                    </div>
                    <span className="text-xl font-cinzel font-bold text-[#C5A46D] flex items-center gap-1">
                      <Star className="w-4 h-4 fill-[#C5A46D]" /> {averagePersonalRating}
                    </span>
                  </div>

                  <div className="p-4 rounded-xl bg-[#09090B] border border-white/5 flex items-center justify-between">
                    <div>
                      <span className="text-[#EDEAE3] font-semibold block">Worldwide TMDB Standard</span>
                      <span className="text-[11px] text-[#77777F]">Benchmark based on TMDB global votes</span>
                    </div>
                    <span className="text-xl font-cinzel font-bold text-[#EDEAE3]/70">
                      4.2 ★
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Proper Empty State */
            <div className="p-12 rounded-2xl bg-[#17171B] border border-white/8 text-center space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-[#09090B] border border-white/10 flex items-center justify-center mx-auto text-[#C5A46D]">
                <BarChart2 className="w-6 h-6" />
              </div>
              <h4 className="font-cinzel text-base font-bold text-[#EDEAE3]">
                INSUFFICIENT RATING DATA
              </h4>
              <p className="text-xs text-[#77777F] max-w-md mx-auto leading-relaxed">
                Your personal analytics and rating curves are computed solely from your actual ratings. Rate at least 3 movies or television shows to unlock dynamic statistics.
              </p>
              <Link
                href="/discover"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#C5A46D] text-[#09090B] font-semibold text-xs uppercase tracking-wider"
              >
                <span>Browse Catalog to Rate</span>
                <span>→</span>
              </Link>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: RATED TITLES */}
      {activeTab === "rated" && (
        <div className="space-y-6 animate-fade-in">
          <div className="flex items-center justify-between">
            <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
              YOUR RATED ENTERTAINMENT ({totalRatingsCount})
            </h3>
            <span className="text-xs text-[#77777F] font-mono">
              Persisted in Vault
            </span>
          </div>

          {ratedItems.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
              {ratedItems.map(({ media, rating }) => (
                <div key={media.id} className="relative group">
                  <MediaPosterCard media={media} />
                  <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/85 border border-[#C5A46D]/40 text-[#C5A46D] text-[10px] font-mono flex items-center gap-1 z-20">
                    <Star className="w-2.5 h-2.5 fill-[#C5A46D]" />
                    <span>{rating}.0</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 rounded-2xl bg-[#17171B]/50 border border-white/5 text-center text-xs text-[#77777F]">
              You have not rated any titles yet.
            </div>
          )}
        </div>
      )}

      {/* TAB 4: AUTHORED REVIEWS */}
      {activeTab === "reviews" && (
        <div className="space-y-6 animate-fade-in">
          <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
            AUTHORED ESSAYS & REVIEWS ({totalReviewsCount})
          </h3>

          {userReviews.length > 0 ? (
            <div className="space-y-4">
              {userReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-5 rounded-2xl bg-[#17171B] border border-white/8 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-cinzel text-sm font-bold text-[#EDEAE3]">
                        {rev.mediaTitle} ({rev.mediaYear})
                      </h4>
                      <span className="text-[11px] text-[#77777F] font-mono">
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[#C5A46D] font-mono text-xs">
                      <Star className="w-3.5 h-3.5 fill-[#C5A46D]" />
                      <span>{rev.rating}.0</span>
                    </div>
                  </div>
                  <p className="text-xs text-[#EDEAE3]/80 leading-relaxed">
                    {rev.reviewText}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 rounded-2xl bg-[#17171B]/50 border border-white/5 text-center text-xs text-[#77777F]">
              No reviews written yet. Write a review from any movie or television detail page.
            </div>
          )}
        </div>
      )}

      {/* TAB 5: CUSTOM LISTS */}
      {activeTab === "lists" && (
        <div className="space-y-6 animate-fade-in">
          <div className="flex items-center justify-between">
            <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
              CURATED CUSTOM LISTS ({customLists.length})
            </h3>
            <button
              onClick={() => setIsCreateListOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-[#C5A46D] text-[#09090B] font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create New List</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {customLists.map((list) => (
              <div
                key={list.id}
                className="p-5 rounded-2xl bg-[#17171B] border border-white/8 flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h4 className="font-cinzel text-base font-bold text-[#EDEAE3]">
                      {list.title}
                    </h4>
                    <button
                      onClick={() => deleteCustomList(list.id)}
                      className="text-[#77777F] hover:text-[#9C323D] transition-colors cursor-pointer"
                      title="Delete List"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-[#77777F] leading-relaxed">
                    {list.description}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs text-[#77777F] font-mono">
                  <span>{list.itemIds.length} titles included</span>
                  <span>{list.isPrivate ? "Private" : "Public"}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL: CREATE CUSTOM LIST */}
      {isCreateListOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="absolute inset-0" onClick={() => setIsCreateListOpen(false)} />
          <form
            onSubmit={handleCreateList}
            className="relative w-full max-w-lg rounded-2xl bg-[#17171B] border border-white/10 p-6 z-10 space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/8">
              <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
                CREATE CURATED LIST
              </h3>
              <button
                type="button"
                onClick={() => setIsCreateListOpen(false)}
                className="text-xs text-[#77777F] hover:text-[#EDEAE3]"
              >
                Close
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
                List Title
              </label>
              <input
                type="text"
                value={listTitle}
                onChange={(e) => setListTitle(e.target.value)}
                placeholder="e.g. Essential Noir Cinema of the 21st Century"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
                Description
              </label>
              <textarea
                rows={2}
                value={listDesc}
                onChange={(e) => setListDesc(e.target.value)}
                placeholder="Editorial context and curatorial notes..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
              />
            </div>

            {/* Select Titles from Catalog */}
            <div className="space-y-2">
              <label className="text-[11px] font-mono uppercase tracking-wider text-[#77777F] block">
                Include Titles from Catalog
              </label>
              <div className="space-y-1 max-h-48 overflow-y-auto pr-1">
                {MOCK_MEDIA.map((item) => {
                  const isSelected = selectedMediaForList.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (isSelected) {
                          setSelectedMediaForList(selectedMediaForList.filter((id) => id !== item.id));
                        } else {
                          setSelectedMediaForList([...selectedMediaForList, item.id]);
                        }
                      }}
                      className={`p-2.5 rounded-xl border text-xs flex items-center justify-between cursor-pointer transition-all ${
                        isSelected
                          ? "bg-[#C5A46D]/15 border-[#C5A46D] text-[#EDEAE3]"
                          : "bg-[#09090B] border-white/5 text-[#77777F] hover:text-[#EDEAE3]"
                      }`}
                    >
                      <span>{item.title} ({item.releaseYear})</span>
                      <span className="text-[10px] font-mono uppercase">{isSelected ? "Selected" : "+ Add"}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsCreateListOpen(false)}
                className="text-xs text-[#77777F] hover:text-[#EDEAE3]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs cursor-pointer"
              >
                Create List
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
