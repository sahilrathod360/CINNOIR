import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  StarRatingValue,
  WatchlistStatus,
  UserReview,
  CustomList,
  TasteProfile,
  MediaItem,
  TrackedMovieRecord,
  TrackedShowRecord,
  TrackedShowStatus,
  NextUnwatchedEpisode,
  UserProfile,
  NotificationItem,
  UserSettings,
} from "@/types";
import {
  MOCK_MEDIA,
  MOCK_REVIEWS,
  MOCK_CUSTOM_LISTS,
  INITIAL_TRACKED_SHOWS,
  INITIAL_TRACKED_MOVIES,
} from "@/data/mockData";

export interface StoredRating {
  mediaId: string;
  rating: StarRatingValue;
  ratedAt: string;
}

export interface StoredWatchlistItem {
  mediaId: string;
  status: WatchlistStatus;
  addedAt: string;
  priority: 1 | 2 | 3;
  note?: string;
  category?: string;
  mood?: string;
}

export interface ThisOrThatVoteRecord {
  matchupId: string;
  selectedItemId: string;
  category: string;
  timestamp: string;
}

interface ToastMessage {
  id: string;
  title: string;
  message?: string;
  type?: "gold" | "crimson" | "default";
}

interface CinnoirStoreState {
  mediaCatalog: Record<string, MediaItem>;
  cacheMedia: (media: MediaItem) => void;
  cacheMultipleMedia: (mediaList: MediaItem[]) => void;
  // Ratings
  userRatings: Record<string, StoredRating>;
  setRating: (mediaId: string, rating: StarRatingValue) => void;
  removeRating: (mediaId: string) => void;

  // Watchlist
  watchlist: Record<string, StoredWatchlistItem>;
  setWatchlistStatus: (mediaId: string, status: WatchlistStatus | null) => void;
  updateWatchlistMeta: (
    mediaId: string,
    meta: Partial<Pick<StoredWatchlistItem, "priority" | "note" | "category" | "mood">>
  ) => void;

  // Reviews
  reviews: UserReview[];
  addReview: (review: Omit<UserReview, "id" | "createdAt" | "likesCount">) => void;
  toggleLikeReview: (reviewId: string) => void;

  // Custom Lists
  customLists: CustomList[];
  createCustomList: (
    title: string,
    description: string,
    isPrivate: boolean,
    initialItemIds?: string[]
  ) => string;
  addItemToCustomList: (listId: string, mediaId: string) => void;
  removeItemFromCustomList: (listId: string, mediaId: string) => void;
  deleteCustomList: (listId: string) => void;

  // This or That
  thisOrThatVotes: ThisOrThatVoteRecord[];
  recordThisOrThatVote: (matchupId: string, selectedItemId: string, category: string) => void;
  clearThisOrThatHistory: () => void;

  // NOIRTRACKER: Movie & TV Tracking
  trackedMovies: Record<string, TrackedMovieRecord>;
  trackedShows: Record<string, TrackedShowRecord>;
  trackMovie: (
    mediaId: string,
    releaseDate?: string,
    releaseType?: "theatrical" | "digital" | "festival",
    country?: string
  ) => void;
  untrackMovie: (mediaId: string) => void;
  toggleMovieReminder: (mediaId: string) => void;
  setMovieWatched: (mediaId: string, isWatched: boolean) => void;

  trackShow: (mediaId: string, status?: TrackedShowStatus) => void;
  untrackShow: (mediaId: string) => void;
  setShowStatus: (mediaId: string, status: TrackedShowStatus) => void;
  toggleEpisodeWatched: (mediaId: string, episodeId: string) => void;
  markSeasonWatched: (mediaId: string, episodeIds: string[], watched: boolean) => void;

  // NOIRTRACKER Selectors
  getNextUnwatchedEpisode: (mediaId: string) => NextUnwatchedEpisode | null;
  getShowProgress: (mediaId: string) => {
    watchedCount: number;
    totalCount: number;
    percentage: number;
    nextEpisode: NextUnwatchedEpisode | null;
  };

  // Global UI
  isSearchOpen: boolean;
  openSearch: () => void;
  closeSearch: () => void;
  toggleSearch: () => void;

  isSettingsOpen: boolean;
  openSettings: () => void;
  closeSettings: () => void;
  toggleSettings: () => void;

  isNotificationsOpen: boolean;
  openNotifications: () => void;
  closeNotifications: () => void;
  toggleNotifications: () => void;

  isAuthOpen: boolean;
  authMode: "signin" | "signup";
  openAuth: (mode?: "signin" | "signup") => void;
  closeAuth: () => void;
  currentUser: {
    id: string;
    email?: string;
    username?: string;
    displayName?: string;
    avatarUrl?: string;
  } | null;
  isAuthLoading: boolean;
  setCurrentUser: (
    user: {
      id: string;
      email?: string;
      username?: string;
      displayName?: string;
      avatarUrl?: string;
    } | null
  ) => void;
  checkAuth: () => Promise<void>;
  logout: () => Promise<void>;

  // Profile Management
  userProfile: UserProfile;
  updateProfile: (data: Partial<UserProfile>) => void;

