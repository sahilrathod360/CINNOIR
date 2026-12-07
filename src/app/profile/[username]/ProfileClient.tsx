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
    "library" | "analytics" | "reviews" | "friends"
  >("library");
  const [initialOpenImport, setInitialOpenImport] = useState(false);

  // Live Database-Backed Library State
  const [libraryData, setLibraryData] = useState<{
    items: any[];
    stats: {
      totalItems: number;
      totalWatched: number;
      totalWatchedTV?: number;
      totalRatings: number;
      totalReviews: number;
      totalWatchlist: number;
      totalFavorites: number;
      totalLiked: number;
      averageRating: number;
    };
  } | null>(null);
  const [profileStats, setProfileStats] = useState<{
    counts: {
      moviesWatched: number;
      tvShowsCompleted: number;
      tvShowsInProgress: number;
      totalTitlesWatched: number;
      episodesWatched: number;
      ratingsCount: number;
      reviewsCount: number;
    };
    watchTime: {
      totalMinutes: number;
      movieMinutes: number;
      tvMinutes: number;
      totalHours: number;
      totalDays: number;
      missingMovieRuntimeCount: number;
      missingEpisodeRuntimeCount: number;
      isIncomplete: boolean;
    };
  } | null>(null);
  const [isLibraryLoading, setIsLibraryLoading] = useState(false);

  const fetchProfileLibrary = useCallback(async () => {
    setIsLibraryLoading(true);
    try {
      const [res, statsRes] = await Promise.all([
        fetch("/api/user/library?pageSize=1000"),
        fetch("/api/user/profile-stats"),
      ]);
      if (statsRes.ok) {
        const sData = await statsRes.json();
        if (sData?.success) setProfileStats(sData);
      }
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
      tabParam === "analytics" ||
      tabParam === "reviews"
    ) {
      setActiveTab(tabParam);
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

  const [seasonRatingsList, setSeasonRatingsList] = useState<
    Array<{ tv_tmdb_id: number; season_number: number; rating: number | null; watched_date: string | null }>
  >([]);
  const [seasonReviewsList, setSeasonReviewsList] = useState<
    Array<{
      id: string;
      tv_tmdb_id: number;
      season_number: number;
      rating: number | null;
      review_text: string;
      created_at: string;
    }>
  >([]);

  useEffect(() => {
    if (!isOwnProfile && !externalProfile?.id) return;
    if (isOwnProfile) {
      fetch("/api/user/season-ratings")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (Array.isArray(data?.seasonRatings)) {
            setSeasonRatingsList(data.seasonRatings);
          }
        })
        .catch(() => {});
    }
    const reviewUrl = externalProfile?.id
      ? `/api/user/season-reviews?userId=${encodeURIComponent(externalProfile.id)}`
      : "/api/user/season-reviews";
    fetch(reviewUrl)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (Array.isArray(data?.reviews)) {
          setSeasonReviewsList(data.reviews);
        }
      })
      .catch(() => {});
  }, [isOwnProfile, externalProfile?.id]);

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
    ...(userProfile.favoriteMovieIds || []),
    ...(userProfile.favoriteTVIds || []),
  ].sort().join(",");

  useEffect(() => {
    const allIds = [
      ...(userProfile.favoriteMovieIds || []),
      ...(userProfile.favoriteTVIds || []),
    ];
    const missingIds = Array.from(new Set(allIds)).filter(
      (id) => !id.startsWith("letterboxd-") && !hydratedProfileIdsRef.current.has(id) && !mediaCatalog[id]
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
    <div className="w-full min-w-0 max-w-7xl mx-auto min-h-screen py-6 sm:py-8 px-4 sm:px-6 space-y-6 relative z-1 overflow-x-clip">
      {/* 1. COMPACT PROFILE HEADER */}
      <div className="p-4 sm:p-6 rounded-xl bg-[#141418] border border-white/8 min-w-0 max-w-full">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          {/* Avatar & Identity */}
          <div className="flex items-start sm:items-center gap-4">
            <div className="relative shrink-0">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-[#09090B] border border-white/12 flex items-center justify-center">
                {userProfile.avatarUrl ? (
                  <Image
                    src={userProfile.avatarUrl}
                    alt={userProfile.displayName}
                    width={80}
                    height={80}
                    className="object-cover w-full h-full"
                  />
                ) : (
                  <span className="font-cinzel text-2xl font-bold text-[#C5A46D]">
                    {(userProfile.displayName || userProfile.username || "C").charAt(0)}
                  </span>
                )}
              </div>
              {isOwnProfile && (
                <button
                  onClick={() => setIsEditingProfile(true)}
                  className="absolute -bottom-1 -right-1 p-1 rounded-md bg-[#C5A46D] text-[#09090B] hover:bg-[#DFCA9F] transition-colors cursor-pointer"
                  title="Edit Avatar"
                >
                  <Camera className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3] truncate">
                  {userProfile.displayName}
                </h1>
                <span className="text-xs font-mono text-[#77777F]">
                  @{userProfile.username}
                </span>
                <span className="text-[11px] font-mono text-[#77777F]">
                  • Member since {userProfile.joinedDate || "2026"}
                </span>
              </div>

              {userProfile.bio && (
                <p className="text-xs text-[#A1A1AA] max-w-2xl line-clamp-2">
                  {userProfile.bio}
                </p>
              )}

              {(userProfile.favoriteGenres || []).length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {(userProfile.favoriteGenres || []).slice(0, 6).map((g) => (
                    <span
                      key={g}
                      className="text-[11px] px-2 py-0.5 rounded bg-[#09090B] border border-white/8 text-[#A1A1AA]"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isOwnProfile ? (
              <button
                onClick={() => setIsEditingProfile(true)}
                className="px-3.5 py-2 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/10 text-xs font-medium text-[#EDEAE3] flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Edit Profile</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={handleToggleFollow}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    isFollowing
                      ? "bg-[#17171B] border border-[#C5A46D]/40 text-[#C5A46D]"
                      : "bg-[#C5A46D] text-[#09090B] hover:bg-[#DFCA9F]"
                  }`}
                >
                  {isFollowing ? "Following" : "Follow"}
                </button>
                <button
                  onClick={handleSendFriendRequest}
                  disabled={friendStatus !== "none"}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#17171B] border border-white/10 text-[#EDEAE3] cursor-pointer"
                >
                  {friendStatus === "friends"
                    ? "Friends"
                    : friendStatus === "pending"
                    ? "Request Sent"
                    : "Add Friend"}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Compact Stats & Watch Time Bar */}
        <div className="mt-5 pt-4 border-t border-white/8 space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#09090B]/70 border border-white/5">
              <span className="text-[11px] text-[#77777F]">Movies Watched</span>
              <span className="text-sm font-semibold text-[#EDEAE3] tabular-nums">
                {profileStats?.counts.moviesWatched ?? watchedMoviesCount}
              </span>
            </div>
            <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#09090B]/70 border border-white/5">
              <span className="text-[11px] text-[#77777F]">
                TV Shows{profileStats && profileStats.counts.tvShowsInProgress > 0 ? ` (+${profileStats.counts.tvShowsInProgress} active)` : ""}
              </span>
              <span className="text-sm font-semibold text-[#EDEAE3] tabular-nums">
                {profileStats?.counts.tvShowsCompleted ?? libraryData?.stats?.totalWatchedTV ?? watchingShowsCount}
              </span>
            </div>
            <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#09090B]/70 border border-white/5">
              <span className="text-[11px] text-[#77777F]">Total Watched</span>
              <span className="text-sm font-semibold text-[#EDEAE3] tabular-nums">
                {profileStats?.counts.totalTitlesWatched ??
                  watchedMoviesCount + (libraryData?.stats?.totalWatchedTV ?? 0)}
              </span>
            </div>
            <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#09090B]/70 border border-white/5">
              <span className="text-[11px] text-[#77777F]">Ratings</span>
              <span className="text-sm font-semibold text-[#C5A46D] tabular-nums">
                {profileStats?.counts.ratingsCount ?? totalRatingsCount}
              </span>
            </div>
            <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#09090B]/70 border border-white/5 col-span-2 sm:col-span-1">
              <span className="text-[11px] text-[#77777F]">Reviews</span>
              <span className="text-sm font-semibold text-[#EDEAE3] tabular-nums">
                {profileStats?.counts.reviewsCount ?? totalReviewsCount}
              </span>
            </div>
          </div>

          {profileStats && (
            <div className="grid grid-cols-1 gap-2.5 text-xs">
              <div className="px-3 py-2 rounded-lg bg-[#09090B]/70 border border-white/5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#8E8E98]">Total Time Watched</span>
                <span className="text-[#EDEAE3] font-medium tabular-nums">
                  {profileStats.watchTime.totalHours.toLocaleString()} hours · {profileStats.watchTime.totalDays} days
                  {profileStats.watchTime.tvMinutes > 0 && (
                    <span className="text-[#8E8E98] font-normal">
                      {" "}({Math.round(profileStats.watchTime.movieMinutes / 60)}h film · {Math.round(profileStats.watchTime.tvMinutes / 60)}h TV)
                    </span>
                  )}
                  {profileStats.watchTime.isIncomplete && (
                    <span className="text-[#8E8E98] font-normal">
                      {" "}· partial runtime data
                      {(profileStats.watchTime.missingMovieRuntimeCount > 0 || profileStats.watchTime.missingEpisodeRuntimeCount > 0) && (
                        <> ({profileStats.watchTime.missingMovieRuntimeCount} film, {profileStats.watchTime.missingEpisodeRuntimeCount} ep missing)</>
                      )}
                    </span>
                  )}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. SIMPLIFIED PROFILE NAVIGATION TABS */}
      <div className="flex items-center gap-1.5 border-b border-white/8 pb-3 overflow-x-auto no-scrollbar">
        {[
          { id: "library", label: "My Film Library & Imports", icon: Film },
          { id: "analytics", label: "Rating Analytics", icon: BarChart2 },
          { id: "reviews", label: `Authored Reviews (${totalReviewsCount})`, icon: MessageSquare },
          ...(isOwnProfile ? [{ id: "friends", label: "Friends", icon: Users }] : []),
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                isActive
                  ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                  : "bg-[#141418] text-[#A1A1AA] border border-white/8 hover:text-[#EDEAE3]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3. TAB CONTENT */}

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

      {/* TAB 3: AUTHORED REVIEWS */}
      {activeTab === "reviews" && (
        <div className="space-y-4">
          <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
            Authored Reviews ({totalReviewsCount})
          </h3>

          {userReviews.length > 0 ? (
            <div className="space-y-3">
              {userReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-xl bg-[#141418] border border-white/8 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="font-cinzel text-sm font-bold text-[#EDEAE3] truncate">
                        {rev.mediaTitle} ({rev.mediaYear})
                      </h4>
                      <span className="text-[11px] text-[#77777F] font-mono">
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[#C5A46D] font-mono text-xs shrink-0">
                      <Star className="w-3.5 h-3.5 fill-[#C5A46D]" />
                      <span>{rev.rating}.0</span>
                    </div>
                  </div>
                  <p className="text-xs text-[#EDEAE3]/85 leading-relaxed">
                    {rev.reviewText}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 rounded-xl bg-[#141418] border border-white/8 text-center text-xs text-[#77777F]">
              No reviews written yet. Write a review from any movie or television detail page.
            </div>
          )}

          {/* Season-Specific Ratings & Reviews (separate from completed series counts) */}
          {(seasonRatingsList.length > 0 || seasonReviewsList.length > 0) && (
            <div className="pt-6 border-t border-white/8 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
                  Season Ratings & Reviews ({seasonReviewsList.length + seasonRatingsList.filter((r) => r.rating != null).length})
                </h3>
                <span className="text-[11px] font-mono text-[#77777F]">
                  Per-season entries do not mark full series completed
                </span>
              </div>

              {seasonRatingsList.filter((r) => r.rating != null).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {seasonRatingsList
                    .filter((r) => r.rating != null)
                    .map((sr) => (
                      <Link
                        key={`${sr.tv_tmdb_id}-${sr.season_number}`}
                        href={`/tv/tmdb-${sr.tv_tmdb_id}`}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#141418] border border-white/10 hover:border-[#C5A46D]/40 text-xs transition-colors"
                      >
                        <span className="text-[#EDEAE3] font-medium">
                          Series #{sr.tv_tmdb_id} · S{sr.season_number}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#C5A46D] font-mono">
                          <Star className="w-3 h-3 fill-[#C5A46D]" />
                          {Number(sr.rating).toFixed(1)}
                        </span>
                      </Link>
                    ))}
                </div>
              )}

              {seasonReviewsList.length > 0 && (
                <div className="space-y-3">
                  {seasonReviewsList.map((sr) => (
                    <Link
                      key={sr.id}
                      href={`/tv/tmdb-${sr.tv_tmdb_id}`}
                      className="block p-4 rounded-xl bg-[#141418] border border-white/8 hover:border-white/20 space-y-2 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="font-cinzel text-sm font-bold text-[#EDEAE3] truncate">
                            Series #{sr.tv_tmdb_id} · Season {sr.season_number}
                          </h4>
                          <span className="text-[11px] text-[#77777F] font-mono">
                            {new Date(sr.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        {typeof sr.rating === "number" && (
                          <div className="flex items-center gap-1 text-[#C5A46D] font-mono text-xs shrink-0">
                            <Star className="w-3.5 h-3.5 fill-[#C5A46D]" />
                            <span>{sr.rating.toFixed(1)}</span>
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-[#EDEAE3]/85 leading-relaxed line-clamp-3">
                        {sr.review_text}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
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
