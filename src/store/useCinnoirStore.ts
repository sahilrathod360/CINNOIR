import { create } from "zustand";
import { persist } from "zustand/middleware";
import { resolveCanonicalMediaIdentity } from "@/lib/mediaIdentity";
import { clearPrivateSwrCache } from "@/components/providers/CinnoirDataProvider";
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
  TasteInterviewAnswers,
  LetterboxdImportSummary,
  TasteAnchorItem,
  RecommendationFeedbackType,
  CinnoirTheme,
} from "@/types";

let authGeneration = 0;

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

  // Watchlist & Standalone Watched State (independent of NOIRTRACKER)
  watchlist: Record<string, StoredWatchlistItem>;
  watchedMediaIds: Record<string, boolean>;
  watchedSeasons: Record<string, number[]>;
  setWatchlistStatus: (mediaId: string, status: WatchlistStatus | null) => void;
  toggleSeasonWatchedStandalone: (
    mediaId: string,
    tvTmdbId: number | undefined,
    seasonNumber: number,
    watched: boolean
  ) => void;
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

  hydrateTracker: (payload: {
    trackedShows?: Array<{
      media_id: string;
      status: TrackedShowStatus;
      tracked_at?: string;
      last_watched_at?: string;
    }>;
    trackedEpisodes?: Array<{
      media_id: string;
      season_number: number;
      episode_number: number;
    }>;
    trackedMovies?: Array<{
      media_id: string;
      release_date?: string | null;
      release_type?: "theatrical" | "digital" | "festival";
      reminder_enabled?: boolean;
      is_watched?: boolean;
      tracked_at?: string;
    }>;
  }) => void;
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
  checkAuth: (force?: boolean) => Promise<void>;
  logout: () => Promise<void>;

  // Profile Management
  userProfile: UserProfile;
  updateProfile: (data: Partial<UserProfile>) => void;

  // Real Notification Center
  notifications: NotificationItem[];
  setNotifications: (items: NotificationItem[]) => void;
  upsertNotification: (item: NotificationItem) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  deleteNotification: (id: string) => void;
  addNotification: (notification: Omit<NotificationItem, "id" | "timestamp" | "read">) => void;
  clearAllNotifications: () => void;

  // Persistent User Settings
  userSettings: UserSettings;
  setTheme: (theme: CinnoirTheme) => void;
  updateSettings: <K extends keyof UserSettings>(section: K, values: Partial<UserSettings[K]>) => void;

  // Toasts
  activeToast: ToastMessage | null;
  showToast: (title: string, message?: string, type?: "gold" | "crimson" | "default") => void;
  dismissToast: () => void;

  // Taste Analysis & Interview
  interviewAnswers: TasteInterviewAnswers;
  saveInterviewAnswers: (answers: Partial<TasteInterviewAnswers>) => void;
  calculateLiveTasteProfile: () => TasteProfile | null;

  // Find My Type & Letterboxd Imports
  letterboxdImport: LetterboxdImportSummary | null;
  commitLetterboxdImport: (data: LetterboxdImportSummary) => void;
  clearLetterboxdImport: () => void;
  tasteAnchors: TasteAnchorItem[];
  setTasteAnchors: (anchors: TasteAnchorItem[]) => void;
  addTasteAnchor: (anchor: TasteAnchorItem) => void;
  removeTasteAnchor: (title: string, year?: number) => void;
  recommendationFeedback: Record<string, RecommendationFeedbackType>;
  recordRecommendationFeedback: (key: string, feedback: RecommendationFeedbackType) => void;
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
    | "interviewAnswers"
    | "letterboxdImport"
    | "tasteAnchors"
    | "recommendationFeedback"
  >
>;

export const INITIAL_USER_PROFILE: UserProfile = {
  username: "",
  displayName: "Guest Cinephile",
  bio: "Exploring cinematic archives and personal taste profiles on CINNOIR.",
  avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&auto=format&fit=crop&q=80",
  location: "",
  favoriteGenres: [],
  favoriteMediaIds: [],
  favoriteMovieIds: [],
  favoriteTVIds: [],
  isPrivate: false,
  joinedDate: "2026",
};

export const INITIAL_USER_RATINGS: Record<string, StoredRating> = {};

export const INITIAL_WATCHLIST: Record<string, StoredWatchlistItem> = {};