  // Real Notification Center
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  addNotification: (notification: Omit<NotificationItem, "id" | "timestamp" | "read">) => void;
  clearAllNotifications: () => void;

  // Persistent User Settings
  userSettings: UserSettings;
  updateSettings: <K extends keyof UserSettings>(section: K, values: Partial<UserSettings[K]>) => void;

  // Toasts
  activeToast: ToastMessage | null;
  showToast: (title: string, message?: string, type?: "gold" | "crimson" | "default") => void;
  dismissToast: () => void;

  // Taste Analysis calculation
  calculateLiveTasteProfile: () => TasteProfile | null;
}

type PersistedCinnoirState = Partial<
  Pick<
    CinnoirStoreState,
    | "currentUser"
    | "userProfile"
    | "mediaCatalog"
    | "userSettings"
    | "notifications"
    | "userRatings"
    | "watchlist"
    | "reviews"
    | "customLists"
    | "thisOrThatVotes"
    | "trackedMovies"
    | "trackedShows"
  >
>;

export const INITIAL_USER_PROFILE: UserProfile = {
  username: "sahilrathod",
  displayName: "Sahil Rathod",
  bio: "Senior product architect and cinephile. Dedicated to deep character studies, atmospheric neo-noir, and philosophical science fiction.",
  avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80",
  location: "Mumbai, India",
  favoriteGenres: ["Psychological Thriller", "Science Fiction", "Crime", "Mystery"],
  favoriteMediaIds: [],
  favoriteMovieIds: [],
  favoriteTVIds: [],
  isPrivate: false,
  joinedDate: "October 2026",
};

export const INITIAL_USER_RATINGS: Record<string, StoredRating> = {
  "m-1": { mediaId: "m-1", rating: 5, ratedAt: "2026-10-15T12:00:00Z" },
  "tv-1": { mediaId: "tv-1", rating: 5, ratedAt: "2026-10-16T15:30:00Z" },
  "m-4": { mediaId: "m-4", rating: 4, ratedAt: "2026-10-18T18:20:00Z" },
};

export const INITIAL_WATCHLIST: Record<string, StoredWatchlistItem> = {
  "m-2": { mediaId: "m-2", status: "watched", addedAt: "2026-09-01T10:00:00Z", priority: 2 },
  "m-3": { mediaId: "m-3", status: "want_to_watch", addedAt: "2026-09-12T14:00:00Z", priority: 3 },
  "tv-2": { mediaId: "tv-2", status: "watching", addedAt: "2026-10-05T09:00:00Z", priority: 1 },
  "m-8": { mediaId: "m-8", status: "want_to_watch", addedAt: "2026-10-20T11:00:00Z", priority: 2 },
};

