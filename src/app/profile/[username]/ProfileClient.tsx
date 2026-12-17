"use client";

import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import useSWR from "swr";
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
import { useCinnoirStore, type StoredWatchlistItem } from "@/store/useCinnoirStore";
import { MOCK_GENRES } from "@/data/mockData";
import { MediaItem, StarRatingValue } from "@/types";
import MediaPosterCard from "@/components/media/MediaPosterCard";
import MediaImage from "@/components/media/MediaImage";
import ProfileLibraryTab from "@/components/profile/ProfileLibraryTab";
import ProfileFriendsTab from "@/components/profile/ProfileFriendsTab";
import ExternalProfileView from "@/components/profile/ExternalProfileView";
import type { UserLibraryItem } from "@/services/centralTasteEngine";
import { requestJson } from "@/lib/api-client";
import { dedupeCanonicalFavoriteIds } from "@/lib/mediaIdentity";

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

type ProfileLibraryItem = UserLibraryItem & { originalLanguage?: string; countries?: string[] };

interface ProfileClientProps {
  username?: string;
  isOwnProfile?: boolean;
}

const normalizeFavoriteIds = (ids: string[] | undefined): string[] =>
  Array.from(new Set(ids || [])).slice(0, 4);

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
    "overview" | "library" | "diary" | "reviews" | "statistics" | "friends"
  >("overview");
  const [initialOpenImport, setInitialOpenImport] = useState(false);
  const [coverArtworkUrl, setCoverArtworkUrl] = useState<string>("");
  const [isCoverPickerOpen, setIsCoverPickerOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = `cinnoir_profile_cover_${username || userProfile.username || "me"}`;
    const saved = window.localStorage.getItem(key);
    if (!saved) return;
    const idRaf = requestAnimationFrame(() => setCoverArtworkUrl(saved));
    return () => cancelAnimationFrame(idRaf);
  }, [username, userProfile.username]);

  const handleSaveCoverArtwork = useCallback(
    (url: string) => {
      setCoverArtworkUrl(url);
      if (typeof window !== "undefined") {
        const key = `cinnoir_profile_cover_${username || userProfile.username || "me"}`;
        if (url) {
          window.localStorage.setItem(key, url);
        } else {
          window.localStorage.removeItem(key);
        }
      }
      setIsCoverPickerOpen(false);
    },
    [username, userProfile.username]
  );

  // Live Database-Backed Library State
  const [libraryData, setLibraryData] = useState<{
    items: ProfileLibraryItem[];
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
        const data: NonNullable<typeof libraryData> & { success?: boolean } = await res.json();
        if (data.success && data.stats) {
          setLibraryData(data);

          // Synchronize Zustand store with central database library
          if (data.items && Array.isArray(data.items)) {
            const ratingsMap: Record<string, { mediaId: string; rating: StarRatingValue; ratedAt: string }> = {};
            const watchlistMap: Record<string, StoredWatchlistItem> = {};

            data.items.forEach((item) => {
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
    if (!isOwnProfile) return;
    const idRaf = requestAnimationFrame(() => {
      void fetchProfileLibrary();
    });
    return () => cancelAnimationFrame(idRaf);
  }, [isOwnProfile, fetchProfileLibrary]);

  useEffect(() => {
    const tabParam = searchParams?.get("tab");
    const importParam = searchParams?.get("import");
    const idRaf = requestAnimationFrame(() => {
      if (
        tabParam === "overview" ||
        tabParam === "library" ||
        tabParam === "diary" ||
        tabParam === "reviews" ||
        tabParam === "statistics" ||
        tabParam === "friends"
      ) {
        setActiveTab(tabParam);
      } else if (tabParam === "analytics") {
        setActiveTab("statistics");
      }

      if (importParam === "true") {
        setActiveTab("library");
        setInitialOpenImport(true);
      }
    });
    return () => cancelAnimationFrame(idRaf);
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

  const { data: seasonRatingsData, mutate: mutateSeasonRatings } = useSWR<{
    ratings?: Array<{
      tv_tmdb_id: number;
      season_number: number;
      rating: number | null;
      watched_date: string | null;
    }>;
    seasonRatings?: Array<{
      tv_tmdb_id: number;
      season_number: number;
      rating: number | null;
      watched_date: string | null;
    }>;
  }>(isOwnProfile ? "/api/user/season-ratings" : null, {
    revalidateOnFocus: false,
    dedupingInterval: 20000,
  });

  const reviewUrl = externalProfile?.id
    ? `/api/user/season-reviews?userId=${encodeURIComponent(externalProfile.id)}`
    : isOwnProfile
      ? "/api/user/season-reviews"
      : null;

  const { data: seasonReviewsData, mutate: mutateSeasonReviews } = useSWR<{
    reviews?: Array<{
      id: string;
      tv_tmdb_id: number;
      season_number: number;
      rating: number | null;
      review_text: string;
      created_at: string;
    }>;
  }>(reviewUrl, {
    revalidateOnFocus: false,
    dedupingInterval: 20000,
  });

  const { data: ownProfileData } = useSWR<{
    profile?: {
      display_name?: string;
      username?: string;
      bio?: string;
      avatar_url?: string;
      location?: string;
      favorite_genres?: string[];
      favorite_movie_ids?: string[];
      favorite_tv_ids?: string[];
      is_private?: boolean;
    };
  }>(isOwnProfile ? "/api/profiles/me" : null, {
    revalidateOnFocus: false,
    dedupingInterval: 30000,
  });

  const seasonRatingsList = seasonRatingsData?.ratings ?? seasonRatingsData?.seasonRatings ?? [];
  const seasonReviewsList = seasonReviewsData?.reviews ?? [];

  useEffect(() => {
    if (ownProfileData?.profile) {
      updateProfile({
        displayName: ownProfileData.profile.display_name,
        username: ownProfileData.profile.username,
        bio: ownProfileData.profile.bio,
        avatarUrl: ownProfileData.profile.avatar_url,
        location: ownProfileData.profile.location,
        favoriteGenres: ownProfileData.profile.favorite_genres || [],
        favoriteMovieIds: ownProfileData.profile.favorite_movie_ids || [],
        favoriteTVIds: ownProfileData.profile.favorite_tv_ids || [],
        isPrivate: ownProfileData.profile.is_private,
      });
    } else if (!isOwnProfile && username) {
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
  }, [ownProfileData, isOwnProfile, username, updateProfile]);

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
        .filter((it) => it.reviewText && it.reviewText.trim().length > 0)
        .map((it) => ({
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
        .filter((it): it is ProfileLibraryItem & { rating: number } => typeof it.rating === "number" && it.rating > 0)
        .map((it) => {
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
          const libItem = libraryData?.items?.find((item) => item.mediaId === id);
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
    const exportRows = (libraryData?.items || []).map((item) => ({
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

  const favoriteMoviesList = useMemo(
    () =>
      favoriteMedia(
        dedupeCanonicalFavoriteIds(normalizeFavoriteIds(userProfile.favoriteMovieIds), mediaCatalog, "movie", 4)
      ).slice(0, 4),
    [favoriteMedia, mediaCatalog, userProfile.favoriteMovieIds]
  );

  const favoriteTvList = useMemo(
    () =>
      favoriteMedia(
        dedupeCanonicalFavoriteIds(normalizeFavoriteIds(userProfile.favoriteTVIds), mediaCatalog, "tv", 4)
      ).slice(0, 4),
    [favoriteMedia, mediaCatalog, userProfile.favoriteTVIds]
  );

  const coverOptions = useMemo(() => {
    const combined = [...favoriteMoviesList, ...favoriteTvList];
    const seen = new Set<string>();
    return combined
      .filter((item) => {
        if (!item?.id || seen.has(item.id)) return false;
        seen.add(item.id);
        return Boolean(item.backdropUrl || item.posterUrl);
      })
      .map((item) => ({
        id: item.id,
        title: item.title,
        url: item.backdropUrl || item.posterUrl,
      }));
  }, [favoriteMoviesList, favoriteTvList]);

  const effectiveCoverUrl = coverArtworkUrl || coverOptions[0]?.url || "";

  const recentWatchedItems = useMemo(() => {
    const items = Array.isArray(libraryData?.items) ? libraryData.items : [];
    return items
      .filter((it) => it.isWatched || it.rating || it.watchedDate)
      .slice()
      .sort((a, b) => {
        const da = a.watchedDate || a.updatedAt || "";
        const db = b.watchedDate || b.updatedAt || "";
        return db.localeCompare(da);
      })
      .slice(0, 12);
  }, [libraryData]);

  const diaryGroups = useMemo(() => {
    const items = Array.isArray(libraryData?.items) ? libraryData.items : [];
    const dated = items
      .filter((it): it is ProfileLibraryItem & { watchedDate: string } => Boolean(it.watchedDate))
      .slice()
      .sort((a, b) => String(b.watchedDate).localeCompare(String(a.watchedDate)));
    const groups = new Map<string, ProfileLibraryItem[]>();
    for (const item of dated) {
      const d = new Date(item.watchedDate);
      const label = Number.isNaN(d.getTime())
        ? String(item.watchedDate).slice(0, 7)
        : d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
      const list = groups.get(label) || [];
      list.push(item);
      groups.set(label, list);
    }
    return Array.from(groups.entries());
  }, [libraryData]);

  const { decadeBreakdown, languageBreakdown, countryBreakdown } = useMemo(() => {
    const items = (libraryData?.items || []).filter(
      (it) => it.isWatched || it.rating || it.watchedDate
    );
    const decades = new Map<string, number>();
    const langs = new Map<string, number>();
    const countries = new Map<string, number>();

    for (const it of items) {
      if (it.releaseYear && Number(it.releaseYear) > 1890) {
        const dec = `${Math.floor(Number(it.releaseYear) / 10) * 10}s`;
        decades.set(dec, (decades.get(dec) || 0) + 1);
      }
      const lang = (it.originalLanguage || it.language || "").trim().toUpperCase();
      if (lang) langs.set(lang, (langs.get(lang) || 0) + 1);
      const itemCountries: string[] = Array.isArray(it.countries)
        ? it.countries
        : it.country
        ? [it.country]
        : [];
      for (const c of itemCountries) {
        if (c) countries.set(c, (countries.get(c) || 0) + 1);
      }
    }

    const toSorted = (m: Map<string, number>) =>
      Array.from(m.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([name, count]) => ({ name, count }));

    return {
      decadeBreakdown: toSorted(decades),
      languageBreakdown: toSorted(langs),
      countryBreakdown: toSorted(countries),
    };
  }, [libraryData]);

  const heatmapWeeks = useMemo(() => {
    const items = Array.isArray(libraryData?.items) ? libraryData.items : [];
    const countsByDay = new Map<string, number>();
    for (const it of items) {
      if (!it.watchedDate) continue;
      const day = String(it.watchedDate).slice(0, 10);
      countsByDay.set(day, (countsByDay.get(day) || 0) + 1);
    }
    const today = new Date();
    const totalDays = 112; // 16 weeks
    const days: Array<{ date: string; count: number }> = [];
    for (let i = totalDays - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.push({ date: key, count: countsByDay.get(key) || 0 });
    }
    const weeks: Array<Array<{ date: string; count: number }>> = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }
    return weeks;
  }, [libraryData]);

  return (
    <div className="w-full min-w-0 max-w-7xl mx-auto min-h-screen py-5 sm:py-8 px-4 sm:px-6 space-y-6 relative z-1 overflow-x-clip bg-[#08090A] text-[#E4E5E7]">
      {/* 1. CINEMATIC PROFILE HEADER WITH CUSTOMISABLE COVER */}
      <div className="rounded-xl bg-[#111214] border border-white/[0.08] overflow-hidden min-w-0 max-w-full">
        {/* Cover Artwork Banner */}
        <div className="relative h-36 sm:h-48 w-full bg-[#08090A] overflow-hidden">
          {effectiveCoverUrl ? (
            <Image
              src={effectiveCoverUrl}
              alt="Profile cover artwork"
              fill
              sizes="1280px"
              className="object-cover opacity-55"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-[#16181C] via-[#0E0F12] to-[#1D0B0E]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#111214] via-[#111214]/45 to-transparent" />

          {isOwnProfile && (
            <button
              type="button"
              onClick={() => setIsCoverPickerOpen((p) => !p)}
              className="absolute top-3 right-3 px-3 py-1.5 rounded-lg bg-[#08090A]/80 hover:bg-[#111214] border border-white/15 text-[11px] font-medium text-[#E4E5E7] flex items-center gap-1.5 cursor-pointer backdrop-blur-sm transition-colors"
            >
              <Camera className="w-3.5 h-3.5 text-[#A62633]" />
              <span>Change Cover</span>
            </button>
          )}
        </div>

        {/* Cover Picker Popover */}
        {isOwnProfile && isCoverPickerOpen && (
          <div className="p-4 border-b border-white/[0.08] bg-[#0B0C0E] space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#E4E5E7]">
                Select cover artwork from your Favourite Movies &amp; TV Shows
              </p>
              <div className="flex items-center gap-2">
                {coverArtworkUrl && (
                  <button
                    type="button"
                    onClick={() => handleSaveCoverArtwork("")}
                    className="text-[11px] text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsCoverPickerOpen(false)}
                  className="text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            {coverOptions.length === 0 ? (
              <p className="text-xs text-[#92979E]">
                Add titles to your Favourite 4 Movies or TV Shows in Edit Profile to unlock custom cover artwork.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {coverOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSaveCoverArtwork(opt.url)}
                    className={`relative h-20 rounded-lg overflow-hidden border text-left cursor-pointer transition-all ${
                      effectiveCoverUrl === opt.url
                        ? "border-[#A62633] ring-1 ring-[#A62633]"
                        : "border-white/10 hover:border-white/30"
                    }`}
                  >
                    <Image
                      src={opt.url}
                      alt={opt.title}
                      fill
                      sizes="240px"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                    <span className="absolute bottom-1.5 left-2 right-2 text-[11px] font-medium text-[#E4E5E7] truncate">
                      {opt.title}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="px-4 sm:px-6 pb-5 -mt-8 relative z-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            {/* Avatar & Identity */}
            <div className="flex items-end gap-4">
              <div className="relative shrink-0">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden bg-[#08090A] border-2 border-[#111214] ring-1 ring-white/15 flex items-center justify-center shadow-xl">
                  {userProfile.avatarUrl ? (
                    <Image
                      src={userProfile.avatarUrl}
                      alt={userProfile.displayName}
                      width={96}
                      height={96}
                      className="object-cover w-full h-full"
                    />
                  ) : (
                    <span className="text-2xl font-semibold text-[#E4E5E7]">
                      {(userProfile.displayName || userProfile.username || "C").charAt(0)}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1 min-w-0 pb-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#E4E5E7] truncate">
                    {userProfile.displayName}
                  </h1>
                  <span className="text-xs font-mono text-[#92979E]">
                    @{userProfile.username}
                  </span>
                  <span className="text-[11px] font-mono text-[#92979E]">
                    • Since {userProfile.joinedDate || "2026"}
                  </span>
                </div>

                {userProfile.bio && (
                  <p className="text-xs text-[#92979E] max-w-2xl line-clamp-2">
                    {userProfile.bio}
                  </p>
                )}

                {(userProfile.favoriteGenres || []).length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {(userProfile.favoriteGenres || []).slice(0, 6).map((g) => (
                      <span
                        key={g}
                        className="text-[11px] px-2 py-0.5 rounded bg-[#08090A] border border-white/[0.06] text-[#92979E]"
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
                  className="px-3.5 py-2 rounded-lg bg-[#24272B] hover:bg-[#2F3338] border border-white/10 text-xs font-medium text-[#E4E5E7] flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Edit3 className="w-3.5 h-3.5 text-[#A62633]" />
                  <span>Edit Profile</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleToggleFollow}
                    className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      isFollowing
                        ? "bg-[#111214] border border-[#A62633]/50 text-[#E4E5E7]"
                        : "bg-[#791B24] text-white hover:bg-[#8E202B]"
                    }`}
                  >
                    {isFollowing ? "Following" : "Follow"}
                  </button>
                  <button
                    onClick={handleSendFriendRequest}
                    disabled={friendStatus !== "none"}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[#24272B] border border-white/10 text-[#E4E5E7] cursor-pointer"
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

          {/* Authoritative Stats & Watch Time Bar */}
          <div className="mt-5 pt-4 border-t border-white/[0.06] space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.05]">
                <span className="text-[11px] text-[#92979E]">Movies Watched</span>
                <span className="text-sm font-semibold text-[#E4E5E7] tabular-nums">
                  {profileStats?.counts.moviesWatched ?? watchedMoviesCount}
                </span>
              </div>
              <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.05]">
                <span className="text-[11px] text-[#92979E]">
                  TV Shows
                  {profileStats && profileStats.counts.tvShowsInProgress > 0
                    ? ` (+${profileStats.counts.tvShowsInProgress} active)`
                    : ""}
                </span>
                <span className="text-sm font-semibold text-[#E4E5E7] tabular-nums">
                  {profileStats?.counts.tvShowsCompleted ??
                    libraryData?.stats?.totalWatchedTV ??
                    watchingShowsCount}
                </span>
              </div>
              <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.05]">
                <span className="text-[11px] text-[#92979E]">Total Watched</span>
                <span className="text-sm font-semibold text-[#E4E5E7] tabular-nums">
                  {profileStats?.counts.totalTitlesWatched ??
                    libraryData?.stats?.totalWatched ??
                    watchedMoviesCount + (libraryData?.stats?.totalWatchedTV ?? 0)}
                </span>
              </div>
              <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.05]">
                <span className="text-[11px] text-[#92979E]">Ratings</span>
                <span className="text-sm font-semibold text-[#E4E5E7] tabular-nums">
                  {profileStats?.counts.ratingsCount ?? totalRatingsCount}
                </span>
              </div>
              <div className="flex items-baseline justify-between px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.05] col-span-2 sm:col-span-1">
                <span className="text-[11px] text-[#92979E]">Reviews</span>
                <span className="text-sm font-semibold text-[#E4E5E7] tabular-nums">
                  {profileStats?.counts.reviewsCount ?? totalReviewsCount}
                </span>
              </div>
            </div>

            {profileStats && (
              <div className="px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.05] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#92979E]">Total Time Watched</span>
                <span className="text-[#E4E5E7] font-medium tabular-nums">
                  {profileStats.watchTime.totalHours.toLocaleString()} hours ·{" "}
                  {profileStats.watchTime.totalDays} days
                  {profileStats.watchTime.tvMinutes > 0 && (
                    <span className="text-[#92979E] font-normal">
                      {" "}
                      ({Math.round(profileStats.watchTime.movieMinutes / 60)}h film ·{" "}
                      {Math.round(profileStats.watchTime.tvMinutes / 60)}h TV)
                    </span>
                  )}
                  {profileStats.watchTime.isIncomplete && (
                    <span className="text-[#92979E] font-normal">
                      {" "}
                      · partial runtime data
                      {(profileStats.watchTime.missingMovieRuntimeCount > 0 ||
                        profileStats.watchTime.missingEpisodeRuntimeCount > 0) && (
                        <>
                          {" "}
                          ({profileStats.watchTime.missingMovieRuntimeCount} film,{" "}
                          {profileStats.watchTime.missingEpisodeRuntimeCount} ep missing)
                        </>
                      )}
                    </span>
                  )}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. 6-TAB PROFILE NAVIGATION */}
      <div className="flex items-center gap-1.5 border-b border-white/[0.08] pb-3 overflow-x-auto no-scrollbar">
        {[
          { id: "overview", label: "Overview", icon: Sparkles },
          { id: "library", label: "Library", icon: Film },
          { id: "diary", label: "Diary", icon: Calendar },
          { id: "reviews", label: `Reviews (${totalReviewsCount})`, icon: MessageSquare },
          { id: "statistics", label: "Statistics", icon: BarChart2 },
          ...(isOwnProfile ? [{ id: "friends", label: "Friends", icon: Users }] : []),
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer ${
                isActive
                  ? "bg-[#791B24] text-white font-semibold"
                  : "bg-[#111214] text-[#92979E] border border-white/[0.06] hover:text-[#E4E5E7]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3. TAB CONTENT */}

      {/* TAB: OVERVIEW */}
      {activeTab === "overview" && (
        <div className="space-y-8">
          {/* Favourite 4 Movies & TV Shows (never auto-assigned) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Favourite 4 Movies */}
            <section className="p-4 sm:p-5 rounded-xl bg-[#111214] border border-white/[0.08] space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#E4E5E7] flex items-center gap-2">
                  <Film className="w-4 h-4 text-[#A62633]" />
                  <span>Favourite Movies</span>
                </h2>
                {isOwnProfile && (
                  <button
                    type="button"
                    onClick={() => setIsEditingProfile(true)}
                    className="text-[11px] text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                  >
                    Edit Favourites
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                {[0, 1, 2, 3].map((slotIdx) => {
                  const fav = favoriteMoviesList[slotIdx];
                  if (!fav) {
                    return (
                      <button
                        key={`fav-m-empty-${slotIdx}`}
                        type="button"
                        onClick={() => isOwnProfile && setIsEditingProfile(true)}
                        className="aspect-[2/3] rounded-lg border border-dashed border-white/10 bg-[#08090A] flex flex-col items-center justify-center p-2 text-center hover:border-white/25 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4 text-[#92979E]/60 mb-1" />
                        <span className="text-[10px] text-[#92979E]/70">
                          {isOwnProfile ? "Add Film" : "Empty"}
                        </span>
                      </button>
                    );
                  }
                  const slug = fav.slug || fav.id;
                  return (
                    <Link
                      key={fav.id}
                      href={`/movie/${slug}`}
                      className="group relative aspect-[2/3] rounded-lg overflow-hidden bg-[#181A1E] border border-white/[0.08] hover:border-white/30 transition-colors"
                    >
                      <MediaImage
                        src={fav.posterUrl || ("poster" in fav && typeof fav.poster === "string" ? fav.poster : "")}
                        alt={fav.title}
                        fill
                        sizes="160px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </Link>
                  );
                })}
              </div>
            </section>

            {/* Favourite 4 TV Shows */}
            <section className="p-4 sm:p-5 rounded-xl bg-[#111214] border border-white/[0.08] space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#E4E5E7] flex items-center gap-2">
                  <Tv className="w-4 h-4 text-[#A62633]" />
                  <span>Favourite TV Shows</span>
                </h2>
                {isOwnProfile && (
                  <button
                    type="button"
                    onClick={() => setIsEditingProfile(true)}
                    className="text-[11px] text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                  >
                    Edit Favourites
                  </button>
                )}
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                {[0, 1, 2, 3].map((slotIdx) => {
                  const fav = favoriteTvList[slotIdx];
                  if (!fav) {
                    return (
                      <button
                        key={`fav-tv-empty-${slotIdx}`}
                        type="button"
                        onClick={() => isOwnProfile && setIsEditingProfile(true)}
                        className="aspect-[2/3] rounded-lg border border-dashed border-white/10 bg-[#08090A] flex flex-col items-center justify-center p-2 text-center hover:border-white/25 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4 text-[#92979E]/60 mb-1" />
                        <span className="text-[10px] text-[#92979E]/70">
                          {isOwnProfile ? "Add Series" : "Empty"}
                        </span>
                      </button>
                    );
                  }
                  const slug = fav.slug || fav.id;
                  return (
                    <Link
                      key={fav.id}
                      href={`/tv/${slug}`}
                      className="group relative aspect-[2/3] rounded-lg overflow-hidden bg-[#181A1E] border border-white/[0.08] hover:border-white/30 transition-colors"
                    >
                      <MediaImage
                        src={fav.posterUrl || ("poster" in fav && typeof fav.poster === "string" ? fav.poster : "")}
                        alt={fav.title}
                        fill
                        sizes="160px"
                        className="object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </Link>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Recent Activity */}
          <section className="p-4 sm:p-5 rounded-xl bg-[#111214] border border-white/[0.08] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#E4E5E7]">Recent Activity</h2>
              <button
                type="button"
                onClick={() => setActiveTab("library")}
                className="text-xs text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
              >
                View Full Library →
              </button>
            </div>

            {recentWatchedItems.length === 0 ? (
              <p className="text-xs text-[#92979E] py-6 text-center">
                No watched titles logged yet.
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {recentWatchedItems.map((it) => {
                  const poster = it.posterPath?.startsWith("http")
                    ? it.posterPath
                    : it.posterPath
                    ? `https://image.tmdb.org/t/p/w342${it.posterPath}`
                    : "/images/placeholder.jpg";
                  const tmdbNumeric = String(it.mediaId || "").replace(
                    /^tmdb-(movie|tv)-/,
                    ""
                  );
                  const href = `/${it.mediaType === "tv" ? "tv" : "movie"}/tmdb-${tmdbNumeric}`;
                  return (
                    <div key={it.mediaId} className="group relative space-y-1.5">
                      <Link href={href} className="block">
                        <div className="relative aspect-[2/3] rounded-lg overflow-hidden bg-[#181A1E] border border-white/[0.06] group-hover:border-white/25">
                          <MediaImage
                            src={poster}
                            alt={it.title}
                            fill
                            sizes="160px"
                            className="object-cover transition-transform duration-300 group-hover:scale-105"
                          />
                          {typeof it.rating === "number" && it.rating > 0 && (
                            <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#08090A]/85 border border-white/15 text-[10px] font-mono text-[#E4E5E7] flex items-center gap-0.5">
                              <Star className="w-2.5 h-2.5 text-[#A62633] fill-[#A62633]" />
                              {Number(it.rating).toFixed(1)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#E4E5E7] truncate group-hover:text-white mt-1.5">
                          {it.title}
                        </p>
                      </Link>
                      {isOwnProfile && (
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await fetch(
                              `/api/user/library?mediaId=${encodeURIComponent(it.mediaId)}&mode=unwatch`,
                              { method: "DELETE" }
                            );
                            if (res.ok) {
                              showToast("Removed from watched", it.title, "default");
                              void fetchProfileLibrary();
                            }
                          }}
                          title={`Remove ${it.title} from watched`}
                          aria-label={`Remove ${it.title} from watched`}
                          className="absolute top-1.5 right-1.5 z-10 opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 rounded-md bg-black/80 hover:bg-[#791B24] border border-white/15 text-[#E4E5E7] transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB: LIBRARY */}
      {activeTab === "library" && (
        <ProfileLibraryTab
          isOwnProfile={isOwnProfile}
          username={username}
          initialOpenImport={initialOpenImport}
          onLibraryUpdated={fetchProfileLibrary}
        />
      )}

      {/* TAB: DIARY */}
      {activeTab === "diary" && (
        <div className="space-y-6">
          {diaryGroups.length === 0 ? (
            <div className="p-12 rounded-xl bg-[#111214] border border-white/[0.08] text-center space-y-2">
              <Calendar className="w-8 h-8 text-[#92979E]/40 mx-auto" />
              <h3 className="text-base font-semibold text-[#E4E5E7]">
                No dated diary entries yet
              </h3>
              <p className="text-xs text-[#92979E] max-w-md mx-auto">
                Diary entries appear chronologically whenever a watched date is recorded (either from CINNOIR logging or Letterboxd diary import).
              </p>
            </div>
          ) : (
            diaryGroups.map(([monthTitle, entries]) => (
              <section key={monthTitle} className="space-y-3">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                  <h3 className="text-sm font-semibold text-[#E4E5E7]">{monthTitle}</h3>
                  <span className="text-xs font-mono text-[#92979E]">
                    {entries.length} {entries.length === 1 ? "entry" : "entries"}
                  </span>
                </div>
                <div className="divide-y divide-white/[0.05] rounded-xl bg-[#111214] border border-white/[0.08]">
                  {entries.map((entry) => {
                    const dayNum = String(entry.watchedDate).slice(8, 10) || "—";
                    const poster = entry.posterPath?.startsWith("http")
                      ? entry.posterPath
                      : entry.posterPath
                      ? `https://image.tmdb.org/t/p/w185${entry.posterPath}`
                      : "/images/placeholder.jpg";
                    const tmdbNumeric = String(entry.mediaId || "").replace(
                      /^tmdb-(movie|tv)-/,
                      ""
                    );
                    const href = `/${
                      entry.mediaType === "tv" ? "tv" : "movie"
                    }/tmdb-${tmdbNumeric}`;
                    return (
                      <Link
                        key={`${entry.mediaId}-${entry.watchedDate}`}
                        href={href}
                        className="flex items-center gap-3.5 p-3 hover:bg-[#17191C] transition-colors"
                      >
                        <span className="w-8 text-center font-mono text-sm font-semibold text-[#92979E] shrink-0">
                          {dayNum}
                        </span>
                        <div className="relative w-10 aspect-[2/3] rounded overflow-hidden bg-[#181A1E] shrink-0">
                          <MediaImage
                            src={poster}
                            alt={entry.title}
                            fill
                            sizes="40px"
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-[#E4E5E7] truncate">
                            {entry.title}
                          </p>
                          <div className="flex items-center gap-2 text-[11px] text-[#92979E]">
                            <span>{entry.releaseYear || "—"}</span>
                            <span className="uppercase font-mono text-[10px]">
                              {entry.mediaType === "tv" ? "TV" : "Film"}
                            </span>
                            {entry.rewatch && (
                              <span className="px-1.5 py-0.2 rounded bg-[#24272B] text-[10px] text-[#E4E5E7]">
                                Rewatch
                              </span>
                            )}
                          </div>
                        </div>
                        {typeof entry.rating === "number" && entry.rating > 0 && (
                          <span className="inline-flex items-center gap-1 text-xs font-mono text-[#E4E5E7] shrink-0">
                            <Star className="w-3.5 h-3.5 text-[#A62633] fill-[#A62633]" />
                            {Number(entry.rating).toFixed(1)}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      {/* TAB: FRIENDS */}
      {activeTab === "friends" && isOwnProfile && <ProfileFriendsTab />}

      {/* TAB: STATISTICS */}
      {activeTab === "statistics" && (
        <div className="space-y-6">
          {/* 16-Week Viewing Activity Heatmap */}
          <div className="p-5 rounded-xl bg-[#111214] border border-white/[0.08] space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-semibold text-[#E4E5E7]">
                  Viewing Activity (Last 16 Weeks)
                </h4>
                <p className="text-xs text-[#92979E]">
                  Daily logged watches from dated history.
                </p>
              </div>
              <span className="text-xs font-mono text-[#92979E]">112 days</span>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {heatmapWeeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-1.5">
                  {week.map((day) => (
                    <div
                      key={day.date}
                      title={`${day.date}: ${day.count} logged`}
                      className={`w-3.5 h-3.5 rounded-[3px] border border-white/[0.04] ${
                        day.count === 0
                          ? "bg-[#08090A]"
                          : day.count === 1
                          ? "bg-[#791B24]/60"
                          : "bg-[#A62633]"
                      }`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {totalRatingsCount > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Rating Distribution */}
              <div className="p-5 rounded-xl bg-[#111214] border border-white/[0.08] space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div>
                    <h4 className="text-sm font-semibold text-[#E4E5E7]">
                      Rating Distribution
                    </h4>
                    <p className="text-[11px] text-[#92979E]">
                      Personal scores across 1 to 5 stars.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#E4E5E7]">
                    {totalRatingsCount} rated
                  </span>
                </div>

                <div className="space-y-3">
                  {ratingDistribution.map(({ star, count, percentage }) => (
                    <div key={star} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-[#E4E5E7] flex items-center gap-1">
                          {star}{" "}
                          <Star className="w-3 h-3 fill-[#A62633] text-[#A62633]" />
                        </span>
                        <span className="text-[#92979E]">
                          {count} ({percentage}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#08090A] overflow-hidden">
                        <div
                          className="h-full bg-[#A62633] rounded-full transition-all duration-500"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Genre Affinity */}
              <div className="p-5 rounded-xl bg-[#111214] border border-white/[0.08] space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-white/[0.06]">
                  <div>
                    <h4 className="text-sm font-semibold text-[#E4E5E7]">
                      Genre Affinity
                    </h4>
                    <p className="text-[11px] text-[#92979E]">
                      Top genres across your watched &amp; rated catalog.
                    </p>
                  </div>
                  <span className="text-xs font-mono text-[#E4E5E7]">
                    {genreBreakdown.length} genres
                  </span>
                </div>

                <div className="space-y-3">
                  {genreBreakdown.map((g) => (
                    <div key={g.name} className="space-y-1">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-[#E4E5E7]">{g.name}</span>
                        <span className="text-[#92979E]">{g.count} titles</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#08090A] overflow-hidden">
                        <div
                          className="h-full bg-[#E4E5E7]/80 rounded-full transition-all duration-500"
                          style={{ width: `${Math.min(100, g.percentage * 2)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Decades & Languages */}
              <div className="p-5 rounded-xl bg-[#111214] border border-white/[0.08] space-y-4">
                <h4 className="text-sm font-semibold text-[#E4E5E7] pb-2 border-b border-white/[0.06]">
                  Top Decades
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {decadeBreakdown.map((d) => (
                    <div
                      key={d.name}
                      className="p-3 rounded-lg bg-[#08090A] border border-white/[0.05] flex items-center justify-between text-xs"
                    >
                      <span className="font-mono text-[#E4E5E7]">{d.name}</span>
                      <span className="font-mono text-[#92979E]">{d.count}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-5 rounded-xl bg-[#111214] border border-white/[0.08] space-y-4">
                <h4 className="text-sm font-semibold text-[#E4E5E7] pb-2 border-b border-white/[0.06]">
                  Languages &amp; Countries
                </h4>
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {languageBreakdown.map((l) => (
                      <span
                        key={l.name}
                        className="px-2.5 py-1 rounded bg-[#08090A] border border-white/[0.06] text-xs font-mono text-[#E4E5E7]"
                      >
                        {l.name} · {l.count}
                      </span>
                    ))}
                  </div>
                  {countryBreakdown.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {countryBreakdown.map((c) => (
                        <span
                          key={c.name}
                          className="px-2.5 py-1 rounded bg-[#181A1E] border border-white/[0.06] text-xs text-[#92979E]"
                        >
                          {c.name} ({c.count})
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Archive Export */}
              <div className="lg:col-span-2 p-5 rounded-xl bg-[#111214] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold text-[#E4E5E7]">
                    Export CINNOIR Archive
                  </h4>
                  <p className="text-xs text-[#92979E]">
                    Download your full ratings, watched history, watchlist, and reviews anytime.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleExportArchive("csv")}
                    className="px-4 py-2 rounded-lg bg-[#08090A] hover:bg-[#1B1D21] border border-white/10 text-xs font-medium text-[#E4E5E7] flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-[#A62633]" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportArchive("json")}
                    className="px-4 py-2 rounded-lg bg-[#791B24] hover:bg-[#8E202B] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export JSON</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-12 rounded-xl bg-[#111214] border border-white/[0.08] text-center space-y-3">
              <BarChart2 className="w-8 h-8 text-[#92979E]/40 mx-auto" />
              <h4 className="text-base font-semibold text-[#E4E5E7]">
                Insufficient Rating Data
              </h4>
              <p className="text-xs text-[#92979E] max-w-md mx-auto">
                Rate movies or television shows to unlock your rating distribution and genre analytics.
              </p>
            </div>
          )}
        </div>
      )}

      {/* TAB: REVIEWS */}
      {activeTab === "reviews" && (
        <div className="space-y-4">
          <h3 className="text-base font-semibold text-[#E4E5E7]">
            Authored Reviews ({totalReviewsCount})
          </h3>

          {userReviews.length > 0 ? (
            <div className="space-y-3">
              {userReviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-4 rounded-xl bg-[#111214] border border-white/[0.08] space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-[#E4E5E7] truncate">
                        {rev.mediaTitle} ({rev.mediaYear})
                      </h4>
                      <span className="text-[11px] text-[#92979E] font-mono">
                        {new Date(rev.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[#E4E5E7] font-mono text-xs shrink-0">
                      <Star className="w-3.5 h-3.5 fill-[#A62633] text-[#A62633]" />
                      <span>{rev.rating}.0</span>
                    </div>
                  </div>
                  <p className="text-xs text-[#E4E5E7]/85 leading-relaxed">
                    {rev.reviewText}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-8 rounded-xl bg-[#111214] border border-white/[0.08] text-center text-xs text-[#92979E]">
              No reviews written yet. Write a review from any movie or television detail page.
            </div>
          )}

          {(seasonRatingsList.length > 0 || seasonReviewsList.length > 0) && (
            <div className="pt-6 border-t border-white/[0.08] space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#E4E5E7]">
                  Season Ratings &amp; Reviews (
                  {seasonReviewsList.length +
                    seasonRatingsList.filter((r) => r.rating != null).length}
                  )
                </h3>
                <span className="text-[11px] font-mono text-[#92979E]">
                  Per-season entries do not mark full series completed
                </span>
              </div>

              {seasonRatingsList.filter((r) => r.rating != null).length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {seasonRatingsList
                    .filter((r) => r.rating != null)
                    .sort((a, b) => a.tv_tmdb_id - b.tv_tmdb_id || a.season_number - b.season_number)
                    .map((sr) => {
                      const showName =
                        mediaCatalog[`tmdb-tv-${sr.tv_tmdb_id}`]?.title ||
                        recentWatchedItems.find((i) => i.tmdbId === sr.tv_tmdb_id && i.mediaType === "tv")?.title ||
                        `TV Show #${sr.tv_tmdb_id}`;
                      return (
                        <div
                          key={`${sr.tv_tmdb_id}-${sr.season_number}`}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#111214] border border-white/[0.08] text-xs"
                        >
                          <Link
                            href={`/tv/tmdb-${sr.tv_tmdb_id}`}
                            className="inline-flex items-center gap-2 hover:text-white transition-colors"
                          >
                            <span className="text-[#E4E5E7] font-medium">
                              {showName} — Season {sr.season_number}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#E4E5E7] font-mono">
                              <Star className="w-3 h-3 fill-[#A62633] text-[#A62633]" />
                              {Number(sr.rating).toFixed(1)}/5
                            </span>
                          </Link>
                          {isOwnProfile && (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await fetch(
                                  `/api/user/season-ratings?show=${sr.tv_tmdb_id}&season=${sr.season_number}`,
                                  { method: "DELETE" }
                                );
                                if (res.ok) {
                                  showToast("Season rating removed", `${showName} — Season ${sr.season_number}`, "default");
                                  void mutateSeasonRatings();
                                }
                              }}
                              aria-label={`Delete rating for ${showName} Season ${sr.season_number}`}
                              className="text-[#92979E] hover:text-[#E05260] cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}

              {seasonReviewsList.length > 0 && (
                <div className="space-y-3">
                  {seasonReviewsList.map((sr) => {
                    const showName =
                      mediaCatalog[`tmdb-tv-${sr.tv_tmdb_id}`]?.title ||
                      recentWatchedItems.find((i) => i.tmdbId === sr.tv_tmdb_id && i.mediaType === "tv")?.title ||
                      `TV Show #${sr.tv_tmdb_id}`;
                    return (
                      <div
                        key={`${sr.id}-${sr.tv_tmdb_id}-${sr.season_number}`}
                        className="p-4 rounded-xl bg-[#111214] border border-white/[0.08] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Link href={`/tv/tmdb-${sr.tv_tmdb_id}`} className="min-w-0 hover:underline">
                            <h4 className="text-sm font-semibold text-[#E4E5E7] truncate">
                              {showName} — Season {sr.season_number}
                            </h4>
                            <span className="text-[11px] text-[#92979E] font-mono">
                              {new Date(sr.created_at).toLocaleDateString()}
                            </span>
                          </Link>
                          <div className="flex items-center gap-2.5 shrink-0">
                            {typeof sr.rating === "number" && (
                              <div className="flex items-center gap-1 text-[#E4E5E7] font-mono text-xs">
                                <Star className="w-3.5 h-3.5 fill-[#A62633] text-[#A62633]" />
                                <span>{Number(sr.rating).toFixed(1)}/5</span>
                              </div>
                            )}
                            {isOwnProfile && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await fetch(
                                    `/api/user/season-reviews?id=${encodeURIComponent(sr.id)}`,
                                    { method: "DELETE" }
                                  );
                                  if (res.ok) {
                                    showToast("Season review deleted", `${showName} — Season ${sr.season_number}`, "default");
                                    void mutateSeasonReviews();
                                  }
                                }}
                                aria-label={`Delete review for ${showName} Season ${sr.season_number}`}
                                className="text-[#92979E] hover:text-[#E05260] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-[#E4E5E7]/85 leading-relaxed">
                          {sr.review_text}
                        </p>
                      </div>
                    );
                  })}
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