export const useCinnoirStore = create<CinnoirStoreState>()(
  persist(
    (set, get) => ({
      // Real Profile State
      userProfile: { ...INITIAL_USER_PROFILE },

      mediaCatalog: {},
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
          id: "notif-welcome",
          title: "Personal Cinema Vault Active",
          message: "Welcome to CINNOIR. Explore Discover, track your favourite titles, and calibrate your Taste Analysis.",
          timestamp: new Date().toISOString(),
          read: false,
          type: "system",
          link: "/discover",
        },
      ],

      setNotifications: (items) => set({ notifications: items }),

      upsertNotification: (item) => {
        set((state) => {
          const exists = state.notifications.some((n) => n.id === item.id);
          if (exists) {
            return {
              notifications: state.notifications.map((n) => (n.id === item.id ? item : n)),
            };
          }
          return { notifications: [item, ...state.notifications] };
        });
      },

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
          username: "",
          displayName: "Guest Cinephile",
          isPrivate: false,
        },
        appearance: {
          theme: "cinnoir-dark",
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

      setTheme: (theme: CinnoirTheme) => {
        const activeTheme: CinnoirTheme =
          ["arctic-blue", "graphite-mono", "oled-black", "gunmetal"].includes(theme)
            ? "gunmetal"
            : ["cinema-burgundy", "cinema", "midnight", "darkroom"].includes(theme)
            ? "darkroom"
            : "obsidian";
        if (typeof document !== "undefined") {
          document.documentElement.setAttribute("data-theme", activeTheme);
          document.documentElement.classList.add("dark");
          document.documentElement.classList.remove("light");
        }
        if (typeof window !== "undefined") {
          localStorage.setItem("cinnoir_theme", activeTheme);
        }
        set((state) => ({
          userSettings: {
            ...state.userSettings,
            appearance: {
              ...state.userSettings.appearance,
              theme: activeTheme,
            },
          },
        }));
        if (get().currentUser) {
          fetch("/api/user/settings", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ theme }),
          }).catch(() => {});
        }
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

        // Apply appearance changes to DOM immediately
        if (section === "appearance") {
          const appVals = values as Partial<UserSettings["appearance"]>;
          if (appVals.theme) {
            get().setTheme(appVals.theme);
          }
        }

        // Apply accessibility changes to DOM immediately
        if (section === "accessibility") {
          const accVals = values as Partial<UserSettings["accessibility"]>;
          if (typeof accVals.reduceMotion === "boolean" && typeof document !== "undefined") {
            document.documentElement.setAttribute("data-reduce-motion", String(accVals.reduceMotion));
          }
        }

        // Sync to Supabase if authenticated
        if (get().currentUser) {
          const currentSettings = get().userSettings;
          fetch("/api/user/settings", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              accentColor: currentSettings.appearance.accentColor,
              animationIntensity: currentSettings.appearance.animationIntensity,
              theme: currentSettings.appearance.theme,
              movieReminders: currentSettings.notifications.movieReminders,
              episodeReminders: currentSettings.notifications.episodeReminders,
              inAppAlerts: currentSettings.notifications.inAppAlerts,
              preferredLanguage: currentSettings.playback.preferredLanguage,
              preferredCountry: currentSettings.playback.preferredCountry,
              reduceMotion: currentSettings.accessibility.reduceMotion,
              spoilerBlur: currentSettings.accessibility.spoilerBlur,
              largeText: currentSettings.accessibility.largeText,
            }),
          }).catch((err) => {
            console.error("Failed to sync settings to Supabase:", err);
          });
        }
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
      checkAuth: async (force = false) => {
        const now = Date.now();
        const win =
          typeof window !== "undefined"
            ? (window as unknown as {
                __cinnoirLastAuthSync?: number;
                __cinnoirAuthInFlight?: Promise<void> | null;
              })
            : null;
        if (!force && win?.__cinnoirAuthInFlight) {
          return win.__cinnoirAuthInFlight;
        }
        if (!force && win?.__cinnoirLastAuthSync && now - win.__cinnoirLastAuthSync < 30000 && get().currentUser) {
          set({ isAuthLoading: false });
          return;
        }
        const generation = ++authGeneration;
        const runAuth = (async () => {
        try {
          if (win) win.__cinnoirLastAuthSync = now;
          const res = await fetch("/api/auth/user");
          const data = res.ok ? await res.json() : null;
          if (generation !== authGeneration) return;

          if (data?.user) {
            const userChanged = get().currentUser?.id !== data.user.id;
            if (userChanged) void clearPrivateSwrCache();
            const username =
              data.profile?.username ||
              data.user.user_metadata?.username ||
              data.user.email?.split("@")[0] ||
              "cinephile";
            const displayName =
              data.profile?.display_name ||
              data.profile?.displayName ||
              data.user.user_metadata?.display_name ||
              username ||
              "Cinephile";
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
                ...(userChanged
                  ? {
                      userProfile: { ...INITIAL_USER_PROFILE },
                      notifications: [],
                      userRatings: {},
                      watchlist: {},
                      reviews: [],
                      customLists: [],
                      thisOrThatVotes: [],
                      trackedMovies: {},
                      trackedShows: {},
                      watchedMediaIds: {},
                      watchedSeasons: {},
                      interviewAnswers: {},
                      letterboxdImport: null,
                      tasteAnchors: [],
                      recommendationFeedback: {},
                    }
                  : {}),
                isAuthLoading: false,
              });

              // Hydrate user cloud data from Supabase backend in parallel (lightweight; full library loads on /profile only)
              Promise.all([
                fetch("/api/user/ratings").then((r) => (r.ok ? r.json() : null)),
                fetch("/api/user/watchlist").then((r) => (r.ok ? r.json() : null)),
                fetch("/api/user/tracker").then((r) => (r.ok ? r.json() : null)),
                fetch("/api/user/settings").then((r) => (r.ok ? r.json() : null)),
              ])
                .then(([ratingsData, watchlistData, trackerData, settingsData]) => {
                  if (generation !== authGeneration || get().currentUser?.id !== data.user.id) return;
                  const libraryData = null as {
                    items?: Array<{
                      mediaId: string;
                      tmdbId?: number;
                      rating?: number;
                      watchedDate?: string;
                      isWatched?: boolean;
                      inWatchlist?: boolean;
                    }>;
                  } | null;
                  const updates: Record<string, unknown> = {};

                  // Hydrate user settings from Supabase
                  if (settingsData?.settings) {
                    const s = settingsData.settings;
                    const curSettings = get().userSettings;
                    const fetchedTheme = (settingsData.theme as CinnoirTheme) || curSettings.appearance.theme || "cinnoir-dark";
                    updates.userSettings = {
                      ...curSettings,
                      appearance: {
                        ...curSettings.appearance,
                        accentColor: s.accent_color || curSettings.appearance.accentColor,
                        animationIntensity: s.animation_intensity || curSettings.appearance.animationIntensity,
                        theme: fetchedTheme,
                      },
                      notifications: {
                        movieReminders: s.movie_reminders_enabled ?? curSettings.notifications.movieReminders,
                        episodeReminders: s.episode_reminders_enabled ?? curSettings.notifications.episodeReminders,
                        inAppAlerts: s.in_app_alerts_enabled ?? curSettings.notifications.inAppAlerts,
                      },
                      playback: {
                        preferredLanguage: s.preferred_language || curSettings.playback.preferredLanguage,
                        preferredCountry: s.preferred_country || curSettings.playback.preferredCountry,
                        defaultContentType: curSettings.playback.defaultContentType,
                      },
                      accessibility: {
                        reduceMotion: s.reduce_motion ?? curSettings.accessibility.reduceMotion,
                        spoilerBlur: s.spoiler_blur ?? curSettings.accessibility.spoilerBlur,
                        largeText: s.large_text ?? curSettings.accessibility.largeText,
                      },
                    };
                    get().setTheme(fetchedTheme);
                  }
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
                  if (watchlistData?.items && Array.isArray(watchlistData.items)) {
                    const watchMap: Record<string, StoredWatchlistItem> = {};
                    watchlistData.items.forEach((item: { media_id: string; status: string; priority: number; note: string | null; added_at: string }) => {
                      const rawStatus = item.status;
                      if (rawStatus !== "want_to_watch" && rawStatus !== "plan_to_watch") {
                        return;
                      }
                      watchMap[item.media_id] = {
                        mediaId: item.media_id,
                        status: "want_to_watch",
                        priority: (item.priority || 2) as 1 | 2 | 3,
                        note: item.note || undefined,
                        addedAt: item.added_at,
                      };
                    });
                    updates.watchlist = watchMap;
                  }
                  if (libraryData?.items && Array.isArray(libraryData.items) && libraryData.items.length > 0) {
                    const existingRatings = (updates.userRatings as Record<string, { mediaId: string; rating: StarRatingValue; ratedAt: string }>) || { ...get().userRatings };
                    const existingWatch = (updates.watchlist as Record<string, StoredWatchlistItem>) || { ...get().watchlist };

                    libraryData.items.forEach((it: {
                      mediaId: string;
                      tmdbId?: number;
                      rating?: number;
                      watchedDate?: string;
                      isWatched?: boolean;
                      inWatchlist?: boolean;
                    }) => {
                      const hasWatchedSignal =
                        Boolean(it.isWatched) ||
                        (typeof it.rating === "number" && it.rating > 0) ||
                        Boolean(it.watchedDate);

                      if (it.rating && it.rating > 0) {
                        const star = Math.min(5, Math.max(1, Math.round(it.rating))) as StarRatingValue;
                        existingRatings[it.mediaId] = {
                          mediaId: it.mediaId,
                          rating: star,
                          ratedAt: it.watchedDate || new Date().toISOString(),
                        };
                        if (it.tmdbId) {
                          existingRatings[String(it.tmdbId)] = {
                            mediaId: String(it.tmdbId),
                            rating: star,
                            ratedAt: it.watchedDate || new Date().toISOString(),
                          };
                        }
                      }
                      if (hasWatchedSignal) {
                        delete existingWatch[it.mediaId];
                        if (it.tmdbId) {
                          delete existingWatch[String(it.tmdbId)];
                        }
                      } else if (it.inWatchlist && !existingWatch[it.mediaId]) {
                        existingWatch[it.mediaId] = {
                          mediaId: it.mediaId,
                          status: "want_to_watch",
                          priority: 2,
                          addedAt: new Date().toISOString(),
                        };
                      }
                    });

                    // Ensure no rated title remains in watchlist
                    Object.keys(existingRatings).forEach((ratedKey) => {
                      delete existingWatch[ratedKey];
                    });

                    updates.userRatings = existingRatings;
                    updates.watchlist = existingWatch;
                  }
                  if (trackerData?.trackedShows && Array.isArray(trackerData.trackedShows) && trackerData.trackedShows.length > 0) {
                    const showMap: Record<string, TrackedShowRecord> = {};
                    const epList = trackerData.trackedEpisodes || trackerData.episodes || [];
                    trackerData.trackedShows.forEach((s: { media_id: string; status: string; tracked_at: string }) => {
                      const episodes = epList.filter((ep: { media_id: string }) => ep.media_id === s.media_id);
                      showMap[s.media_id] = {
                        mediaId: s.media_id,
                        status: s.status as TrackedShowStatus,
                        watchedEpisodeIds: Array.from(
                          new Set(
                            episodes.map(
                              (e: { episode_id?: string; season_number?: number; episode_number?: number }) =>
                                `s${e.season_number ?? 1}-e${e.episode_number ?? 1}`
                            )
                          )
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
            if (get().currentUser) void clearPrivateSwrCache();
            set({
              currentUser: null,
              userProfile: { ...INITIAL_USER_PROFILE },
              notifications: [],
              userRatings: {},
              watchlist: {},
              reviews: [],
              customLists: [],
              thisOrThatVotes: [],
              trackedMovies: {},
              trackedShows: {},
              watchedMediaIds: {},
              watchedSeasons: {},
              interviewAnswers: {},
              letterboxdImport: null,
              tasteAnchors: [],
              recommendationFeedback: {},
              isAuthLoading: false,
            });
          } catch {
            if (generation === authGeneration) set({ isAuthLoading: false });
          } finally {
            if (win && generation === authGeneration) win.__cinnoirAuthInFlight = null;
          }
        })();
        if (win) win.__cinnoirAuthInFlight = runAuth;
        return runAuth;
        },
      logout: async () => {
        authGeneration += 1;
        try {
          await fetch("/api/auth/logout", { method: "POST" });
        } catch {
          // Continue local cleanup
        }
        authGeneration += 1;
        if (typeof window !== "undefined") {
          const win = window as Window & { __cinnoirAuthInFlight?: Promise<void> | null; __cinnoirLastAuthSync?: number };
          win.__cinnoirAuthInFlight = null;
          win.__cinnoirLastAuthSync = undefined;
          void clearPrivateSwrCache();
          try {
            Object.keys(window.localStorage).forEach((k) => {
              if (k.startsWith("cinnoir_profile_cover_")) {
                window.localStorage.removeItem(k);
              }
            });
          } catch {
            // Ignore storage cleanup errors
          }
        }
        set({
          currentUser: null,
          userProfile: {
            username: "guest",
            displayName: "Cinema Curator",
            bio: "",
            avatarUrl: "",
            joinedDate: new Date().getFullYear().toString(),
            favoriteGenres: [],
            favoriteMediaIds: [],
            favoriteMovieIds: [],
            favoriteTVIds: [],
            location: "",
            isPrivate: false,
          },
          notifications: [],
          userRatings: {},
          watchlist: {},
          reviews: [],
          customLists: [],
          thisOrThatVotes: [],
          trackedMovies: {},
          trackedShows: {},
          watchedMediaIds: {},
          watchedSeasons: {},
          interviewAnswers: {},
          letterboxdImport: null,
          tasteAnchors: [],
          recommendationFeedback: {},
          isAuthLoading: false,
        });
        get().showToast("Signed Out", "You have exited your cinema vault.", "default");
      },

      // Seeded with initial user ratings
      userRatings: { ...INITIAL_USER_RATINGS },

      setRating: (mediaId, rating) => {
        const previousRating = get().userRatings[mediaId];
        set((state) => {
          const nextWatchlist = { ...state.watchlist };
          delete nextWatchlist[mediaId];
          return {
            userRatings: {
              ...state.userRatings,
              [mediaId]: {
                mediaId,
                rating,
                ratedAt: new Date().toISOString(),
              },
            },
            watchlist: nextWatchlist,
          };
        });

        if (get().currentUser) {
          const media = get().mediaCatalog[mediaId];
          const identity = resolveCanonicalMediaIdentity(mediaId, media?.type, media?.tmdbId);
          fetch("/api/user/ratings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mediaId,
              rating,
              mediaType: identity.mediaType,
              ...(identity.tmdbId ? { tmdbId: identity.tmdbId } : {}),
              ...(media?.title ? { title: media.title } : {}),
              ...(media?.releaseYear ? { releaseYear: media.releaseYear } : {}),
              ...(media?.posterUrl ? { posterPath: media.posterUrl } : {}),
              ...(media?.backdropUrl ? { backdropPath: media.backdropUrl } : {}),
            }),
          })
            .then(async (response) => {
              if (!response.ok) {
                const data = await response.json().catch(() => null);
                throw new Error(data?.error || "Rating could not be saved.");
              }
            })
            .catch((error: unknown) => {
              set((state) => {
                const next = { ...state.userRatings };
                if (previousRating) next[mediaId] = previousRating;
                else delete next[mediaId];
                return { userRatings: next };
              });
              get().showToast(
                "Rating not saved",
                error instanceof Error ? error.message : "Please try again.",
                "crimson"
              );
            });
        }

        const media = get().mediaCatalog[mediaId];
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
        const media = get().mediaCatalog[mediaId];
        const previousItem = get().watchlist[mediaId];
        if (!status) {
          set((state) => {
            const next = { ...state.watchlist };
            delete next[mediaId];
            return { watchlist: next };
          });
          if (get().currentUser) {
            fetch(`/api/user/watchlist?mediaId=${encodeURIComponent(mediaId)}`, {
              method: "DELETE",
            })
              .then(async (response) => {
                if (!response.ok) {
                  const data = await response.json().catch(() => null);
                  throw new Error(data?.error || "Watchlist item could not be removed.");
                }
              })
              .catch((error: unknown) => {
                if (previousItem) {
                  set((state) => ({
                    watchlist: { ...state.watchlist, [mediaId]: previousItem },
                  }));
                }
                get().showToast(
                  "Watchlist update failed",
                  error instanceof Error ? error.message : "Please try again.",
                  "crimson"
                );
              });
          }
          get().showToast("Removed from Watchlist", media?.title, "default");
          return;
        }

        // If marked as watched/completed, mark in watchedMediaIds, remove from Watchlist, and preserve watched record
        // Does NOT add to NOIRTRACKER (trackedMovies / trackedShows).
        if (status === "watched" || (status as string) === "completed") {
          set((state) => {
            const next = { ...state.watchlist };
            delete next[mediaId];
            return {
              watchlist: next,
              watchedMediaIds: { ...state.watchedMediaIds, [mediaId]: true },
            };
          });
          if (get().currentUser) {
            const identity = resolveCanonicalMediaIdentity(mediaId, media?.type, media?.tmdbId);
            fetch("/api/user/watchlist", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                mediaId,
                status: "watched",
                mediaType: identity.mediaType,
                ...(identity.tmdbId ? { tmdbId: identity.tmdbId } : {}),
                ...(media?.title ? { title: media.title } : {}),
                ...(media?.releaseYear ? { releaseYear: media.releaseYear } : {}),
                ...(media?.posterUrl ? { posterPath: media.posterUrl } : {}),
                ...(media?.backdropUrl ? { backdropPath: media.backdropUrl } : {}),
              }),
            }).catch(() => {});
          }
          get().showToast("Marked as watched", media?.title, "gold");
          return;
        }

        // Strict exclusion: prevent adding already-watched titles to Watchlist
        const stateSnapshot = get();
        const alreadyMarkedWatched = Boolean(stateSnapshot.watchedMediaIds[mediaId]);
        const alreadyRated = Boolean(stateSnapshot.userRatings[mediaId]?.rating);
        const alreadyTrackedMovieWatched = Boolean(stateSnapshot.trackedMovies[mediaId]?.isWatched);
        const alreadyCompletedShow = stateSnapshot.trackedShows[mediaId]?.status === "completed";
        if (alreadyMarkedWatched || alreadyRated || alreadyTrackedMovieWatched || alreadyCompletedShow) {
          get().showToast(
            "Already Watched",
            `${media?.title || "This title"} is already in your watched history and cannot be added to your Watchlist.`,
            "crimson"
          );
          return;
        }

        set((state) => ({
          watchlist: {
            ...state.watchlist,
            [mediaId]: {
              mediaId,
              status: "want_to_watch",
              addedAt: state.watchlist[mediaId]?.addedAt || new Date().toISOString(),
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
            body: JSON.stringify({ mediaId, status: "want_to_watch" }),
          })
            .then(async (response) => {
              if (!response.ok) {
                const data = await response.json().catch(() => null);
                throw new Error(data?.error || "Watchlist update could not be saved.");
              }
            })
            .catch((error: unknown) => {
              set((state) => {
                const next = { ...state.watchlist };
                if (previousItem) next[mediaId] = previousItem;
                else delete next[mediaId];
                return { watchlist: next };
              });
              get().showToast(
                "Watchlist update failed",
                error instanceof Error ? error.message : "Please try again.",
                "crimson"
              );
            });
        }

        get().showToast("Added to Watchlist", media?.title, "gold");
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

      reviews: [],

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

      customLists: [],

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

      watchedMediaIds: {},
      watchedSeasons: {},
      toggleSeasonWatchedStandalone: (mediaId, tvTmdbId, seasonNumber, watched) => {
        set((state) => {
          const prevList = state.watchedSeasons[mediaId] || [];
          const nextList = watched
            ? Array.from(new Set([...prevList, seasonNumber]))
            : prevList.filter((s) => s !== seasonNumber);
          return {
            watchedSeasons: {
              ...state.watchedSeasons,
              [mediaId]: nextList,
            },
          };
        });
        if (get().currentUser && tvTmdbId && tvTmdbId > 0) {
          fetch("/api/user/season-ratings", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              show: tvTmdbId,
              season: seasonNumber,
              isWatched: watched,
            }),
          }).catch(() => {});
        }
        get().showToast(
          watched ? `Season ${seasonNumber} marked as watched` : `Season ${seasonNumber} unmarked`,
          undefined,
          "gold"
        );
      },

      trackedMovies: {},

      trackMovie: (mediaId, releaseDate, releaseType = "theatrical", country = "United States") => {
        const media = get().mediaCatalog[mediaId];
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
        const record = get().trackedMovies[mediaId] || {
          mediaId,
          releaseDate: "",
          releaseType: "theatrical",
          country: "US",
          reminderEnabled: false,
          isWatched: false,
          trackedAt: new Date().toISOString(),
        };

        set((state) => {
          const nextWatchlist = { ...state.watchlist };
          if (isWatched) {
            delete nextWatchlist[mediaId];
          }
          return {
            trackedMovies: {
              ...state.trackedMovies,
              [mediaId]: { ...record, isWatched },
            },
            watchlist: nextWatchlist,
          };
        });

        if (get().currentUser) {
          fetch("/api/user/tracker", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "update_movie", mediaId, isWatched }),
          }).catch(() => {});

          if (isWatched) {
            fetch(`/api/user/watchlist?mediaId=${encodeURIComponent(mediaId)}`, {
              method: "DELETE",
            }).catch(() => {});
          }
        }

        get().showToast(
          isWatched ? "Marked as watched & removed from Watchlist" : "Marked as unwatched",
          undefined,
          "gold"
        );
      },

      trackedShows: {},

      hydrateTracker: (payload) => {
        const episodeMap: Record<string, string[]> = {};
        for (const episode of payload.trackedEpisodes || []) {
          if (
            !episode.media_id ||
            !Number.isSafeInteger(episode.season_number) ||
            !Number.isSafeInteger(episode.episode_number)
          ) {
            continue;
          }
          if (!episodeMap[episode.media_id]) episodeMap[episode.media_id] = [];
          episodeMap[episode.media_id].push(
            `s${episode.season_number}-e${episode.episode_number}`
          );
        }

        const nextShows: Record<string, TrackedShowRecord> = {};
        for (const show of payload.trackedShows || []) {
          if (!show.media_id) continue;
          nextShows[show.media_id] = {
            mediaId: show.media_id,
            status: show.status || "watching",
            watchedEpisodeIds: Array.from(new Set(episodeMap[show.media_id] || [])),
            trackedAt: show.tracked_at || new Date(0).toISOString(),
            lastWatchedAt: show.last_watched_at,
          };
        }

        const nextMovies: Record<string, TrackedMovieRecord> = {};
        for (const movie of payload.trackedMovies || []) {
          if (!movie.media_id) continue;
          nextMovies[movie.media_id] = {
            mediaId: movie.media_id,
            releaseDate: movie.release_date || "",
            releaseType: movie.release_type || "theatrical",
            country: "",
            reminderEnabled: movie.reminder_enabled ?? true,
            isWatched: movie.is_watched ?? false,
            trackedAt: movie.tracked_at || new Date(0).toISOString(),
          };
        }

        set({ trackedShows: nextShows, trackedMovies: nextMovies });
      },

      trackShow: (mediaId, status = "watching") => {
        const media = get().mediaCatalog[mediaId];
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

      toggleEpisodeWatched: async (mediaId, episodeId) => {
        const prevRecord = get().trackedShows[mediaId];
        const record = prevRecord || {
          mediaId,
          status: "watching",
          watchedEpisodeIds: [],
          trackedAt: new Date().toISOString(),
        };

        // Extract season and episode cleanly from any format (e.g. "tmdb-ep-1399-s1-e5", "s1-e5", "ep-1-5")
        const match = episodeId.match(/s(\d+)[-_]?e(\d+)/i) || episodeId.match(/ep?[-_]?(\d+)[-_](\d+)/i);
        const sNum = match ? parseInt(match[1], 10) : 1;
        const epNum = match ? parseInt(match[2], 10) : 1;
        const canonicalTag = `s${sNum}-e${epNum}`;

        const isAlreadyWatched = record.watchedEpisodeIds.some((id) => {
          const m = id.match(/s(\d+)[-_]?e(\d+)/i) || id.match(/ep?[-_]?(\d+)[-_](\d+)/i);
          const curTag = m ? `s${m[1]}-e${m[2]}` : id;
          return curTag.toLowerCase() === canonicalTag.toLowerCase() || id === episodeId;
        });

        const nextWatchedIds = isAlreadyWatched
          ? record.watchedEpisodeIds.filter((id) => {
              const m = id.match(/s(\d+)[-_]?e(\d+)/i) || id.match(/ep?[-_]?(\d+)[-_](\d+)/i);
              const curTag = m ? `s${m[1]}-e${m[2]}` : id;
              return curTag.toLowerCase() !== canonicalTag.toLowerCase() && id !== episodeId;
            })
          : Array.from(
              new Set([
                ...record.watchedEpisodeIds.filter((id) => {
                  const m = id.match(/s(\d+)[-_]?e(\d+)/i) || id.match(/ep?[-_]?(\d+)[-_](\d+)/i);
                  const curTag = m ? `s${m[1]}-e${m[2]}` : id;
                  return curTag.toLowerCase() !== canonicalTag.toLowerCase();
                }),
                canonicalTag,
              ])
            );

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
          try {
            const res = await fetch("/api/user/tracker", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "toggle_episode",
                mediaId,
                seasonNumber: sNum,
                episodeNumber: epNum,
                watched: !isAlreadyWatched,
              }),
            });
            if (!res.ok) {
              throw new Error("Failed to sync episode status");
            }
          } catch {
            // Rollback optimistic update
            set((state) => ({
              trackedShows: {
                ...state.trackedShows,
                [mediaId]: prevRecord || record,
              },
            }));
            get().showToast("Could not update episode. Changes reverted.", undefined, "crimson");
          }
        }
      },

      markSeasonWatched: async (mediaId, episodeIds, watched) => {
        const prevRecord = get().trackedShows[mediaId];
        const record = prevRecord || {
          mediaId,
          status: "watching",
          watchedEpisodeIds: [],
          trackedAt: new Date().toISOString(),
        };

        let nextWatchedIds: string[];
        if (watched) {
          const incomingTags = episodeIds.map((id) => {
            const m = id.match(/s(\d+)[-_]?e(\d+)/i) || id.match(/ep?[-_]?(\d+)[-_](\d+)/i);
            return m ? `s${m[1]}-e${m[2]}` : id;
          });
          const existingTags = record.watchedEpisodeIds.map((id) => {
            const m = id.match(/s(\d+)[-_]?e(\d+)/i) || id.match(/ep?[-_]?(\d+)[-_](\d+)/i);
            return m ? `s${m[1]}-e${m[2]}` : id;
          });
          nextWatchedIds = Array.from(new Set([...existingTags, ...incomingTags]));
        } else {
          const tagsToRemove = new Set(
            episodeIds.map((id) => {
              const m = id.match(/s(\d+)[-_]?e(\d+)/i) || id.match(/ep?[-_]?(\d+)[-_](\d+)/i);
              return (m ? `s${m[1]}-e${m[2]}` : id).toLowerCase();
            })
          );
          nextWatchedIds = record.watchedEpisodeIds.filter((id) => {
            const m = id.match(/s(\d+)[-_]?e(\d+)/i) || id.match(/ep?[-_]?(\d+)[-_](\d+)/i);
            const curTag = (m ? `s${m[1]}-e${m[2]}` : id).toLowerCase();
            return !tagsToRemove.has(curTag);
          });
        }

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

        get().showToast(watched ? "Season marked as watched" : "Season unwatched", undefined, "gold");

        if (get().currentUser && episodeIds.length > 0) {
          const firstMatch = episodeIds[0]?.match(/s(\d+)[-_]?e(\d+)/i);
          const seasonNumber = firstMatch ? parseInt(firstMatch[1], 10) : 1;
          const episodes = episodeIds
            .map((id) => {
              const m = id.match(/s\d+[-_]?e(\d+)/i) || id.match(/e(\d+)$/i);
              return m ? parseInt(m[1], 10) : null;
            })
            .filter((n): n is number => n !== null);

          try {
            const res = await fetch("/api/user/tracker", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                action: "mark_season",
                mediaId,
                seasonNumber,
                episodes,
                watched,
              }),
            });
            if (!res.ok) {
              throw new Error("Failed to sync season status");
            }
          } catch {
            set((state) => ({
              trackedShows: {
                ...state.trackedShows,
                [mediaId]: prevRecord || record,
              },
            }));
            get().showToast("Could not sync season status. Changes reverted.", undefined, "crimson");
          }
        }
      },

      // Predict next unwatched episode strictly in sequential order
      getNextUnwatchedEpisode: (mediaId) => {
        const show = get().mediaCatalog[mediaId];
        if (!show || !show.seasons || show.seasons.length === 0) return null;

        const record = get().trackedShows[mediaId];
        const watchedSet = new Set(
          (record?.watchedEpisodeIds || []).map((id) => {
            const m = id.match(/s(\d+)[-_]?e(\d+)/i) || id.match(/ep?[-_]?(\d+)[-_](\d+)/i);
            return m ? `s${m[1]}-e${m[2]}`.toLowerCase() : id.toLowerCase();
          })
        );

        const sortedSeasons = [...show.seasons].sort((a, b) => a.seasonNumber - b.seasonNumber);
        for (const season of sortedSeasons) {
          const sortedEpisodes = [...season.episodes].sort((a, b) => a.episodeNumber - b.episodeNumber);
          for (const ep of sortedEpisodes) {
            const tag = `s${season.seasonNumber}-e${ep.episodeNumber}`.toLowerCase();
            if (!watchedSet.has(ep.id.toLowerCase()) && !watchedSet.has(tag)) {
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
        const show = get().mediaCatalog[mediaId];
        if (!show || !show.seasons || show.seasons.length === 0) {
          return { watchedCount: 0, totalCount: 0, percentage: 0, nextEpisode: null };
        }

        let totalCount = 0;
        show.seasons.forEach((s) => {
          totalCount += s.episodes.length;
        });

        const record = get().trackedShows[mediaId];
        const watchedSet = new Set(
          (record?.watchedEpisodeIds || []).map((id) => {
            const m = id.match(/s(\d+)[-_]?e(\d+)/i) || id.match(/ep?[-_]?(\d+)[-_](\d+)/i);
            return m ? `s${m[1]}-e${m[2]}`.toLowerCase() : id.toLowerCase();
          })
        );
        let watchedCount = 0;

        show.seasons.forEach((s) => {
          s.episodes.forEach((ep) => {
            const tag = `s${s.seasonNumber}-e${ep.episodeNumber}`.toLowerCase();
            if (watchedSet.has(ep.id.toLowerCase()) || watchedSet.has(tag)) watchedCount++;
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
        // Honor user setting: inAppAlerts
        const alertsEnabled = get().userSettings?.notifications?.inAppAlerts ?? true;
        if (!alertsEnabled) return;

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

      // Taste Intelligence Interview Answers
      interviewAnswers: {},
      saveInterviewAnswers: (answers) => {
        set((state) => ({
          interviewAnswers: {
            ...state.interviewAnswers,
            ...answers,
            lastUpdated: new Date().toISOString(),
          },
        }));
        get().showToast("Interview Recorded", "Your cinema taste profile has been re-calibrated.", "gold");
      },

      calculateLiveTasteProfile: () => {
        const { userRatings, mediaCatalog, interviewAnswers } = get();
        const ratedKeys = Object.keys(userRatings);
        const totalRated = ratedKeys.length;

        const ratedItems: { item: MediaItem; rating: StarRatingValue }[] = [];
        ratedKeys.forEach((id) => {
          const item = mediaCatalog[id];
          if (item) {
            ratedItems.push({ item, rating: userRatings[id].rating });
          }
        });

        const genreStats: Record<string, { count: number; totalStars: number; avgRating: number }> = {};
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
            if (!genreStats[g]) genreStats[g] = { count: 0, totalStars: 0, avgRating: 0 };
            genreStats[g].count += 1;
            genreStats[g].totalStars += rating;
          });

          item.subgenres?.forEach((sg) => {
            subgenreMap[sg] = (subgenreMap[sg] || 0) + 1;
          });

          item.themes?.forEach((th) => {
            themeMap[th] = (themeMap[th] || 0) + 1;
          });

          item.storytellingPreferences?.forEach((sp) => {
            traitMap[sp] = (traitMap[sp] || 0) + 1;
          });
        });

        Object.keys(genreStats).forEach((g) => {
          genreStats[g].avgRating = Number((genreStats[g].totalStars / genreStats[g].count).toFixed(1));
        });

        const sortedGenres = Object.entries(genreStats)
          .map(([name, stat]) => ({
            name,
            count: stat.count,
            percentage: totalRated > 0 ? Math.round((stat.count / totalRated) * 100) : 0,
            averageRating: stat.avgRating,
          }))
          .sort((a, b) => b.averageRating - a.averageRating || b.count - a.count);

        const primaryGenres = sortedGenres
          .filter((g) => g.averageRating >= 3.8 && g.count >= 1)
          .slice(0, 3)
          .map((g) => g.name);

        const secondaryGenres = sortedGenres
          .filter((g) => !primaryGenres.includes(g.name) && g.averageRating >= 3.0)
          .slice(0, 3)
          .map((g) => g.name);

        const leastPreferredGenres = sortedGenres
          .filter((g) => g.averageRating <= 2.5)
          .map((g) => g.name);

        const strongDislikes = [
          ...leastPreferredGenres,
          ...(interviewAnswers?.avoidedGenres || []),
        ];

        const sortedThemes = Object.entries(themeMap)
          .map(([name, count]) => ({ name, count }))
          .sort((a, b) => b.count - a.count)
          .slice(0, 5);

        const pacingPreference =
          interviewAnswers?.pacingPreference === "slow_burn"
            ? "Atmospheric Slow-Burn"
            : interviewAnswers?.pacingPreference === "fast_paced"
            ? "Kinetic High-Momentum"
            : "Dynamic Narrative Equilibrium";

        const storytellingStyle =
          interviewAnswers?.psychologicalVsEmotional === "psychological"
            ? "Cerebral Puzzle-Box & Moral Ambiguity"
            : interviewAnswers?.psychologicalVsEmotional === "emotional"
            ? "Human Catharsis & Emotional Resonance"
            : "Character Psychology with Plot Precision";

        const emotionalIntensity =
          interviewAnswers?.psychologicalVsEmotional === "emotional"
            ? "Profound & Vulnerable"
            : "Understated & Subterranean";

        const twistSuspensePreference =
          interviewAnswers?.unpredictableEndings === "essential"
            ? "Essential Labyrinthine Twists"
            : interviewAnswers?.unpredictableEndings === "preferred"
            ? "Measured Unpredictability"
            : "Organic Character Resolutions";

        const characterVsPlot =
          interviewAnswers?.characterImportance === "paramount"
            ? "Character-Driven Internal Arcs"
            : interviewAnswers?.characterImportance === "plot_first"
            ? "Mechanical Plot Engines"
            : "Balanced Character & Narrative Synergy";

        const movieVsTvPreference =
          moviesCount > tvShowsCount
            ? "Feature Film Dominance"
            : tvShowsCount > moviesCount
            ? "Serialized Long-Form Television"
            : interviewAnswers?.formatPreference === "movies_only"
            ? "Dedicated Feature Cinema"
            : interviewAnswers?.formatPreference === "tv_only"
            ? "Immersive TV Series"
            : "Curated Cinema & Television Synthesis";

        const confidenceLevel: "low" | "medium" | "high" =
          totalRated < 3 ? "low" : totalRated < 8 ? "medium" : "high";

        const confidenceScore = Math.min(
          100,
          Math.round((totalRated / 10) * 60 + (interviewAnswers?.lastUpdated ? 40 : 0))
        );

        // Evidence builder: explainable reasoning based on real user actions
        const evidence: { conclusion: string; evidenceText: string }[] = [];
        if (primaryGenres.length > 0) {
          evidence.push({
            conclusion: `Primary affinity for ${primaryGenres.join(", ")}`,
            evidenceText: `Supported by your ratings: ${primaryGenres.map((g) => `${g} (${genreStats[g]?.avgRating}★ avg)`).join("; ")}.`,
          });
        }
        if (interviewAnswers?.psychologicalVsEmotional) {
          evidence.push({
            conclusion: `Narrative style: ${storytellingStyle}`,
            evidenceText: `Explicitly confirmed in your Taste Intelligence Interview response.`,
          });
        }
        if (interviewAnswers?.pacingPreference) {
          evidence.push({
            conclusion: `Pacing rhythm: ${pacingPreference}`,
            evidenceText: `Explicitly selected in your Interactive Taste Interview.`,
          });
        }
        if (strongDislikes.length > 0) {
          evidence.push({
            conclusion: `Excluded / Least Preferred: ${strongDislikes.join(", ")}`,
            evidenceText: `Derived from below-average ratings (≤2.5★) and interview exclusions.`,
          });
        }

        const ratingDist = ([5, 4, 3, 2, 1] as StarRatingValue[]).map((star) => ({
          star,
          count: starDistribution[star] || 0,
          percentage: totalRated > 0 ? Math.round(((starDistribution[star] || 0) / totalRated) * 100) : 0,
        }));

        if (totalRated === 0) {
          if (interviewAnswers?.lastUpdated) {
            const interviewGenres: string[] = [];
            if (interviewAnswers.crimeVsSciFi === "realistic_crime") {
              interviewGenres.push("Crime", "Mystery");
            } else if (interviewAnswers.crimeVsSciFi === "mind_bending_scifi") {
              interviewGenres.push("Science Fiction", "Mystery");
            } else {
              interviewGenres.push("Psychological Thriller", "Mystery");
            }
            if (interviewAnswers.psychologicalVsEmotional === "emotional") {
              interviewGenres.push("Drama");
            } else {
              interviewGenres.push("Thriller");
            }

            return {
              archetype: {
                title: "Interview-Calibrated Profile (Pending User Ratings)",
                subtitle: "Calibrated from your 6-question taste interview",
                description:
                  "Your preliminary narrative preferences are mapped from your interview choices. Rate your first titles in Discover to unlock statistical archetype clustering and rating-based evidence.",
                badge: "STATUS // INTERVIEW CALIBRATED",
              },
              confidenceScore: 40,
              confidenceLevel: "low",
              totalRated: 0,
              minRequiredForHighConfidence: 8,
              primaryGenres: interviewGenres.slice(0, 3),
              secondaryGenres: ["Drama", "Philosophy"],
              leastPreferredGenres: interviewAnswers.avoidedGenres || [],
              favouriteThemes: ["Identity", "Morality"],
              pacingPreference,
              storytellingStyle,
              emotionalIntensity,
              twistSuspensePreference,
              characterVsPlot,
              movieVsTvPreference:
                interviewAnswers.formatPreference === "movies_only"
                  ? "Feature Film Dominance"
                  : interviewAnswers.formatPreference === "tv_only"
                  ? "Serialized Long-Form Television"
                  : "Curated Cinema & Television Synthesis",
              strongDislikes: interviewAnswers.avoidedGenres || [],
              evidence: [
                {
                  conclusion: "Preliminary Taste Profile Established",
                  evidenceText: "Derived entirely from your answers to the 6-question Cinematic DNA Interview.",
                },
              ],
              topGenres: interviewGenres.map((g) => ({ name: g, count: 0, percentage: 0, averageRating: 0 })),
              favoriteSubgenres: [],
              preferredThemes: [],
              storytellingPreferences: [],
              moodProfile: [],
              mediaDistribution: {
                moviePercentage: interviewAnswers.formatPreference === "tv_only" ? 20 : 60,
                tvPercentage: interviewAnswers.formatPreference === "tv_only" ? 80 : 40,
                moviesCount: 0,
                tvShowsCount: 0,
              },
              ratingDistribution: ratingDist,
              favoriteHighlights: [],
              viewingPatterns: ["Interview responses recorded. Add ratings in Discover to enrich profile."],
              summaryNote: "Interview-calibrated preliminary profile. Rate titles to unlock deeper insights.",
              isDemoProfile: false,
              interviewAnswers,
            };
          }

          return {
            archetype: {
              title: "Uncalibrated Taste Profile",
              subtitle: "Pending your cinema ratings & taste interview",
              description:
                "Your taste DNA is uncalibrated. Rate titles you love or despise in Discover, or take the 6-question interview to construct your personalized cinematic identity.",
              badge: "STATUS // ONBOARDING PENDING",
            },
            confidenceScore: 0,
            confidenceLevel: "low",
            totalRated: 0,
            minRequiredForHighConfidence: 8,
            primaryGenres: [],
            secondaryGenres: [],
            leastPreferredGenres: [],
            favouriteThemes: [],
            pacingPreference: "Pending Calibration",
            storytellingStyle: "Pending Calibration",
            emotionalIntensity: "Pending Calibration",
            twistSuspensePreference: "Pending Calibration",
            characterVsPlot: "Pending Calibration",
            movieVsTvPreference: "Pending Calibration",
            strongDislikes: [],
            evidence: [],
            topGenres: [],
            favoriteSubgenres: [],
            preferredThemes: [],
            storytellingPreferences: [],
            moodProfile: [],
            mediaDistribution: {
              moviePercentage: 50,
              tvPercentage: 50,
              moviesCount: 0,
              tvShowsCount: 0,
            },
            ratingDistribution: ratingDist,
            favoriteHighlights: [],
            viewingPatterns: ["Uncalibrated profile. Rate titles or complete interview to establish viewing patterns."],
            summaryNote: "Uncalibrated profile. Rate titles or complete interview.",
            isDemoProfile: false,
            interviewAnswers,
          };
        }

        const topGenre = primaryGenres[0] || sortedGenres[0]?.name || "Psychological Thriller";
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

        const moviePercentage = totalRated > 0 ? Math.round((moviesCount / totalRated) * 100) : 50;
        const tvPercentage = 100 - moviePercentage;

        return {
          archetype: {
            title: archetypeTitle,
            subtitle,
            description,
            badge,
          },
          confidenceScore,
          confidenceLevel,
          totalRated,
          minRequiredForHighConfidence: 8,
          primaryGenres: primaryGenres.length > 0 ? primaryGenres : ["Psychological Thriller", "Mystery"],
          secondaryGenres: secondaryGenres.length > 0 ? secondaryGenres : ["Sci-Fi", "Drama"],
          leastPreferredGenres,
          favouriteThemes: sortedThemes.map((t) => t.name),
          pacingPreference,
          storytellingStyle,
          emotionalIntensity,
          twistSuspensePreference,
          characterVsPlot,
          movieVsTvPreference,
          strongDislikes,
          evidence,
          topGenres: sortedGenres.slice(0, 5),
          favoriteSubgenres: Object.entries(subgenreMap).map(([name, count]) => ({ name, count })),
          preferredThemes: sortedThemes,
          storytellingPreferences: Object.entries(traitMap).map(([name, count]) => ({
            name,
            percentage: totalRated > 0 ? Math.round((count / totalRated) * 100) : 0,
          })),
          moodProfile: [
            { mood: "Atmospheric & Tense", intensity: 88 },
            { mood: "Cerebral & Intricate", intensity: 85 },
            { mood: "Visceral & Gripping", intensity: 75 },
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
            `Total rated items: ${totalRated} titles in personal archive.`,
            `Primary narrative genre: ${topGenre}.`,
            moviesCount >= tvShowsCount
              ? `Leaning toward feature films (${moviePercentage}%).`
              : `Favoring serialized episodic television (${tvPercentage}%).`,
          ],
          summaryNote:
            totalRated < 3
              ? `Preliminary analysis. Rate at least 3 titles or complete the Taste Interview to calibrate precise cinema DNA.`
              : `Calibrated across ${totalRated} verified ratings and interactive taste interview.`,
          isDemoProfile: false,
          interviewAnswers,
        };
      },

      // Find My Type & Letterboxd Imports
      letterboxdImport: null,
      commitLetterboxdImport: (data) => {
        set({ letterboxdImport: data });
        get().showToast(
          "Letterboxd Imported",
          `Successfully processed ${data.items.length} titles from your Letterboxd archive into your exclusion & taste engine.`,
          "gold"
        );
      },
      clearLetterboxdImport: () => {
        set({ letterboxdImport: null });
        get().showToast("Import Cleared", "Letterboxd archive cleared from recommendation exclusions.", "default");
      },

      tasteAnchors: [],
      setTasteAnchors: (anchors) => {
        set({ tasteAnchors: anchors });
      },
      addTasteAnchor: (anchor) => {
        set((state) => {
          const exists = state.tasteAnchors.some(
            (a) =>
              (a.tmdbId && anchor.tmdbId && a.tmdbId === anchor.tmdbId) ||
              (a.title.toLowerCase() === anchor.title.toLowerCase() && a.year === anchor.year)
          );
          if (exists) return state;
          return { tasteAnchors: [anchor, ...state.tasteAnchors] };
        });
        get().showToast("Taste Anchor Added", `"${anchor.title}" calibrated into your taste profile.`, "gold");
      },
      removeTasteAnchor: (title, year) => {
        set((state) => ({
          tasteAnchors: state.tasteAnchors.filter(
            (a) => !(a.title.toLowerCase() === title.toLowerCase() && (year ? a.year === year : true))
          ),
        }));
      },

      recommendationFeedback: {},
      recordRecommendationFeedback: (key, feedback) => {
        set((state) => ({
          recommendationFeedback: {
            ...state.recommendationFeedback,
            [key]: feedback,
          },
        }));
        const labelMap: Record<RecommendationFeedbackType, string> = {
          loved: "Loved it — calibrated to find similar masterpieces",
          interested: "Saved interest to personal radar",
          watched: "Marked as already watched (excluded from future discovery)",
          not_for_me: "Excluded — won't show similar narrative patterns",
        };
        get().showToast("Feedback Logged", labelMap[feedback], "gold");
      },
    }),
    {
      name: "cinnoir-user-store-v4",
      version: 8,
      migrate: (persistedState, version) => {
        const state = persistedState as PersistedCinnoirState;
        const isLegacyMockKey = (key: string) => /^(m|tv)-\d+$/.test(key);

        if (state.trackedShows) {
          for (const k of Object.keys(state.trackedShows)) {
            if (isLegacyMockKey(k)) delete state.trackedShows[k];
          }
        }
        if (state.trackedMovies) {
          for (const k of Object.keys(state.trackedMovies)) {
            if (isLegacyMockKey(k)) delete state.trackedMovies[k];
          }
        }
        if (state.userRatings) {
          for (const k of Object.keys(state.userRatings)) {
            if (isLegacyMockKey(k)) delete state.userRatings[k];
          }
        }
        if (state.watchlist) {
          for (const k of Object.keys(state.watchlist)) {
            if (isLegacyMockKey(k)) delete state.watchlist[k];
          }
        }

        if (version < 4 && state.userProfile) {
          const legacyFavorites = state.userProfile.favoriteMediaIds || [];
          state.userProfile = {
            ...state.userProfile,
            favoriteMovieIds: state.userProfile.favoriteMovieIds?.slice(0, 5) || [],
            favoriteTVIds: state.userProfile.favoriteTVIds?.slice(0, 5) || [],
            favoriteMediaIds: legacyFavorites,
          };
        }
        return state;
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          const isLegacyMockKey = (key: string) => /^(m|tv)-\d+$/.test(key);
          if (state.trackedShows) {
            for (const k of Object.keys(state.trackedShows)) {
              if (isLegacyMockKey(k)) delete state.trackedShows[k];
            }
          }
          if (state.trackedMovies) {
            for (const k of Object.keys(state.trackedMovies)) {
              if (isLegacyMockKey(k)) delete state.trackedMovies[k];
            }
          }
          if (state.userRatings) {
            for (const k of Object.keys(state.userRatings)) {
              if (isLegacyMockKey(k)) delete state.userRatings[k];
            }
          }
          if (state.watchlist) {
            for (const k of Object.keys(state.watchlist)) {
              const item = state.watchlist[k];
              const isWatched =
                Boolean(state.userRatings?.[k]?.rating) ||
                Boolean(state.trackedMovies?.[k]?.isWatched) ||
                state.trackedShows?.[k]?.status === "completed";
              if (
                isLegacyMockKey(k) ||
                !item ||
                item.status !== "want_to_watch" ||
                isWatched
              ) {
                delete state.watchlist[k];
              }
            }
          }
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
        interviewAnswers: state.interviewAnswers,
        letterboxdImport: state.letterboxdImport,
        tasteAnchors: state.tasteAnchors,
        recommendationFeedback: state.recommendationFeedback,
      }) as PersistedCinnoirState,
    }
  )
);