export const useCinnoirStore = create<CinnoirStoreState>()(
  persist(
    (set, get) => ({
      // Real Profile State
      userProfile: { ...INITIAL_USER_PROFILE },

      mediaCatalog: Object.fromEntries(MOCK_MEDIA.map((media) => [media.id, media])),
      cacheMedia: (media) => {
        set((state) => ({
          mediaCatalog: (() => {
            const nextCatalog = { ...state.mediaCatalog, [media.id]: media };
            const protectedIds = new Set([
              ...Object.keys(state.userRatings),
              ...Object.keys(state.watchlist),
              ...Object.keys(state.trackedMovies),
              ...Object.keys(state.trackedShows),
              ...state.userProfile.favoriteMediaIds,
              ...state.userProfile.favoriteMovieIds,
              ...state.userProfile.favoriteTVIds,
            ]);
            const entries = Object.entries(nextCatalog);
            if (entries.length <= 250) return nextCatalog;
            const retained = entries.filter(([id]) => protectedIds.has(id) || id === media.id).slice(-250);
            return Object.fromEntries(retained);
          })(),
        }));
      },

      cacheMultipleMedia: (mediaList) => {
        if (!mediaList || mediaList.length === 0) return;
        set((state) => {
          const nextCatalog = { ...state.mediaCatalog };
          for (const media of mediaList) {
            if (media && media.id) {
              nextCatalog[media.id] = media;
            }
          }
          return { mediaCatalog: nextCatalog };
        });
      },

      updateProfile: (data) => {
        set((state) => ({
          userProfile: { ...state.userProfile, ...data },
        }));
        get().showToast("Profile Updated", "Your changes have been saved to your personal vault.", "gold");
      },

      // Notifications Center State
      notifications: [
        {
          id: "notif-1",
          title: "Theatrical Premiere Approaching",
          message: "Avengers: Doomsday release countdown is active in your NOIRTRACKER.",
          timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
          read: false,
          type: "release",
          link: "/noirtracker",
          mediaId: "m-13",
        },
        {
          id: "notif-2",
          title: "Television Status Notice",
          message: "Severance has been updated in the worldwide TMDB broadcast index.",
          timestamp: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
          read: false,
          type: "episode",
          link: "/tv/severance",
          mediaId: "tv-1",
        },
        {
          id: "notif-3",
          title: "Taste Analysis Ready",
          message: "Your cinematic archetype has been calibrated from your personal library ratings.",
          timestamp: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
          read: true,
          type: "system",
          link: "/taste-analysis",
        },
      ],

      markNotificationRead: (id) => {
        set((state) => ({
          notifications: state.notifications.map((n) =>
            n.id === id ? { ...n, read: true } : n
          ),
        }));
      },

      markAllNotificationsRead: () => {
        set((state) => ({
          notifications: state.notifications.map((n) => ({ ...n, read: true })),
        }));
        get().showToast("All Caught Up", "All notifications marked as read.", "default");
      },

      deleteNotification: (id) => {
        set((state) => ({
          notifications: state.notifications.filter((n) => n.id !== id),
        }));
      },

      addNotification: (notification) => {
        const item: NotificationItem = {
          ...notification,
          id: `notif-${Date.now()}`,
          timestamp: new Date().toISOString(),
          read: false,
        };
        set((state) => ({
          notifications: [item, ...state.notifications],
        }));
      },

      clearAllNotifications: () => {
        set({ notifications: [] });
        get().showToast("Cleared", "Notification history cleared.", "default");
      },

      // User Settings State
      userSettings: {
        account: {
          username: "sahilrathod",
          displayName: "Sahil Rathod",
          isPrivate: false,
        },
        appearance: {
          accentColor: "gold",
          animationIntensity: "full",
        },
        notifications: {
          movieReminders: true,
          episodeReminders: true,
          inAppAlerts: true,
        },
        playback: {
          preferredLanguage: "English",
          preferredCountry: "India",
          defaultContentType: "all",
        },
        accessibility: {
          reduceMotion: false,
          spoilerBlur: true,
          largeText: false,
        },
      },

      updateSettings: (section, values) => {
        set((state) => ({
          userSettings: {
            ...state.userSettings,
            [section]: {
              ...state.userSettings[section],
              ...values,
            },
          },
        }));
        get().showToast("Settings Saved", "Your preferences are now active.", "gold");
      },

      // Modal Drawer UI states
      isSearchOpen: false,
      openSearch: () => set({ isSearchOpen: true }),
      closeSearch: () => set({ isSearchOpen: false }),
      toggleSearch: () => set((state) => ({ isSearchOpen: !state.isSearchOpen })),

      isSettingsOpen: false,
      openSettings: () => set({ isSettingsOpen: true }),
      closeSettings: () => set({ isSettingsOpen: false }),
      toggleSettings: () => set((state) => ({ isSettingsOpen: !state.isSettingsOpen })),

      isNotificationsOpen: false,
      openNotifications: () => set({ isNotificationsOpen: true }),
      closeNotifications: () => set({ isNotificationsOpen: false }),
      toggleNotifications: () => set((state) => ({ isNotificationsOpen: !state.isNotificationsOpen })),

      isAuthOpen: false,
      authMode: "signin",
      openAuth: (mode = "signin") => set({ isAuthOpen: true, authMode: mode }),
      closeAuth: () => set({ isAuthOpen: false }),
      currentUser: null,
      isAuthLoading: true,
      setCurrentUser: (user) => set({ currentUser: user, isAuthLoading: false }),
      checkAuth: async () => {
        try {
          let res = await fetch("/api/auth/user");
          let data = res.ok ? await res.json() : null;

          // In Personal-Use mode, seamlessly activate the personal curator workspace
          if (!data?.user) {
            try {
              const personalRes = await fetch("/api/auth/personal-session", { method: "POST" });
              if (personalRes.ok) {
                data = await personalRes.json();
              }
            } catch {
              // Ignore failure
            }
          }

          if (data?.user) {
            const username =
              data.profile?.username ||
              data.user.user_metadata?.username ||
              data.user.email?.split("@")[0] ||
              "sahil360";
            const displayName =
              data.profile?.display_name ||
              data.profile?.displayName ||
              data.user.user_metadata?.display_name ||
              "Sahil Rathod";
            const avatarUrl =
                data.profile?.avatar_url ||
                data.profile?.avatarUrl ||
                data.user.user_metadata?.avatar_url ||
                "";
              set({
                currentUser: {
                  id: data.user.id,
                  email: data.user.email,
                  username,
                  displayName,
                  avatarUrl,
                },
                isAuthLoading: false,
              });

              // Hydrate user cloud data from Supabase backend in parallel
              Promise.all([
                fetch("/api/user/ratings").then((r) => (r.ok ? r.json() : null)),
                fetch("/api/user/watchlist").then((r) => (r.ok ? r.json() : null)),
                fetch("/api/user/tracker").then((r) => (r.ok ? r.json() : null)),
              ])
                .then(([ratingsData, watchlistData, trackerData]) => {
                  const updates: Record<string, unknown> = {};
                  if (ratingsData?.ratings && Array.isArray(ratingsData.ratings) && ratingsData.ratings.length > 0) {
                    const ratingsMap: Record<string, { mediaId: string; rating: StarRatingValue; ratedAt: string }> = {};
                    ratingsData.ratings.forEach((r: { media_id: string; rating: number; rated_at: string }) => {
                      ratingsMap[r.media_id] = {
                        mediaId: r.media_id,
                        rating: r.rating as StarRatingValue,
                        ratedAt: r.rated_at,
                      };
                    });
                    updates.userRatings = ratingsMap;
                  }
                  if (watchlistData?.items && Array.isArray(watchlistData.items) && watchlistData.items.length > 0) {
                    const watchMap: Record<string, StoredWatchlistItem> = {};
                    watchlistData.items.forEach((item: { media_id: string; status: string; priority: number; note: string | null; added_at: string }) => {
                      watchMap[item.media_id] = {
                        mediaId: item.media_id,
                        status: item.status as WatchlistStatus,
                        priority: (item.priority || 2) as 1 | 2 | 3,
                        note: item.note || undefined,
                        addedAt: item.added_at,
                      };
                    });
                    updates.watchlist = watchMap;
                  }
                  if (trackerData?.trackedShows && Array.isArray(trackerData.trackedShows) && trackerData.trackedShows.length > 0) {
                    const showMap: Record<string, TrackedShowRecord> = {};
                    const epList = trackerData.trackedEpisodes || trackerData.episodes || [];
                    trackerData.trackedShows.forEach((s: { media_id: string; status: string; tracked_at: string }) => {
                      const episodes = epList.filter((ep: { media_id: string }) => ep.media_id === s.media_id);
                      showMap[s.media_id] = {
                        mediaId: s.media_id,
                        status: s.status as any,
                        watchedEpisodeIds: episodes.map((e: { episode_id?: string; season_number?: number; episode_number?: number }) => 
                          e.episode_id || `s${e.season_number}-e${e.episode_number}`
                        ),
                        trackedAt: s.tracked_at,
                      };
                    });
                    updates.trackedShows = showMap;
                  }
                  if (trackerData?.trackedMovies && Array.isArray(trackerData.trackedMovies) && trackerData.trackedMovies.length > 0) {
                    const movieMap: Record<string, TrackedMovieRecord> = {};
                    trackerData.trackedMovies.forEach((m: { media_id: string; release_date?: string | null; release_type?: string; country?: string; reminder_enabled?: boolean; is_watched?: boolean; tracked_at: string }) => {
                      movieMap[m.media_id] = {
                        mediaId: m.media_id,
                        releaseDate: m.release_date || "",
                        releaseType: (m.release_type as "theatrical" | "digital" | "festival") || "theatrical",
                        country: m.country || "United States",
                        reminderEnabled: m.reminder_enabled ?? true,
                        isWatched: m.is_watched ?? false,
                        trackedAt: m.tracked_at,
                      };
                    });
                    updates.trackedMovies = movieMap;
                  }
                  if (Object.keys(updates).length > 0) {
                    set(updates);
                  }
                })
                .catch(() => {});
              return;
            }
            set({ currentUser: null, isAuthLoading: false });
          } catch {
            set({ isAuthLoading: false });
          }
        },
      logout: async () => {
        try {
          await fetch("/api/auth/logout", { method: "POST" });
        } catch {
          // Continue local cleanup
        }
        set({ currentUser: null, isAuthLoading: false });
        get().showToast("Signed Out", "You have exited your cinema vault.", "default");
      },

      // Seeded with initial user ratings
      userRatings: { ...INITIAL_USER_RATINGS },

      setRating: (mediaId, rating) => {
        set((state) => ({
          userRatings: {
            ...state.userRatings,
            [mediaId]: {
              mediaId,
              rating,
              ratedAt: new Date().toISOString(),
            },
          },
        }));

        if (get().currentUser) {
          fetch("/api/user/ratings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mediaId, rating }),
          }).catch(() => {});
        }

        const media = MOCK_MEDIA.find((m) => m.id === mediaId);
        const ratingTextMap: Record<number, string> = {
          1: "Not for me",
          2: "Disappointing",
          3: "Average",
          4: "Really good",
          5: "Exceptional",
        };
        get().showToast(
          `Rated ${rating} ★ (${ratingTextMap[rating]})`,
          media ? media.title : undefined,
          "gold"
        );
      },

      removeRating: (mediaId) => {
        set((state) => {
          const next = { ...state.userRatings };
          delete next[mediaId];
          return { userRatings: next };
        });

        if (get().currentUser) {
          fetch(`/api/user/ratings?mediaId=${encodeURIComponent(mediaId)}`, {
            method: "DELETE",
          }).catch(() => {});
        }

        get().showToast("Rating removed", undefined, "default");
      },

      watchlist: { ...INITIAL_WATCHLIST },

      setWatchlistStatus: (mediaId, status) => {
        const media = MOCK_MEDIA.find((m) => m.id === mediaId);
        if (!status) {
          set((state) => {
            const next = { ...state.watchlist };
            delete next[mediaId];
            return { watchlist: next };
          });
          if (get().currentUser) {
            fetch(`/api/user/watchlist?mediaId=${encodeURIComponent(mediaId)}`, {
              method: "DELETE",
            }).catch(() => {});
          }
          get().showToast("Removed from library", media?.title, "default");
          return;
        }

        set((state) => ({
          watchlist: {
            ...state.watchlist,
            [mediaId]: {
              mediaId,
              status,
              addedAt: new Date().toISOString(),
              priority: state.watchlist[mediaId]?.priority || 2,
              note: state.watchlist[mediaId]?.note,
              category: state.watchlist[mediaId]?.category,
              mood: state.watchlist[mediaId]?.mood,
            },
          },
        }));

        if (get().currentUser) {
          fetch("/api/user/watchlist", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mediaId, status }),
          }).catch(() => {});
        }

        const statusLabels: Record<WatchlistStatus, string> = {
          want_to_watch: "Added to Want to Watch",
          watching: "Marked as Currently Watching",
          watched: "Marked as Watched",
          dropped: "Marked as Dropped",
        };
        get().showToast(statusLabels[status], media?.title, "gold");
      },

      updateWatchlistMeta: (mediaId, meta) => {
        set((state) => {
          const current = state.watchlist[mediaId];
          if (!current) return state;
          return {
            watchlist: {
              ...state.watchlist,
              [mediaId]: { ...current, ...meta },
            },
          };
        });
      },

      reviews: MOCK_REVIEWS,

      addReview: (reviewData) => {
        const newReview: UserReview = {
          ...reviewData,
          id: `rev-${Date.now()}`,
          createdAt: new Date().toISOString(),
          likesCount: 0,
          isLikedByCurrentUser: false,
        };
        set((state) => ({
          reviews: [newReview, ...state.reviews],
        }));
        get().showToast("Review published", reviewData.mediaTitle, "gold");
      },

      toggleLikeReview: (reviewId) => {
        set((state) => ({
          reviews: state.reviews.map((rev) => {
            if (rev.id !== reviewId) return rev;
            const isLiked = !rev.isLikedByCurrentUser;
            return {
              ...rev,
              isLikedByCurrentUser: isLiked,
              likesCount: isLiked ? rev.likesCount + 1 : Math.max(0, rev.likesCount - 1),
            };
          }),
        }));
      },

      customLists: MOCK_CUSTOM_LISTS,

      createCustomList: (title, description, isPrivate, initialItemIds = []) => {
        const id = `list-${Date.now()}`;
        const newList: CustomList = {
          id,
          title,
          description,
          isPrivate,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          itemIds: initialItemIds,
          creatorUsername: "cinnoir_member",
        };
        set((state) => ({
          customLists: [newList, ...state.customLists],
        }));
        get().showToast("List created", title, "gold");
        return id;
      },

      addItemToCustomList: (listId, mediaId) => {
        set((state) => ({
          customLists: state.customLists.map((list) => {
            if (list.id !== listId) return list;
            if (list.itemIds.includes(mediaId)) return list;
            return {
              ...list,
              itemIds: [...list.itemIds, mediaId],
              updatedAt: new Date().toISOString(),
            };
          }),
        }));
        get().showToast("Added to list", undefined, "gold");
      },

      removeItemFromCustomList: (listId, mediaId) => {
        set((state) => ({
          customLists: state.customLists.map((list) => {
            if (list.id !== listId) return list;
            return {
              ...list,
              itemIds: list.itemIds.filter((id) => id !== mediaId),
              updatedAt: new Date().toISOString(),
            };
          }),
        }));
        get().showToast("Removed from list", undefined, "default");
      },

      deleteCustomList: (listId) => {
        set((state) => ({
          customLists: state.customLists.filter((l) => l.id !== listId),
        }));
        get().showToast("List deleted", undefined, "default");
      },

      thisOrThatVotes: [],

      recordThisOrThatVote: (matchupId, selectedItemId, category) => {
        set((state) => ({
          thisOrThatVotes: [
            ...state.thisOrThatVotes.filter((v) => v.matchupId !== matchupId),
            {
              matchupId,
              selectedItemId,
              category,
              timestamp: new Date().toISOString(),
            },
          ],
        }));
      },

      clearThisOrThatHistory: () => {
        set({ thisOrThatVotes: [] });
        get().showToast("Comparison history reset", undefined, "default");
      },

      // ============================================
      // NOIRTRACKER: IMPLEMENTATION
      // ============================================

      trackedMovies: {},

      trackMovie: (mediaId, releaseDate, releaseType = "theatrical", country = "United States") => {
        const media = get().mediaCatalog[mediaId] || MOCK_MEDIA.find((m) => m.id === mediaId);
        set((state) => ({
          trackedMovies: {
            ...state.trackedMovies,
            [mediaId]: {
              mediaId,
              releaseDate: releaseDate || media?.releaseDate || "",
              releaseType: releaseType || media?.releaseType || "theatrical",
              country: country || media?.country || "United States",
              reminderEnabled: true,
              isWatched: false,
              trackedAt: new Date().toISOString(),
            },
          },
        }));
        if (get().currentUser) {
          fetch("/api/user/tracker", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "track_movie",
              mediaId,
              releaseDate: releaseDate || media?.releaseDate || null,
              releaseType: releaseType || media?.releaseType || "theatrical",
              reminderEnabled: true,
              isWatched: false,
            }),
          }).catch(() => {});
        }
        get().showToast("Added to NOIRTRACKER", media?.title, "gold");
      },

      untrackMovie: (mediaId) => {
        set((state) => {
          const next = { ...state.trackedMovies };
          delete next[mediaId];
          return { trackedMovies: next };
        });
        if (get().currentUser) {
          fetch("/api/user/tracker", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "untrack_movie", mediaId }),
          }).catch(() => {});
        }
        get().showToast("Removed from NOIRTRACKER", undefined, "default");
      },

      toggleMovieReminder: (mediaId) => {
        const record = get().trackedMovies[mediaId];
        if (!record) return;
        const nextRem = !record.reminderEnabled;

        set((state) => ({
          trackedMovies: {
            ...state.trackedMovies,
            [mediaId]: { ...record, reminderEnabled: nextRem },
          },
        }));

        if (get().currentUser) {
          fetch("/api/user/tracker", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "update_movie", mediaId, reminderEnabled: nextRem }),
          }).catch(() => {});
        }

        get().showToast(
          nextRem ? "Release reminder active" : "Reminder disabled",
          undefined,
          "gold"
        );
      },

      setMovieWatched: (mediaId, isWatched) => {
        const record = get().trackedMovies[mediaId];
        if (!record) return;

        set((state) => ({
          trackedMovies: {
            ...state.trackedMovies,
            [mediaId]: { ...record, isWatched },
          },
        }));

        if (get().currentUser) {
          fetch("/api/user/tracker", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "update_movie", mediaId, isWatched }),
          }).catch(() => {});
        }

        get().showToast(isWatched ? "Marked as watched" : "Marked as unwatched", undefined, "gold");
      },

      trackedShows: {},

      trackShow: (mediaId, status = "watching") => {
        const media = get().mediaCatalog[mediaId] || MOCK_MEDIA.find((m) => m.id === mediaId);
        set((state) => ({
          trackedShows: {
            ...state.trackedShows,
            [mediaId]: {
              mediaId,
              status,
              watchedEpisodeIds: state.trackedShows[mediaId]?.watchedEpisodeIds || [],
              trackedAt: state.trackedShows[mediaId]?.trackedAt || new Date().toISOString(),
              lastWatchedAt: new Date().toISOString(),
            },
          },
        }));

        if (get().currentUser) {
          fetch("/api/user/tracker", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "track_show", mediaId, status }),
          }).catch(() => {});
        }

        get().showToast("Tracking TV Series", media?.title, "gold");
      },

      untrackShow: (mediaId) => {
        set((state) => {
          const next = { ...state.trackedShows };
          delete next[mediaId];
          return { trackedShows: next };
        });

        if (get().currentUser) {
          fetch("/api/user/tracker", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "untrack_show", mediaId }),
          }).catch(() => {});
        }

        get().showToast("Removed from TV tracker", undefined, "default");
      },

      setShowStatus: (mediaId, status) => {
        set((state) => {
          const record = state.trackedShows[mediaId];
          if (!record) return state;
          return {
            trackedShows: {
              ...state.trackedShows,
              [mediaId]: { ...record, status },
            },
          };
        });

        if (get().currentUser) {
          fetch("/api/user/tracker", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "update_show_status", mediaId, status }),
          }).catch(() => {});
        }

        get().showToast(`Status updated to ${status}`, undefined, "gold");
      },

      toggleEpisodeWatched: (mediaId, episodeId) => {
        const record = get().trackedShows[mediaId] || {
          mediaId,
          status: "watching",
          watchedEpisodeIds: [],
          trackedAt: new Date().toISOString(),
        };

        const isAlreadyWatched = record.watchedEpisodeIds.includes(episodeId);
        const nextWatchedIds = isAlreadyWatched
          ? record.watchedEpisodeIds.filter((id) => id !== episodeId)
          : [...record.watchedEpisodeIds, episodeId];

        set((state) => ({
          trackedShows: {
            ...state.trackedShows,
            [mediaId]: {
              ...record,
              watchedEpisodeIds: nextWatchedIds,
              lastWatchedAt: new Date().toISOString(),
            },
          },
        }));

        if (get().currentUser) {
          // Parse season and episode number if format like "s1-e2" or "ep-1-2"
          const parts = episodeId.split(/[-eEsS]/).filter(Boolean);
          const sNum = parseInt(parts[0] || "1", 10);
          const epNum = parseInt(parts[1] || parts[0] || "1", 10);
          fetch("/api/user/tracker", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "toggle_episode",
              mediaId,
              seasonNumber: isNaN(sNum) ? 1 : sNum,
              episodeNumber: isNaN(epNum) ? 1 : epNum,
              watched: !isAlreadyWatched,
            }),
          }).catch(() => {});
        }
      },

      markSeasonWatched: (mediaId, episodeIds, watched) => {
        set((state) => {
          const record = state.trackedShows[mediaId] || {
            mediaId,
            status: "watching",
            watchedEpisodeIds: [],
            trackedAt: new Date().toISOString(),
          };

          let nextWatchedIds: string[];
          if (watched) {
            const setIds = new Set([...record.watchedEpisodeIds, ...episodeIds]);
            nextWatchedIds = Array.from(setIds);
          } else {
            nextWatchedIds = record.watchedEpisodeIds.filter((id) => !episodeIds.includes(id));
          }

          return {
            trackedShows: {
              ...state.trackedShows,
              [mediaId]: {
                ...record,
                watchedEpisodeIds: nextWatchedIds,
                lastWatchedAt: new Date().toISOString(),
              },
            },
          };
        });
        get().showToast(watched ? "Season marked as watched" : "Season unwatched", undefined, "gold");
      },

      // Predict next unwatched episode strictly in sequential order
      getNextUnwatchedEpisode: (mediaId) => {
        const show = get().mediaCatalog[mediaId] || MOCK_MEDIA.find((m) => m.id === mediaId);
        if (!show || !show.seasons || show.seasons.length === 0) return null;

        const record = get().trackedShows[mediaId];
        const watchedSet = new Set(record?.watchedEpisodeIds || []);

        const sortedSeasons = [...show.seasons].sort((a, b) => a.seasonNumber - b.seasonNumber);
        for (const season of sortedSeasons) {
          const sortedEpisodes = [...season.episodes].sort((a, b) => a.episodeNumber - b.episodeNumber);
          for (const ep of sortedEpisodes) {
            if (!watchedSet.has(ep.id)) {
              return {
                showId: show.id,
                showTitle: show.title,
                seasonNumber: season.seasonNumber,
                episodeNumber: ep.episodeNumber,
                episodeTitle: ep.title,
                episodeId: ep.id,
                airDate: ep.airDate,
                synopsis: ep.synopsis,
                stillUrl: ep.stillUrl,
              };
            }
          }
        }
        return null;
      },

      getShowProgress: (mediaId) => {
        const show = get().mediaCatalog[mediaId] || MOCK_MEDIA.find((m) => m.id === mediaId);
        if (!show || !show.seasons || show.seasons.length === 0) {
          return { watchedCount: 0, totalCount: 0, percentage: 0, nextEpisode: null };
        }

        let totalCount = 0;
        show.seasons.forEach((s) => {
          totalCount += s.episodes.length;
        });

        const record = get().trackedShows[mediaId];
        const watchedSet = new Set(record?.watchedEpisodeIds || []);
        let watchedCount = 0;

        show.seasons.forEach((s) => {
          s.episodes.forEach((ep) => {
            if (watchedSet.has(ep.id)) watchedCount++;
          });
        });

        const percentage = totalCount > 0 ? Math.round((watchedCount / totalCount) * 100) : 0;
        const nextEpisode = get().getNextUnwatchedEpisode(mediaId);

        return {
          watchedCount,
          totalCount,
          percentage,
          nextEpisode,
        };
      },

      activeToast: null,
      showToast: (title, message, type = "gold") => {
        set({
          activeToast: {
            id: String(Date.now()),
            title,
            message,
            type,
          },
        });
      },
      dismissToast: () => set({ activeToast: null }),

      calculateLiveTasteProfile: () => {
        const { userRatings } = get();
        const ratedKeys = Object.keys(userRatings);
        const totalRated = ratedKeys.length;

        if (totalRated === 0) {
          return null;
        }

        const ratedItems: { item: MediaItem; rating: StarRatingValue }[] = [];
        ratedKeys.forEach((id) => {
          const item = MOCK_MEDIA.find((m) => m.id === id);
          if (item) {
            ratedItems.push({ item, rating: userRatings[id].rating });
          }
        });

        const genreMap: Record<string, { count: number; totalStars: number }> = {};
        const subgenreMap: Record<string, number> = {};
        const themeMap: Record<string, number> = {};
        const traitMap: Record<string, number> = {};
        let moviesCount = 0;
        let tvShowsCount = 0;

        const starDistribution: Record<StarRatingValue, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };

        ratedItems.forEach(({ item, rating }) => {
          starDistribution[rating] = (starDistribution[rating] || 0) + 1;

          if (item.type === "movie") moviesCount++;
          if (item.type === "tv") tvShowsCount++;

          item.genres.forEach((g) => {
            if (!genreMap[g]) genreMap[g] = { count: 0, totalStars: 0 };
            genreMap[g].count += 1;
            genreMap[g].totalStars += rating;
          });

          item.subgenres.forEach((sg) => {
            subgenreMap[sg] = (subgenreMap[sg] || 0) + 1;
          });

          item.themes.forEach((th) => {
            themeMap[th] = (themeMap[th] || 0) + 1;
          });

          item.storytellingPreferences.forEach((sp) => {
            traitMap[sp] = (traitMap[sp] || 0) + 1;
          });
        });

        const sortedGenres = Object.entries(genreMap)
          .map(([name, data]) => ({
            name,
            count: data.count,
            percentage: Math.round((data.count / totalRated) * 100),
            averageRating: Number((data.totalStars / data.count).toFixed(1)),
          }))
          .sort((a, b) => b.count - a.count);

        const sortedSubgenres = Object.entries(subgenreMap)
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5);

        const sortedThemes = Object.entries(themeMap)
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5);

        const sortedStorytelling = Object.entries(traitMap)
          .map(([name, count]) => ({
            name,
            percentage: Math.min(100, Math.round((count / totalRated) * 100)),
          }))
          .sort((a, b) => b.percentage - a.percentage)
          .slice(0, 5);

        const topGenre = sortedGenres[0]?.name || "Psychological Thriller";
        let archetypeTitle = "The Psychological Explorer";
        let subtitle = "Drawn to psychological depth and subterranean tension";
        let description =
          "You prioritize narrative intricacy, moral ambiguity, and intellectual intrigue over routine entertainment.";
        let badge = "ARCHETYPE // PSYCHOLOGICAL EXPLORER";

        if (topGenre.includes("Crime") || topGenre.includes("Mystery")) {
          archetypeTitle = "The Mystery Seeker";
          subtitle = "Fixated on methodical investigations and obscured truths";
          description =
            "You look for cryptic clues, atmospheric procedural depth, and the relentless pursuit of concealed motives.";
          badge = "ARCHETYPE // MYSTERY SEEKER";
        } else if (topGenre.includes("Sci-Fi") || topGenre.includes("Science")) {
          archetypeTitle = "The Speculative Visionary";
          subtitle = "Enamored by high-concept realities and philosophical paradoxes";
          description =
            "You embrace sprawling speculative worlds that challenge the nature of consciousness and society.";
          badge = "ARCHETYPE // SPECULATIVE VISIONARY";
        } else if (topGenre.includes("Drama")) {
          archetypeTitle = "The Emotional Storyteller";
          subtitle = "Invested in profound character studies and human complexity";
          description =
            "You reward vulnerability, authentic performances, and emotional resonance across complicated lives.";
          badge = "ARCHETYPE // EMOTIONAL STORYTELLER";
        }

        const confidence = Math.min(100, Math.round((totalRated / 15) * 100));

        const ratingDist = ([5, 4, 3, 2, 1] as StarRatingValue[]).map((star) => ({
          star,
          count: starDistribution[star] || 0,
          percentage: totalRated > 0 ? Math.round(((starDistribution[star] || 0) / totalRated) * 100) : 0,
        }));

        const moviePercentage = totalRated > 0 ? Math.round((moviesCount / totalRated) * 100) : 50;
        const tvPercentage = 100 - moviePercentage;

        return {
          archetype: {
            title: archetypeTitle,
            subtitle,
            description,
            badge,
          },
          confidenceScore: confidence,
          totalRated,
          minRequiredForHighConfidence: 15,
          topGenres: sortedGenres.slice(0, 5),
          favoriteSubgenres: sortedSubgenres,
          preferredThemes: sortedThemes,
          storytellingPreferences: sortedStorytelling,
          moodProfile: [
            { mood: "Atmospheric & Tense", intensity: 90 },
            { mood: "Cerebral & Intricate", intensity: 85 },
            { mood: "Cynical & Dark", intensity: 75 },
            { mood: "Visceral & Gripping", intensity: 70 },
          ],
          mediaDistribution: {
            moviesCount,
            tvShowsCount,
            moviePercentage,
            tvPercentage,
          },
          ratingDistribution: ratingDist,
          favoriteHighlights: ratedItems.filter((r) => r.rating >= 4).map((r) => r.item).slice(0, 4),
          viewingPatterns: [
            `You have rated ${totalRated} titles so far in your CINNOIR personal library.`,
            `Your highest-rated narrative preference is centered around ${topGenre}.`,
            moviesCount >= tvShowsCount
              ? `You currently lean slightly more toward feature films (${moviePercentage}%) over serialized television.`
              : `You favor episodic storytelling (${tvPercentage}%) for long-arc character development.`,
          ],
          summaryNote: `Based on your ${totalRated} registered ratings. Rate ${Math.max(0, 15 - totalRated)} more titles to unlock master-tier cinematic confidence.`,
          isDemoProfile: false,
        };
      },
    }),
    {
      name: "cinnoir-user-store-v3",
      version: 5,
      migrate: (persistedState, version) => {
        const state = persistedState as PersistedCinnoirState;
        if (version < 4 && state.userProfile) {
          const legacyFavorites = state.userProfile.favoriteMediaIds || [];
          state.userProfile = {
            ...state.userProfile,
            favoriteMovieIds: state.userProfile.favoriteMovieIds?.slice(0, 5) || [],
            favoriteTVIds: state.userProfile.favoriteTVIds?.slice(0, 5) || [],
            favoriteMediaIds: legacyFavorites,
          };
        }
        // Always ensure baseline catalog is preserved so recommendations never fail
        const baselineCatalog = Object.fromEntries(MOCK_MEDIA.map((m) => [m.id, m]));
        state.mediaCatalog = {
          ...baselineCatalog,
          ...(state.mediaCatalog || {}),
        };
        return state;
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          const baselineCatalog = Object.fromEntries(MOCK_MEDIA.map((m) => [m.id, m]));
          state.mediaCatalog = {
            ...baselineCatalog,
            ...(state.mediaCatalog || {}),
          };
        }
      },
      partialize: (state) => ({
        currentUser: state.currentUser,
        userProfile: state.userProfile,
        mediaCatalog: state.mediaCatalog,
        userSettings: state.userSettings,
        notifications: state.notifications,
        userRatings: state.userRatings,
        watchlist: state.watchlist,
        reviews: state.reviews,
        customLists: state.customLists,
        thisOrThatVotes: state.thisOrThatVotes,
        trackedMovies: state.trackedMovies,
        trackedShows: state.trackedShows,
      }) as PersistedCinnoirState,
    }
  )
);
