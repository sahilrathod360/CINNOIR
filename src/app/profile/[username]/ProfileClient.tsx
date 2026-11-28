"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
  Upload,
  Users,
  Download,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { MOCK_GENRES } from "@/data/mockData";
import { MediaItem, StarRatingValue } from "@/types";
import MediaPosterCard from "@/components/media/MediaPosterCard";
import MediaImage from "@/components/media/MediaImage";
import ShareableTasteCard from "@/components/profile/ShareableTasteCard";
import ProfileLibraryTab from "@/components/profile/ProfileLibraryTab";
import ProfileFriendsTab from "@/components/profile/ProfileFriendsTab";
import ExternalProfileView from "@/components/profile/ExternalProfileView";
import { requestJson } from "@/lib/api-client";

// Dynamically import the heavy edit profile modal to keep initial profile page load lightweight
const EditProfileModal = dynamic(
  () => import("@/components/profile/EditProfileModal"),
  {
    loading: () => (
      <div className="p-8 rounded-2xl bg-[#17171B] border border-white/8 flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-[#C5A46D] animate-spin" />
      </div>
    ),
    ssr: false,
  }
);

interface ProfileClientProps {
  username?: string;
  isOwnProfile?: boolean;
}

const normalizeFavoriteIds = (ids: string[] | undefined): string[] =>
  Array.from(new Set(ids || [])).slice(0, 5);

export default function ProfileClient({
  username = "",
  isOwnProfile = true,
}: ProfileClientProps) {
  if (!isOwnProfile && username) {
    return <ExternalProfileView username={username} />;
  }
  return <OwnProfileView username={username} isOwnProfile={isOwnProfile} />;
}

