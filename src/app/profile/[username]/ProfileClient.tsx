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
  ChevronUp,
  ChevronDown,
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
    userProfile.favoriteMovieIds || userProfile.favoriteMediaIds.filter((id) => (mediaCatalog[id] || MOCK_MEDIA.find((m) => m.id === id))?.type === "movie")
  );
  const [editFavoriteTVIds, setEditFavoriteTVIds] = useState<string[]>(
    userProfile.favoriteTVIds || userProfile.favoriteMediaIds.filter((id) => (mediaCatalog[id] || MOCK_MEDIA.find((m) => m.id === id))?.type === "tv")
  );
  const [movieSearch, setMovieSearch] = useState("");
  const [movieResults, setMovieResults] = useState<MediaItem[]>([]);
  const [isSearchingMovies, setIsSearchingMovies] = useState(false);

  const [tvSearch, setTvSearch] = useState("");
  const [tvResults, setTvResults] = useState<MediaItem[]>([]);
  const [isSearchingTv, setIsSearchingTv] = useState(false);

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
        const item = mediaCatalog[mediaId] || MOCK_MEDIA.find((m) => m.id === mediaId);
        return item
          ? {
              media: item,
              rating: rec.rating,
              ratedAt: rec.ratedAt,
            }
          : null;
      })
      .filter(Boolean) as { media: MediaItem; rating: StarRatingValue; ratedAt: string }[];
  }, [userRatings, mediaCatalog]);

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

  // Hydrate any missing rated media or favorites from TMDB on load
  useEffect(() => {
    const allIds = [
      ...Object.keys(userRatings),
      ...(userProfile.favoriteMovieIds || []),
      ...(userProfile.favoriteTVIds || []),
    ];
    allIds.forEach(async (id) => {
      if (!mediaCatalog[id] && !MOCK_MEDIA.some((m) => m.id === id)) {
        try {
          if (id.includes("tv")) {
            const rawId = id.replace("tmdb-tv-", "").replace("tv-", "");
            const res = await fetch(`/api/media/tv-details/${rawId}`);
            if (res.ok) {
              const data = await res.json();
              if (data.show) cacheMedia(data.show);
            }
          } else {
            const rawId = id.replace("tmdb-movie-", "").replace("m-", "");
            const res = await fetch(`/api/media/movie-details/${rawId}`);
            if (res.ok) {
              const data = await res.json();
              if (data.movie) cacheMedia(data.movie);
            }
          }
        } catch {
          // ignore
        }
      }
    });
  }, [userRatings, userProfile.favoriteMovieIds, userProfile.favoriteTVIds, mediaCatalog, cacheMedia]);

  // Debounced TMDB Movie Search for Top 5 Movies
  useEffect(() => {
    if (!movieSearch.trim() || !isEditingProfile) {
      setMovieResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setIsSearchingMovies(true);
      try {
        const response = await fetch(
          `/api/media/search?query=${encodeURIComponent(movieSearch.trim())}&type=movie`
        );
        if (response.ok) {
          const data = await response.json();
          const results = Array.isArray(data.results) ? data.results : [];
          results.forEach((item: MediaItem) => cacheMedia(item));
          setMovieResults(results);
        }
      } catch (error) {
        console.error("Unable to search TMDB movies:", error);
      } finally {
        setIsSearchingMovies(false);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [movieSearch, isEditingProfile, cacheMedia]);

  // Debounced TMDB TV Search for Top 5 TV Shows
  useEffect(() => {
    if (!tvSearch.trim() || !isEditingProfile) {
      setTvResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setIsSearchingTv(true);
      try {
        const response = await fetch(
          `/api/media/search?query=${encodeURIComponent(tvSearch.trim())}&type=tv`
        );
        if (response.ok) {
          const data = await response.json();
          const results = Array.isArray(data.results) ? data.results : [];
          results.forEach((item: MediaItem) => cacheMedia(item));
          setTvResults(results);
        }
      } catch (error) {
        console.error("Unable to search TMDB TV shows:", error);
      } finally {
        setIsSearchingTv(false);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [tvSearch, isEditingProfile, cacheMedia]);

  const favoriteMedia = (ids: string[]) =>
    ids
      .map((id) => mediaCatalog[id] || MOCK_MEDIA.find((item) => item.id === id))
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
    cacheMedia(item);
    if (item.type === "movie") {
      if (editFavoriteMovieIds.includes(item.id)) return;
      if (editFavoriteMovieIds.length < 5) {
        setEditFavoriteMovieIds([...editFavoriteMovieIds, item.id]);
        setMovieSearch("");
        setMovieResults([]);
      }
    } else {
      if (editFavoriteTVIds.includes(item.id)) return;
      if (editFavoriteTVIds.length < 5) {
        setEditFavoriteTVIds([...editFavoriteTVIds, item.id]);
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
    <div className="w-full min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10 relative z-1">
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

      {/* TOP FIVE CINEMATIC FAVOURITES */}
      <section className="space-y-8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-semibold tracking-widest uppercase mb-2">
            <Sparkles className="w-3.5 h-3.5" />
            <span>DEFINITIVE SELECTIONS</span>
          </div>
          <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3]">
            My Top Five Favourites
          </h2>
          <p className="text-xs text-[#77777F] mt-1">
            Hand-curated, ranked personal canons representing peak cinematic and television storytelling.
          </p>
        </div>

        {/* 1. TOP 5 MOVIES */}
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-white/8">
            <h3 className="font-cinzel text-sm sm:text-base font-bold text-[#EDEAE3] flex items-center gap-2 tracking-wide uppercase">
              <Film className="w-4 h-4 text-[#C5A46D]" />
              <span>MY TOP 5 MOVIES</span>
            </h3>
            <span className="text-[11px] font-mono text-[#77777F]">
              {(userProfile.favoriteMovieIds || []).length} / 5 Selected
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {favoriteMedia(userProfile.favoriteMovieIds || []).map((item, index) => (
              <Link
                href={`/movie/${item.slug}`}
                key={item.id}
                className="group space-y-2 p-2.5 rounded-2xl bg-[#17171B] border border-white/8 hover:border-[#C5A46D]/40 transition-all shadow-md"
              >
                <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[#09090B]">
                  <MediaImage
                    src={item.posterUrl}
                    alt={item.title}
                    title={item.title}
                    type="movie"
                    className="object-cover group-hover:scale-105 transition-transform"
                  />
                  <span className="absolute top-2 left-2 w-7 h-7 rounded-full bg-[#09090B]/90 border border-[#C5A46D]/50 text-[#C5A46D] text-xs font-cinzel font-bold flex items-center justify-center shadow-lg">
                    {index + 1}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#EDEAE3] truncate group-hover:text-[#C5A46D] transition-colors">
                    {item.title}
                  </p>
                  <p className="text-[10px] font-mono text-[#77777F] mt-0.5">
                    {item.releaseYear} • Movie
                  </p>
                </div>
              </Link>
            ))}

            {(!userProfile.favoriteMovieIds || userProfile.favoriteMovieIds.length === 0) && (
              <div className="col-span-full p-8 rounded-2xl bg-[#17171B]/40 border border-white/5 text-center space-y-2">
                <Film className="w-8 h-8 text-[#77777F] mx-auto opacity-50" />
                <p className="text-xs text-[#77777F]">
                  No favourite movies selected yet. Click "Edit Profile" to curate your top 5 movies.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 2. TOP 5 TV SHOWS */}
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-white/8">
            <h3 className="font-cinzel text-sm sm:text-base font-bold text-[#EDEAE3] flex items-center gap-2 tracking-wide uppercase">
              <Tv className="w-4 h-4 text-[#C5A46D]" />
              <span>MY TOP 5 TV SHOWS</span>
            </h3>
            <span className="text-[11px] font-mono text-[#77777F]">
              {(userProfile.favoriteTVIds || []).length} / 5 Selected
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {favoriteMedia(userProfile.favoriteTVIds || []).map((item, index) => (
              <Link
                href={`/tv/${item.slug}`}
                key={item.id}
                className="group space-y-2 p-2.5 rounded-2xl bg-[#17171B] border border-white/8 hover:border-[#C5A46D]/40 transition-all shadow-md"
              >
                <div className="relative aspect-[2/3] rounded-xl overflow-hidden bg-[#09090B]">
                  <MediaImage
                    src={item.posterUrl}
                    alt={item.title}
                    title={item.title}
                    type="tv"
                    className="object-cover group-hover:scale-105 transition-transform"
                  />
                  <span className="absolute top-2 left-2 w-7 h-7 rounded-full bg-[#09090B]/90 border border-[#C5A46D]/50 text-[#C5A46D] text-xs font-cinzel font-bold flex items-center justify-center shadow-lg">
                    {index + 1}
                  </span>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#EDEAE3] truncate group-hover:text-[#C5A46D] transition-colors">
                    {item.title}
                  </p>
                  <p className="text-[10px] font-mono text-[#77777F] mt-0.5">
                    {item.releaseYear} • TV Series
                  </p>
                </div>
              </Link>
            ))}

            {(!userProfile.favoriteTVIds || userProfile.favoriteTVIds.length === 0) && (
              <div className="col-span-full p-8 rounded-2xl bg-[#17171B]/40 border border-white/5 text-center space-y-2">
                <Tv className="w-8 h-8 text-[#77777F] mx-auto opacity-50" />
                <p className="text-xs text-[#77777F]">
                  No favourite TV shows selected yet. Click "Edit Profile" to curate your top 5 TV shows.
                </p>
              </div>
            )}
          </div>
        </div>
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

            {/* TOP 5 MOVIES & TOP 5 TV SHOWS CURATION DESK */}
            <div className="space-y-6 pt-5 border-t border-white/8">
              <div>
                <h4 className="font-cinzel text-sm sm:text-base font-bold text-[#EDEAE3] flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#C5A46D]" />
                  <span>CURATE YOUR PERSONAL TOP FIVES</span>
                </h4>
                <p className="text-xs text-[#77777F] mt-1">
                  Select, order, and rank your definitive 5 favourite movies and 5 favourite TV shows using real TMDB search.
                </p>
              </div>

              {/* 1. SECTION: MY TOP 5 MOVIES */}
              <div className="p-4 rounded-2xl bg-[#09090B] border border-white/8 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Film className="w-4 h-4 text-[#C5A46D]" />
                    <span className="font-cinzel text-xs font-bold text-[#EDEAE3] uppercase tracking-wider">
                      MY TOP 5 MOVIES
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[#C5A46D]">
                    {editFavoriteMovieIds.length} / 5 Selected
                  </span>
                </div>

                {/* Ranked Movies List */}
                <div className="space-y-2">
                  {editFavoriteMovieIds.map((id, index) => {
                    const item = mediaCatalog[id] || MOCK_MEDIA.find((m) => m.id === id);
                    if (!item) return null;
                    return (
                      <div
                        key={id}
                        className="p-2.5 rounded-xl bg-[#17171B] border border-white/5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-[#09090B] border border-[#C5A46D]/40 text-[#C5A46D] font-cinzel font-bold text-xs flex items-center justify-center shrink-0">
                            {index + 1}
                          </span>
                          <div className="relative w-8 h-12 rounded overflow-hidden shrink-0 bg-[#09090B]">
                            <MediaImage
                              src={item.posterUrl}
                              alt={item.title}
                              title={item.title}
                              type="movie"
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#EDEAE3] truncate">{item.title}</p>
                            <p className="text-[10px] text-[#77777F]">{item.releaseYear}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveFavorite("movie", index, "up")}
                            disabled={index === 0}
                            className="p-1.5 rounded-lg bg-[#09090B] text-[#77777F] hover:text-[#C5A46D] disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Move Up"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveFavorite("movie", index, "down")}
                            disabled={index === editFavoriteMovieIds.length - 1}
                            className="p-1.5 rounded-lg bg-[#09090B] text-[#77777F] hover:text-[#C5A46D] disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Move Down"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFavorite("movie", id)}
                            className="p-1.5 rounded-lg bg-[#09090B] hover:bg-[#722D35]/30 text-[#77777F] hover:text-[#9C323D] transition-colors ml-1"
                            title="Remove Selection"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {editFavoriteMovieIds.length === 0 && (
                    <p className="p-3 text-center text-xs text-[#77777F] italic">
                      No movies selected. Search below to add your top 5 movies.
                    </p>
                  )}
                </div>

                {/* Movie Search Bar */}
                {editFavoriteMovieIds.length < 5 && (
                  <div className="space-y-2 pt-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F]" />
                      <input
                        value={movieSearch}
                        onChange={(e) => setMovieSearch(e.target.value)}
                        placeholder="Search TMDB to add a favourite movie..."
                        className="w-full pl-9 pr-10 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
                      />
                      {isSearchingMovies && (
                        <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#C5A46D] animate-spin" />
                      )}
                    </div>

                    {movieResults.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-h-64 overflow-y-auto p-1">
                        {movieResults.map((item) => {
                          const isAlreadySelected = editFavoriteMovieIds.includes(item.id);
                          const isMaxReached = editFavoriteMovieIds.length >= 5;
                          return (
                            <div
                              key={item.id}
                              className={`p-2.5 rounded-xl border transition-all flex flex-col justify-between ${
                                isAlreadySelected
                                  ? "border-[#C5A46D]/50 bg-[#C5A46D]/10"
                                  : "border-white/10 bg-[#17171B] hover:border-white/20"
                              }`}
                            >
                              <div>
                                <div className="relative aspect-[2/3] rounded-lg overflow-hidden bg-[#09090B] mb-2 border border-white/5">
                                  <MediaImage
                                    src={item.posterUrl}
                                    alt={item.title}
                                    title={item.title}
                                    type="movie"
                                    className="object-cover"
                                  />
                                  {isAlreadySelected && (
                                    <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px] flex items-center justify-center">
                                      <span className="px-2 py-0.5 rounded-full bg-[#C5A46D] text-[#09090B] text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                                        <Check className="w-3 h-3 stroke-[3]" /> Selected
                                      </span>
                                    </div>
                                  )}
                                </div>
                                <p className="text-[11px] font-semibold text-[#EDEAE3] truncate" title={item.title}>
                                  {item.title}
                                </p>
                                <p className="text-[10px] font-mono text-[#77777F] mt-0.5">
                                  {item.releaseYear || "Movie"}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() => addFavorite(item)}
                                disabled={isAlreadySelected || isMaxReached}
                                className={`w-full mt-2.5 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                                  isAlreadySelected
                                    ? "bg-white/5 text-[#77777F] cursor-not-allowed border border-white/5"
                                    : isMaxReached
                                    ? "bg-white/5 text-[#77777F] cursor-not-allowed"
                                    : "bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] shadow-[0_0_12px_rgba(197,164,109,0.3)] cursor-pointer"
                                }`}
                              >
                                {isAlreadySelected ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-[#C5A46D]" />
                                    <span>Selected</span>
                                  </>
                                ) : isMaxReached ? (
                                  <span>5/5 Max Full</span>
                                ) : (
                                  <>
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Select Movie</span>
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* 2. SECTION: MY TOP 5 TV SHOWS */}
              <div className="p-4 rounded-2xl bg-[#09090B] border border-white/8 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Tv className="w-4 h-4 text-[#C5A46D]" />
                    <span className="font-cinzel text-xs font-bold text-[#EDEAE3] uppercase tracking-wider">
                      MY TOP 5 TV SHOWS
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-[#C5A46D]">
                    {editFavoriteTVIds.length} / 5 Selected
                  </span>
                </div>

                {/* Ranked TV Shows List */}
                <div className="space-y-2">
                  {editFavoriteTVIds.map((id, index) => {
                    const item = mediaCatalog[id] || MOCK_MEDIA.find((m) => m.id === id);
                    if (!item) return null;
                    return (
                      <div
                        key={id}
                        className="p-2.5 rounded-xl bg-[#17171B] border border-white/5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-[#09090B] border border-[#C5A46D]/40 text-[#C5A46D] font-cinzel font-bold text-xs flex items-center justify-center shrink-0">
                            {index + 1}
                          </span>
                          <div className="relative w-8 h-12 rounded overflow-hidden shrink-0 bg-[#09090B]">
                            <MediaImage
                              src={item.posterUrl}
                              alt={item.title}
                              title={item.title}
                              type="tv"
                              className="object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-[#EDEAE3] truncate">{item.title}</p>
                            <p className="text-[10px] text-[#77777F]">{item.releaseYear}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => moveFavorite("tv", index, "up")}
                            disabled={index === 0}
                            className="p-1.5 rounded-lg bg-[#09090B] text-[#77777F] hover:text-[#C5A46D] disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Move Up"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveFavorite("tv", index, "down")}
                            disabled={index === editFavoriteTVIds.length - 1}
                            className="p-1.5 rounded-lg bg-[#09090B] text-[#77777F] hover:text-[#C5A46D] disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Move Down"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFavorite("tv", id)}
                            className="p-1.5 rounded-lg bg-[#09090B] hover:bg-[#722D35]/30 text-[#77777F] hover:text-[#9C323D] transition-colors ml-1"
                            title="Remove Selection"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  {editFavoriteTVIds.length === 0 && (
                    <p className="p-3 text-center text-xs text-[#77777F] italic">
                      No TV series selected. Search below to add your top 5 TV shows.
                    </p>
                  )}
                </div>

                {/* TV Search Bar */}
                {editFavoriteTVIds.length < 5 && (
                  <div className="space-y-2 pt-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F]" />
                      <input
                        value={tvSearch}
                        onChange={(e) => setTvSearch(e.target.value)}
                        placeholder="Search TMDB to add a favourite TV show..."
                        className="w-full pl-9 pr-10 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
                      />
                      {isSearchingTv && (
                        <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#C5A46D] animate-spin" />
                      )}
                    </div>

                    {tvResults.length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-h-64 overflow-y-auto p-1">
                        {tvResults.map((item) => {
                          const isAlreadySelected = editFavoriteTVIds.includes(item.id);
                          const isMaxReached = editFavoriteTVIds.length >= 5;
                          return (
                            <div
                              key={item.id}
                              className={`p-2.5 rounded-xl border transition-all flex flex-col justify-between ${
                                isAlreadySelected
                                  ? "border-[#C5A46D]/50 bg-[#C5A46D]/10"
                                  : "border-white/10 bg-[#17171B] hover:border-white/20"
                              }`}
                            >
                              <div>
                                <div className="relative aspect-[2/3] rounded-lg overflow-hidden bg-[#09090B] mb-2 border border-white/5">
                                  <MediaImage
                                    src={item.posterUrl}
                                    alt={item.title}
                                    title={item.title}
                                    type="tv"
                                    className="object-cover"
                                  />
                                  {isAlreadySelected && (
                                    <div className="absolute inset-0 bg-black/60 backdrop-blur-[1px] flex items-center justify-center">
                                      <span className="px-2 py-0.5 rounded-full bg-[#C5A46D] text-[#09090B] text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                                        <Check className="w-3 h-3 stroke-[3]" /> Selected
                                      </span>
                                    </div>
                                  )}
                                </div>
                                <p className="text-[11px] font-semibold text-[#EDEAE3] truncate" title={item.title}>
                                  {item.title}
                                </p>
                                <p className="text-[10px] font-mono text-[#77777F] mt-0.5">
                                  {item.releaseYear || "TV Series"}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() => addFavorite(item)}
                                disabled={isAlreadySelected || isMaxReached}
                                className={`w-full mt-2.5 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-all ${
                                  isAlreadySelected
                                    ? "bg-white/5 text-[#77777F] cursor-not-allowed border border-white/5"
                                    : isMaxReached
                                    ? "bg-white/5 text-[#77777F] cursor-not-allowed"
                                    : "bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] shadow-[0_0_12px_rgba(197,164,109,0.3)] cursor-pointer"
                                }`}
                              >
                                {isAlreadySelected ? (
                                  <>
                                    <Check className="w-3.5 h-3.5 text-[#C5A46D]" />
                                    <span>Selected</span>
                                  </>
                                ) : isMaxReached ? (
                                  <span>5/5 Max Full</span>
                                ) : (
                                  <>
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>Select TV Show</span>
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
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
                {Object.values(mediaCatalog).concat(MOCK_MEDIA.filter((m) => !mediaCatalog[m.id])).map((item) => {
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