function OwnProfileView({
  username = "",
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
    cacheMultipleMedia,
    showToast,
  } = useCinnoirStore();

  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<
    "overview" | "library" | "friends" | "analytics" | "rated" | "reviews" | "lists"
  >("overview");
  const [initialOpenImport, setInitialOpenImport] = useState(false);

  // Live Database-Backed Library State
  const [libraryData, setLibraryData] = useState<{
    items: any[];
    stats: {
      totalItems: number;
      totalWatched: number;
      totalRatings: number;
      totalReviews: number;
      totalWatchlist: number;
      totalFavorites: number;
      totalLiked: number;
      averageRating: number;
    };
  } | null>(null);
  const [isLibraryLoading, setIsLibraryLoading] = useState(false);

  const fetchProfileLibrary = useCallback(async () => {
    setIsLibraryLoading(true);
    try {
      const res = await fetch("/api/user/library?pageSize=1000");
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.stats) {
          setLibraryData(data);

          // Synchronize Zustand store with central database library
          if (data.items && Array.isArray(data.items)) {
            const ratingsMap: Record<string, { mediaId: string; rating: StarRatingValue; ratedAt: string }> = {};
            const watchlistMap: Record<string, any> = {};

            data.items.forEach((item: any) => {
              if (item.rating) {
                ratingsMap[item.mediaId] = {
                  mediaId: item.mediaId,
                  rating: Math.min(5, Math.max(1, Math.round(item.rating))) as StarRatingValue,
                  ratedAt: item.watchedDate || new Date().toISOString(),
                };
              }
              if (item.isWatched) {
                watchlistMap[item.mediaId] = {
                  mediaId: item.mediaId,
                  status: "watched",
                  addedAt: item.watchedDate || new Date().toISOString(),
                  priority: 2,
                };
              } else if (item.inWatchlist) {
                watchlistMap[item.mediaId] = {
                  mediaId: item.mediaId,
                  status: "want_to_watch",
                  addedAt: new Date().toISOString(),
                  priority: 2,
                };
              }
            });

            useCinnoirStore.setState((prev) => ({
              userRatings: { ...prev.userRatings, ...ratingsMap },
              watchlist: { ...prev.watchlist, ...watchlistMap },
            }));
          }
        }
      }
    } catch (err) {
      console.error("Failed to load profile library:", err);
    } finally {
      setIsLibraryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOwnProfile) {
      fetchProfileLibrary();
    }
  }, [isOwnProfile, fetchProfileLibrary]);

  useEffect(() => {
    const tabParam = searchParams?.get("tab");
    const importParam = searchParams?.get("import");

    if (
      tabParam === "library" ||
      tabParam === "friends" ||
      tabParam === "overview" ||
      tabParam === "analytics" ||
      tabParam === "rated" ||
      tabParam === "reviews" ||
      tabParam === "lists"
    ) {
      setActiveTab(tabParam as any);
    }

    if (importParam === "true") {
      setActiveTab("library");
      setInitialOpenImport(true);
    }
  }, [searchParams]);

  // Profile Edit State (Clean, modal handles its own input fields)
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [externalProfile, setExternalProfile] = useState<{
    id?: string;
    username?: string;
    displayName?: string;
    bio?: string;
    avatarUrl?: string;
    location?: string;
    favoriteGenres?: string[];
    favoriteMovieIds?: string[];
    favoriteTVIds?: string[];
    isPrivate?: boolean;
    isFollowing?: boolean;
    isFriend?: boolean;
    stats?: {
      ratingsCount: number;
      watchlistCount: number;
      reviewsCount: number;
      followersCount: number;
      followingCount: number;
    };
  } | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [friendStatus, setFriendStatus] = useState<"none" | "pending" | "friends">("none");

  useEffect(() => {
    if (isOwnProfile) {
      fetch("/api/profiles/me")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.profile) {
            updateProfile({
              displayName: data.profile.display_name,
              username: data.profile.username,
              bio: data.profile.bio,
              avatarUrl: data.profile.avatar_url,
              location: data.profile.location,
              favoriteGenres: data.profile.favorite_genres || [],
              favoriteMovieIds: data.profile.favorite_movie_ids || [],
              favoriteTVIds: data.profile.favorite_tv_ids || [],
              isPrivate: data.profile.is_private,
            });
          }
        })
        .catch(() => {});
    } else if (username) {
      fetch(`/api/profiles/${encodeURIComponent(username)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.profile) {
            setExternalProfile(data.profile);
            setIsFollowing(Boolean(data.profile.isFollowing));
            if (data.profile.isFriend) setFriendStatus("friends");
          }
        })
        .catch(() => {});
    }
  }, [isOwnProfile, username, updateProfile]);

  const handleSendFriendRequest = async () => {
    if (!externalProfile?.id || friendStatus !== "none") return;
    setFriendStatus("pending");
    try {
      const res = await fetch("/api/social/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_request", targetUserId: externalProfile.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFriendStatus("none");
        showToast("Friend Request", data.error || "Could not send friend request.", "crimson");
        return;
      }
      setFriendStatus(data.status === "accepted" ? "friends" : "pending");
      showToast(
        "Social Circle",
        data.status === "accepted" ? "You are now friends!" : "Friend request sent!",
        "gold"
      );
    } catch {
      setFriendStatus("none");
    }
  };

  const handleToggleFollow = async () => {
    if (!externalProfile?.id) return;
    const nextFollowing = !isFollowing;
    setIsFollowing(nextFollowing);
    try {
      const res = await fetch("/api/social/follow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetUserId: externalProfile.id,
          action: nextFollowing ? "follow" : "unfollow",
        }),
      });
      if (!res.ok) {
        setIsFollowing(!nextFollowing);
      }
    } catch {
      setIsFollowing(!nextFollowing);
    }
  };

  // Custom List Creator Modal State
  const [isCreateListOpen, setIsCreateListOpen] = useState(false);
  const [listTitle, setListTitle] = useState("");
  const [listDesc, setListDesc] = useState("");
  const [listIsPrivate, setListIsPrivate] = useState(false);
  const [selectedMediaForList, setSelectedMediaForList] = useState<string[]>([]);

  // 1. Calculate Real Metrics from Central Database Library or Zustand Store
  const totalRatingsCount = libraryData?.stats
    ? libraryData.stats.totalRatings
    : Object.keys(userRatings).length;

  const userReviews = useMemo(() => {
    if (libraryData?.items && libraryData.items.length > 0) {
      const itemsWithReviews = libraryData.items
        .filter((it: any) => it.reviewText && it.reviewText.trim().length > 0)
        .map((it: any) => ({
          id: `rev-${it.mediaId}`,
          mediaId: it.mediaId,
          mediaTitle: it.title,
          mediaYear: it.releaseYear || (it.watchedDate ? new Date(it.watchedDate).getFullYear() : 2024),
          rating: it.rating || 5,
          reviewText: it.reviewText,
          createdAt: it.watchedDate || new Date().toISOString(),
          authorUsername: userProfile.username,
        }));
      if (itemsWithReviews.length > 0) return itemsWithReviews;
    }
    return reviews.filter(
      (r) => r.authorUsername === userProfile.username
    );
  }, [libraryData, reviews, userProfile.username]);

  const totalReviewsCount = libraryData?.stats
    ? libraryData.stats.totalReviews
    : userReviews.length;

  const watchedMoviesCount = libraryData?.stats
    ? libraryData.stats.totalWatched
    : Object.values(watchlist).filter(
        (item) => item.status === "watched" || (item.status as string) === "completed"
      ).length;

  const watchingShowsCount = Object.values(trackedShows).filter(
    (s) => s.status === "watching" || s.status === "completed"
  ).length;

  const totalEpisodesWatched = useMemo(() => {
    let count = 0;
    Object.values(trackedShows).forEach((s) => {
      const unique = new Set(
        s.watchedEpisodeIds.map((id) => {
          const m = id.match(/s(\d+)[-_]?e(\d+)/i) || id.match(/ep?[-_]?(\d+)[-_](\d+)/i);
          return m ? `s${m[1]}-e${m[2]}`.toLowerCase() : id.toLowerCase();
        })
      );
      count += unique.size;
    });
    return count;
  }, [trackedShows]);

  // Memoize taste calculation so it doesn't recalculate on every minor render
  const tasteProfile = useMemo(
    () => calculateLiveTasteProfile(),
    [calculateLiveTasteProfile, userRatings]
  );

  // 2. Rated Media Items resolved from libraryData or catalog
  const ratedItems = useMemo(() => {
    if (libraryData?.items && libraryData.items.length > 0) {
      const fromLib = libraryData.items
        .filter((it: any) => typeof it.rating === "number" && it.rating > 0)
        .map((it: any) => {
          const item: MediaItem = mediaCatalog[it.mediaId] || {
            id: it.mediaId,
            tmdbId: it.tmdbId || 0,
            slug: it.tmdbId ? String(it.tmdbId) : it.mediaId,
            title: it.title,
            type: (it.mediaType === "tv" ? "tv" : "movie") as "movie" | "tv",
            releaseYear: it.releaseYear || (it.watchedDate ? new Date(it.watchedDate).getFullYear() : 2024),
            releaseDate: it.watchedDate || "2024-01-01",
            releaseStatus: "released",
            rating: it.rating,
            communityRating: it.rating || 4.5,
            communityVotesCount: 100,
            genres: Array.isArray(it.genres) && it.genres.length > 0 ? it.genres : ["Drama"],
            subgenres: [],
            storytellingPreferences: [],
            themes: [],
            synopsis: it.overview || "",
            posterUrl: it.posterPath?.startsWith("http")
              ? it.posterPath
              : it.posterPath
              ? `https://image.tmdb.org/t/p/w500${it.posterPath}`
              : "/images/placeholder.jpg",
            backdropUrl: it.backdropPath?.startsWith("http")
              ? it.backdropPath
              : it.backdropPath
              ? `https://image.tmdb.org/t/p/original${it.backdropPath}`
              : "/images/placeholder.jpg",
            runtime: 120,
            cast: [],
            crew: [],
            country: "United States",
            director: "",
            language: "en",
          };
          return {
            media: item,
            rating: Math.min(5, Math.max(1, Math.round(it.rating))) as StarRatingValue,
            ratedAt: it.watchedDate || new Date().toISOString(),
          };
        });
      if (fromLib.length > 0) return fromLib;
    }

    return Object.entries(userRatings)
      .map(([mediaId, rec]) => {
        const item = mediaCatalog[mediaId];
        return item
          ? {
              media: item,
              rating: rec.rating,
              ratedAt: rec.ratedAt,
            }
          : null;
      })
      .filter(Boolean) as { media: MediaItem; rating: StarRatingValue; ratedAt: string }[];
  }, [libraryData, userRatings, mediaCatalog]);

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
    if (libraryData?.stats && typeof libraryData.stats.averageRating === "number" && libraryData.stats.averageRating > 0) {
      return Number(libraryData.stats.averageRating.toFixed(1));
    }
    const ratings = Object.values(userRatings);
    if (ratings.length === 0) return 0;
    const sum = ratings.reduce((acc, curr) => acc + curr.rating, 0);
    return Number((sum / ratings.length).toFixed(1));
  }, [libraryData, userRatings]);

  // 4. Genre Breakdown from actual rated items
  const genreBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    ratedItems.forEach(({ media }) => {
      (media.genres || []).forEach((g) => {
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

  // Hydrate missing rated media or favorites with atomic batch caching
  const hydratedProfileIdsRef = useRef<Set<string>>(new Set());
  const profileAllIdsKey = [
    ...Object.keys(userRatings),
    ...(userProfile.favoriteMovieIds || []),
    ...(userProfile.favoriteTVIds || []),
  ].sort().join(",");

  useEffect(() => {
    const allIds = [
      ...Object.keys(userRatings),
      ...(userProfile.favoriteMovieIds || []),
      ...(userProfile.favoriteTVIds || []),
    ];
    const missingIds = Array.from(new Set(allIds)).filter(
      (id) => !hydratedProfileIdsRef.current.has(id) && !mediaCatalog[id]
    );
    if (missingIds.length === 0) return;

    missingIds.forEach((id) => hydratedProfileIdsRef.current.add(id));
    const controller = new AbortController();
    const hydrate = async () => {
      try {
        const results = await Promise.all(
          missingIds.map(async (id) => {
            const isTV = id.includes("tv");
            const rawId = id.replace(/^tmdb-(movie|tv)-/, "").replace(/^(m|tv)-/, "");
            const endpoint = isTV
              ? `/api/media/tv-details/${rawId}`
              : `/api/media/movie-details/${rawId}`;

            try {
              const data = await requestJson<{ show?: MediaItem; movie?: MediaItem }>(endpoint, {
                signal: controller.signal,
              });
              return isTV ? data.show : data.movie;
            } catch {
              return null;
            }
          })
        );
        const validMedia = results.filter((m): m is MediaItem => Boolean(m));
        if (validMedia.length > 0 && !controller.signal.aborted) {
          cacheMultipleMedia(validMedia);
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Unable to hydrate profile media:", error);
        }
      }
    };

    void hydrate();
    return () => controller.abort();
  }, [profileAllIdsKey, cacheMultipleMedia, mediaCatalog, userProfile, userRatings]);

  const favoriteMedia = useCallback(
    (ids: string[]) =>
      ids
        .map((id) => {
          if (mediaCatalog[id]) return mediaCatalog[id];
          const libItem = libraryData?.items?.find((item: any) => item.mediaId === id);
          if (libItem) {
            return {
              id: libItem.mediaId,
              title: libItem.title,
              type: (libItem.mediaType === "tv" ? "tv" : "movie") as "movie" | "tv",
              year: libItem.releaseYear || 2024,
              rating: libItem.rating || 4.5,
              genres: libItem.genres && libItem.genres.length > 0 ? libItem.genres : ["Drama"],
              synopsis: "",
              poster: libItem.posterPath?.startsWith("http")
                ? libItem.posterPath
                : libItem.posterPath
                ? `https://image.tmdb.org/t/p/w500${libItem.posterPath}`
                : "/images/placeholder.jpg",
              runtime: 120,
              cast: [],
              director: "",
              language: "en",
            } as unknown as MediaItem;
          }
          return null;
        })
        .filter((item): item is MediaItem => Boolean(item)),
    [mediaCatalog, libraryData]
  );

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

  const handleExportArchive = (format: "json" | "csv") => {
    const exportRows = (libraryData?.items || []).map((item: any) => ({
      mediaId: item.mediaId || "",
      title: item.title || mediaCatalog[item.mediaId]?.title || "",
      mediaType: item.mediaType || "movie",
      releaseYear: item.releaseYear || "",
      rating: item.rating || "",
      isWatched: Boolean(item.isWatched || item.rating || item.watchedDate),
      inWatchlist: Boolean(item.inWatchlist),
      watchedDate: item.watchedDate || "",
      reviewText: item.reviewText || "",
    }));

    const blob =
      format === "json"
        ? new Blob(
            [
              JSON.stringify(
                {
                  exportedAt: new Date().toISOString(),
                  username: userProfile.username || username,
                  stats: libraryData?.stats || {},
                  items: exportRows,
                },
                null,
                2
              ),
            ],
            { type: "application/json" }
          )
        : new Blob(
            [
              [
                ["mediaId", "title", "mediaType", "releaseYear", "rating", "isWatched", "inWatchlist", "watchedDate", "reviewText"].join(","),
                ...exportRows.map((row: Record<string, unknown>) =>
                  ["mediaId", "title", "mediaType", "releaseYear", "rating", "isWatched", "inWatchlist", "watchedDate", "reviewText"]
                    .map((key) => `"${String(row[key] ?? "").replace(/"/g, '""')}"`)
                    .join(",")
                ),
              ].join("\n"),
            ],
            { type: "text/csv;charset=utf-8;" }
          );

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cinnoir-archive-${userProfile.username || "curator"}.${format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast("Archive Exported", `Downloaded ${exportRows.length} titles as ${format.toUpperCase()}.`, "gold");
  };

  return (
    <div className="w-full min-h-screen py-8 sm:py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10 relative z-1">
      {/* 1. HERO PROFILE CARD */}
      <div className="p-6 sm:p-10 rounded-3xl bg-gradient-to-br from-[#17171B] via-[#141418] to-[#09090B] border border-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.8)] relative overflow-hidden">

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
                    {(userProfile.displayName || userProfile.username || "C").charAt(0)}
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
          <div className="flex flex-wrap items-center gap-2.5 self-stretch sm:self-auto">
            {isOwnProfile && (
              <>
                <button
                  onClick={() => {
                    setActiveTab("library");
                    setInitialOpenImport(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#C5A46D] to-[#DFCA9F] hover:brightness-110 text-[#09090B] font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(197,164,109,0.35)] flex items-center gap-2 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import Letterboxd</span>
                </button>
                <button
                  onClick={() => setActiveTab("library")}
                  className="px-3.5 py-2.5 rounded-xl bg-[#17171B] border border-[#C5A46D]/30 hover:border-[#C5A46D] text-[#EDEAE3] font-medium text-xs transition-all flex items-center gap-1.5 cursor-pointer hover:bg-white/5"
                >
                  <Film className="w-3.5 h-3.5 text-[#C5A46D]" />
                  <span>My Film Library</span>
                </button>
              </>
            )}
            {isOwnProfile ? (
              <button
                onClick={() => setIsEditingProfile((prev) => !prev)}
                className="px-3.5 py-2.5 rounded-xl bg-[#17171B] border border-white/10 hover:bg-white/5 text-[#EDEAE3] font-medium text-xs transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#77777F]" />
                <span>Edit Profile</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleToggleFollow}
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                    isFollowing
                      ? "bg-[#17171B] border border-[#C5A46D]/40 text-[#C5A46D] hover:bg-white/5"
                      : "bg-[#C5A46D] text-[#09090B] hover:bg-[#DFCA9F] shadow-[0_0_15px_rgba(197,164,109,0.2)]"
                  }`}
                >
                  <span>{isFollowing ? "Following" : "Follow Curator"}</span>
                </button>
                <button
                  onClick={handleSendFriendRequest}
                  disabled={friendStatus !== "none"}
                  className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 border ${
                    friendStatus === "friends"
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                      : friendStatus === "pending"
                      ? "bg-[#222228] border-white/10 text-[#77777F]"
                      : "bg-[#17171B] border-white/15 text-[#EDEAE3] hover:border-[#C5A46D]"
                  }`}
                >
                  <span>
                    {friendStatus === "friends"
                      ? "Friends"
                      : friendStatus === "pending"
                      ? "Request Sent"
                      : "Add Friend"}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Favorite Genres Tags */}
        {(userProfile.favoriteGenres || []).length > 0 && (
          <div className="mt-6 pt-6 border-t border-white/5 flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#77777F] mr-2">
              Signature Tastes:
            </span>
            {(userProfile.favoriteGenres || []).map((g) => (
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
      <ShareableTasteCard
        profile={userProfile}
        taste={tasteProfile}
        movies={favoriteMedia(userProfile.favoriteMovieIds || [])}
        shows={favoriteMedia(userProfile.favoriteTVIds || [])}
      />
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
                  No favourite movies selected yet. Click &quot;Edit Profile&quot; to curate your top 5 movies.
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
                  No favourite TV shows selected yet. Click &quot;Edit Profile&quot; to curate your top 5 TV shows.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. PROFILE EDIT FORM DRAWER (DYNAMICALLY LOADED) */}
      {isEditingProfile && (
        <EditProfileModal
          userProfile={userProfile}
          mediaCatalog={mediaCatalog}
          onSave={(updated) => {
            updateProfile(updated);
            setIsEditingProfile(false);
          }}
          onClose={() => setIsEditingProfile(false)}
          onCacheMedia={cacheMedia}
        />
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
          { id: "library", label: "My Film Library & Imports", icon: Film, highlight: true },
          ...(isOwnProfile ? [{ id: "friends", label: "Friends", icon: Users }] : []),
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
                  : tab.highlight
                  ? "bg-[#17171B] text-[#C5A46D] border border-[#C5A46D]/40 hover:bg-[#C5A46D]/10"
                  : "bg-[#17171B] text-[#77777F] border border-white/8 hover:text-[#EDEAE3]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.highlight && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D] animate-pulse" />
              )}
            </button>
          );
        })}
      </div>

      {/* 5. TAB CONTENT */}

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-8 animate-fade-in">
          {/* Spotlight Card: Personal Film Library & Letterboxd Ingestion */}
          {isOwnProfile && (
            <div className="p-6 sm:p-7 rounded-3xl bg-gradient-to-r from-[#17171B] via-[#1A1A20] to-[#17171B] border border-[#C5A46D]/30 shadow-[0_4px_25px_rgba(0,0,0,0.5)] relative overflow-hidden">
              <div className="absolute top-0 right-0 w-80 h-80 bg-[#C5A46D]/5 rounded-full blur-3xl pointer-events-none" />
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 relative z-10">
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex items-center gap-2 text-[#C5A46D] text-xs font-mono uppercase tracking-widest">
                    <Film className="w-4 h-4" />
                    <span>Personal Film Archive & Letterboxd Ingestion</span>
                  </div>
                  <h3 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3]">
                    Synchronize Your Cinematic Journey
                  </h3>
                  <p className="text-xs text-[#77777F] leading-relaxed">
                    Import your Letterboxd archive (<code className="text-[#EDEAE3]">.zip</code>) to immediately populate your personal vault with all your watched films, star ratings, authored reviews, and diary history. CINNOIR uses this genuine history to train your personal taste archetype and strictly exclude watched titles from recommendations.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  <button
                    onClick={() => {
                      setActiveTab("library");
                      setInitialOpenImport(true);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C5A46D] to-[#DFCA9F] hover:brightness-110 text-[#09090B] font-bold text-xs uppercase tracking-wider transition-all shadow-[0_0_20px_rgba(197,164,109,0.3)] flex items-center gap-2 cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span>Import Letterboxd (.zip)</span>
                  </button>
                  <button
                    onClick={() => setActiveTab("library")}
                    className="px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 hover:border-[#C5A46D]/50 text-[#EDEAE3] font-medium text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Open Library</span>
                    <span>→</span>
                  </button>
                </div>
              </div>
            </div>
          )}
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
                  &quot;{tasteProfile.archetype.subtitle}&quot;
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
                {ratedItems.some((r) => r.rating >= 4.5)
                  ? "HIGHLY RATED FAVOURITES (4.5★–5★)"
                  : "TOP RATED IN YOUR ARCHIVE"}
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
                {(() => {
                  const fiveStarPlus = ratedItems
                    .filter((r) => r.rating >= 4.5)
                    .sort((a, b) => b.rating - a.rating);
                  const displayList =
                    fiveStarPlus.length > 0
                      ? fiveStarPlus
                      : [...ratedItems].sort((a, b) => b.rating - a.rating);
                  return displayList.slice(0, 4).map(({ media, rating }) => (
                    <div key={media.id} className="relative group">
                      <MediaPosterCard media={media} />
                      <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/85 border border-[#C5A46D]/40 text-[#C5A46D] text-[10px] font-mono flex items-center gap-1 z-20">
                        <Star className="w-2.5 h-2.5 fill-[#C5A46D]" />
                        <span>{Number(rating).toFixed(1)}</span>
                      </div>
                    </div>
                  ));
                })()}
              </div>
            ) : (
              <div className="p-8 rounded-2xl bg-[#17171B]/50 border border-white/5 text-center text-xs text-[#77777F]">
                No films or television shows rated yet. Explore the catalog and assign star ratings to populate your personal vault.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: MY FILM LIBRARY & IMPORTS */}
      {activeTab === "library" && (
        <ProfileLibraryTab
          isOwnProfile={isOwnProfile}
          username={username}
          initialOpenImport={initialOpenImport}
          onLibraryUpdated={fetchProfileLibrary}
        />
      )}

      {/* TAB: FRIENDS (Integrated inside Profile) */}
      {activeTab === "friends" && isOwnProfile && <ProfileFriendsTab />}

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

              {/* Card 5: Estimated Viewing Hours & Archive Data Export */}
              <div className="lg:col-span-2 p-6 rounded-2xl bg-[#17171B] border border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-mono text-[#C5A46D] uppercase tracking-wider">
                    <Clock className="w-3.5 h-3.5" />
                    <span>Estimated Screening Time: ~{Math.round(watchedMoviesCount * 1.9 + totalEpisodesWatched * 0.75)} hrs</span>
                  </div>
                  <h4 className="font-cinzel text-sm font-bold text-[#EDEAE3]">
                    EXPORT YOUR CINNOIR ARCHIVE
                  </h4>
                  <p className="text-[11px] text-[#77777F]">
                    Download your full ratings, watched history, watchlist, and reviews anytime.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleExportArchive("csv")}
                    className="px-4 py-2 rounded-xl bg-[#09090B] hover:bg-[#222228] border border-white/12 text-xs font-semibold text-[#EDEAE3] flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-[#C5A46D]" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportArchive("json")}
                    className="px-4 py-2 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export JSON</span>
                  </button>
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
                {Object.values(mediaCatalog).map((item) => {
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

      {/* MODAL: EDIT PROFILE & PREFERENCES */}
      {isEditingProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in overflow-y-auto">
          <div
            className="absolute inset-0"
            onClick={() => setIsEditingProfile(false)}
            aria-hidden="true"
          />
          <div className="relative w-full max-w-2xl z-10 my-8">
            <EditProfileModal
              userProfile={userProfile}
              mediaCatalog={mediaCatalog}
              onSave={async (updated) => {
                updateProfile(updated);
                setIsEditingProfile(false);
                try {
                  await fetch("/api/profiles/me", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(updated),
                  });
                } catch {
                  // Optimistic update persists locally
                }
              }}
              onClose={() => setIsEditingProfile(false)}
              onCacheMedia={cacheMedia}
            />
          </div>
        </div>
      )}
    </div>
  );
}
