"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Settings,
  X,
  User,
  Palette,
  Bell,
  Film,
  Shield,
  Database,
  Sparkles,
  Check,
  Loader2,
  Trash2,
  Download,
  RotateCcw,
  AlertTriangle,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { CinnoirTheme } from "@/types";
import InstallCinnoirButton from "@/components/pwa/InstallCinnoirButton";

type SettingsTab =
  | "account"
  | "appearance"
  | "movies_tv"
  | "notifications"
  | "privacy"
  | "data"
  | "ai_taste";

export default function SettingsModal() {
  const router = useRouter();
  const {
    currentUser,
    userSettings,
    updateSettings,
    setTheme,
    userProfile,
    updateProfile,
    isSettingsOpen,
    closeSettings,
    clearThisOrThatHistory,
    logout,
    showToast,
  } = useCinnoirStore();

  const [activeTab, setActiveTab] = useState<SettingsTab>("appearance");

  const [displayName, setDisplayName] = useState(userProfile.displayName);
  const [profileVisibility, setProfileVisibility] = useState<"public" | "friends" | "private">(
    userProfile.isPrivate ? "private" : "public"
  );

  const [selectedTheme, setSelectedTheme] = useState<CinnoirTheme>(
    userSettings.appearance.theme || "cinnoir-dark"
  );
  const [reduceMotion, setReduceMotion] = useState(userSettings.accessibility.reduceMotion);
  const [spoilerBlur, setSpoilerBlur] = useState(userSettings.accessibility.spoilerBlur);

  const [language, setLanguage] = useState(userSettings.playback.preferredLanguage || "en");
  const [country, setCountry] = useState(userSettings.playback.preferredCountry || "IN");
  const [contentType, setContentType] = useState(userSettings.playback.defaultContentType || "all");

  const [movieReminders, setMovieReminders] = useState(userSettings.notifications.movieReminders);
  const [episodeReminders, setEpisodeReminders] = useState(userSettings.notifications.episodeReminders);
  const [inAppAlerts, setInAppAlerts] = useState(userSettings.notifications.inAppAlerts);

  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isResettingTaste, setIsResettingTaste] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Account Deletion state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteTyped, setDeleteTyped] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSettingsOpen) return;
    setDisplayName(userProfile.displayName || currentUser?.displayName || "");
    setSelectedTheme(userSettings.appearance.theme || "cinnoir-dark");
    setReduceMotion(userSettings.accessibility.reduceMotion);
    setSpoilerBlur(userSettings.accessibility.spoilerBlur);
    setLanguage(userSettings.playback.preferredLanguage || "en");
    setCountry(userSettings.playback.preferredCountry || "IN");
    setContentType(userSettings.playback.defaultContentType || "all");
    setMovieReminders(userSettings.notifications.movieReminders);
    setEpisodeReminders(userSettings.notifications.episodeReminders);
    setInAppAlerts(userSettings.notifications.inAppAlerts);
    setFeedback(null);
    setShowDeleteConfirm(false);
    setDeletePassword("");
    setDeleteTyped("");
    setDeleteError(null);

    if (currentUser) {
      fetch("/api/user/settings")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.profileVisibility) {
            setProfileVisibility(data.profileVisibility);
          }
        })
        .catch(() => {});
    }
  }, [isSettingsOpen, userProfile, userSettings, currentUser]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isSettingsOpen) closeSettings();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSettingsOpen, closeSettings]);

  if (!isSettingsOpen) return null;

  const handleThemeChange = (newTheme: CinnoirTheme) => {
    setSelectedTheme(newTheme);
    setTheme(newTheme);
  };

  const handleReduceMotionChange = (val: boolean) => {
    setReduceMotion(val);
    updateSettings("accessibility", { reduceMotion: val });
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-reduce-motion", val ? "true" : "false");
    }
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    setFeedback(null);

    try {
      updateProfile({
        displayName: displayName.trim() || userProfile.displayName,
        isPrivate: profileVisibility !== "public",
      });
      updateSettings("appearance", { theme: selectedTheme });
      updateSettings("accessibility", { reduceMotion, spoilerBlur });
      updateSettings("playback", {
        preferredLanguage: language,
        preferredCountry: country,
        defaultContentType: contentType,
      });
      updateSettings("notifications", {
        movieReminders,
        episodeReminders,
        inAppAlerts,
      });

      if (currentUser) {
        const [settingsRes, profileRes] = await Promise.all([
          fetch("/api/user/settings", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              theme: selectedTheme,
              reduceMotion,
              spoilerBlur,
              preferredLanguage: language,
              preferredCountry: country,
              movieReminders,
              episodeReminders,
              inAppAlerts,
              profileVisibility,
            }),
          }),
          fetch("/api/profiles/me", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              displayName: displayName.trim(),
              isPrivate: profileVisibility !== "public",
            }),
          }),
        ]);

        if (!settingsRes.ok || !profileRes.ok) {
          throw new Error("Could not persist all settings to your cloud account.");
        }
      }

      setFeedback({ type: "success", text: "Settings saved and applied immediately." });
      showToast("Settings Updated", "Preferences saved.", "gold");
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save settings.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportData = async () => {
    if (!currentUser) return;
    setIsExporting(true);
    try {
      const res = await fetch("/api/user/library");
      if (!res.ok) throw new Error("Export failed");
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `cinnoir-vault-${currentUser.username || "export"}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Export Ready", "Downloaded your CINNOIR library JSON.", "gold");
    } catch {
      showToast("Export Failed", "Unable to export library data.", "crimson");
    } finally {
      setIsExporting(false);
    }
  };

  const handleResetTaste = async () => {
    setIsResettingTaste(true);
    try {
      clearThisOrThatHistory();
      if (currentUser) {
        const res = await fetch("/api/user/this-or-that", { method: "DELETE" });
        if (!res.ok) throw new Error("Failed to reset server taste comparisons");
      }
      setFeedback({ type: "success", text: "This-or-That taste comparisons cleared (library preserved)." });
    } catch {
      setFeedback({ type: "error", text: "Failed to reset server taste history." });
    } finally {
      setIsResettingTaste(false);
    }
  };

  const handlePermanentDeleteAccount = async () => {
    if (deleteTyped !== "DELETE" || !deletePassword) {
      setDeleteError("Enter your password and type DELETE exactly.");
      return;
    }
    setIsDeletingAccount(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmText: deleteTyped,
          password: deletePassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDeleteError(data.error || "Account deletion failed.");
        return;
      }
      await logout();
      closeSettings();
      showToast("Account Deleted", "Your account and data were permanently removed.", "gold");
      router.push("/");
    } catch {
      setDeleteError("Network error while deleting account.");
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const tabs: { id: SettingsTab; label: string; icon: typeof User }[] = [
    { id: "appearance", label: "Appearance", icon: Palette },
    { id: "account", label: "Account", icon: User },
    { id: "movies_tv", label: "Movies & TV", icon: Film },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "privacy", label: "Privacy", icon: Shield },
    { id: "data", label: "Data & Import", icon: Database },
    { id: "ai_taste", label: "AI & Taste", icon: Sparkles },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="absolute inset-0" onClick={closeSettings} aria-hidden="true" />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Preferences and Settings"
        className="relative z-10 w-full max-w-3xl max-h-[88vh] rounded-3xl bg-[#17171B] border border-white/15 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between bg-[#09090B]/60">
          <div className="flex items-center gap-2.5">
            <Settings className="w-4 h-4 text-[#C5A46D]" />
            <h2 className="font-cinzel text-base sm:text-lg font-bold text-[#EDEAE3]">
              CINNOIR Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={closeSettings}
            className="p-1.5 rounded-lg text-[#77777F] hover:text-[#EDEAE3] cursor-pointer"
            aria-label="Close Settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Sidebar Tabs */}
          <nav className="md:w-48 border-b md:border-b-0 md:border-r border-white/10 p-2.5 flex md:flex-col gap-1 overflow-x-auto no-scrollbar shrink-0 bg-[#09090B]/40">
            {tabs.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                      : "text-[#A1A1AA] hover:text-[#EDEAE3] hover:bg-white/5"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Panel */}
          <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-5 text-xs">
            {activeTab === "appearance" && (
              <div className="space-y-5">
                <div>
                  <h3 className="text-sm font-semibold text-[#EDEAE3] mb-1">
                    Colour Palette &amp; Theme
                  </h3>
                  <p className="text-[11px] text-[#8E8E98] mb-3">
                    Hover any palette for a live preview, or click to apply across CINNOIR.
                  </p>
                  <div
                    className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                    onMouseLeave={() => {
                      if (typeof document !== "undefined") {
                        document.documentElement.setAttribute("data-theme", selectedTheme);
                      }
                    }}
                  >
                    {[
                      { id: "midnight-teal", name: "Midnight Teal", desc: "Deep charcoal with restrained teal", bg: "#0B0C0E", accent: "#2DD4BF" },
                      { id: "cinema-burgundy", name: "Cinema Burgundy", desc: "Dark charcoal with muted burgundy", bg: "#0B090A", accent: "#C84B5B" },
                      { id: "arctic-blue", name: "Arctic Blue", desc: "Neutral black with subtle icy blue", bg: "#090A0D", accent: "#60A5FA" },
                      { id: "graphite-mono", name: "Graphite Monochrome", desc: "Black, grey and crisp white", bg: "#09090B", accent: "#E4E4E7" },
                      { id: "deep-violet", name: "Deep Violet", desc: "Charcoal with muted violet", bg: "#0B0A0F", accent: "#A78BFA" },
                      { id: "cinnoir-light", name: "Daylight Paper", desc: "Warm paper with slate ink", bg: "#F7F4EC", accent: "#334155" },
                    ].map((theme) => {
                      const active =
                        selectedTheme === theme.id ||
                        (selectedTheme === "cinnoir-dark" && theme.id === "midnight-teal") ||
                        ((selectedTheme === "cinema" || selectedTheme === "midnight") && theme.id === "cinema-burgundy") ||
                        (selectedTheme === "oled-black" && theme.id === "graphite-mono");
                      return (
                        <button
                          key={theme.id}
                          type="button"
                          onMouseEnter={() => {
                            if (typeof document !== "undefined") {
                              document.documentElement.setAttribute("data-theme", theme.id);
                            }
                          }}
                          onClick={() => handleThemeChange(theme.id as CinnoirTheme)}
                          className={`p-3 rounded-xl border text-left transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                            active
                              ? "border-[#C5A46D] bg-[#C5A46D]/10"
                              : "border-white/10 bg-[#09090B]/60 hover:border-white/25"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="w-7 h-7 rounded-md border border-white/20 shrink-0 flex items-center justify-center"
                              style={{ backgroundColor: theme.bg }}
                            >
                              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: theme.accent }} />
                            </span>
                            <div className="min-w-0">
                              <div className="font-semibold text-[#EDEAE3] truncate">{theme.name}</div>
                              <div className="text-[11px] text-[#77777F] truncate">{theme.desc}</div>
                            </div>
                          </div>
                          {active && <Check className="w-4 h-4 text-[#C5A46D] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex items-center justify-between p-3.5 rounded-2xl bg-[#09090B]/60 border border-white/10 cursor-pointer">
                  <div>
                    <div className="font-semibold text-[#EDEAE3]">Reduced Motion</div>
                    <div className="text-[11px] text-[#77777F]">Disables launch splash, 3D backdrop, and non-essential animations.</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={reduceMotion}
                    onChange={(e) => handleReduceMotionChange(e.target.checked)}
                    className="accent-[#C5A46D] w-4 h-4"
                  />
                </label>

                <label className="flex items-center justify-between p-3.5 rounded-2xl bg-[#09090B]/60 border border-white/10 cursor-pointer">
                  <div>
                    <div className="font-semibold text-[#EDEAE3]">Spoiler Protection</div>
                    <div className="text-[11px] text-[#77777F]">Blurs reviews flagged with plot spoilers until clicked.</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={spoilerBlur}
                    onChange={(e) => setSpoilerBlur(e.target.checked)}
                    className="accent-[#C5A46D] w-4 h-4"
                  />
                </label>

                <div className="pt-2">
                  <InstallCinnoirButton />
                </div>
              </div>
            )}

            {activeTab === "account" && (
              <div className="space-y-4">
                {!currentUser ? (
                  <p className="text-[#A1A1AA]">Sign in to manage account details and permanent deletion.</p>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label className="text-[#A1A1AA] font-medium block">Display Name</label>
                      <input
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-[#EDEAE3]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3 rounded-xl bg-[#09090B]/60 border border-white/10">
                        <div className="text-[10px] font-mono uppercase text-[#77777F]">Username</div>
                        <div className="font-mono text-[#EDEAE3] mt-0.5">@{currentUser.username}</div>
                      </div>
                      <div className="p-3 rounded-xl bg-[#09090B]/60 border border-white/10">
                        <div className="text-[10px] font-mono uppercase text-[#77777F]">Account Email</div>
                        <div className="text-[#EDEAE3] mt-0.5 truncate">{currentUser.email}</div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {activeTab === "movies_tv" && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[#A1A1AA] font-medium block">Default Region (Calendar &amp; OTT)</label>
                  <select
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-[#EDEAE3]"
                  >
                    <option value="IN">India (IN)</option>
                    <option value="US">United States (US)</option>
                    <option value="GB">United Kingdom (GB)</option>
                    <option value="KR">South Korea (KR)</option>
                    <option value="JP">Japan (JP)</option>
                    <option value="FR">France (FR)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[#A1A1AA] font-medium block">Preferred Cinema Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-[#EDEAE3]"
                  >
                    <option value="en">English</option>
                    <option value="hi">Hindi</option>
                    <option value="ko">Korean</option>
                    <option value="ja">Japanese</option>
                    <option value="fr">French</option>
                    <option value="es">Spanish</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[#A1A1AA] font-medium block">Default Discovery Format</label>
                  <select
                    value={contentType}
                    onChange={(e) => setContentType(e.target.value as "all" | "movie" | "tv")}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-[#EDEAE3]"
                  >
                    <option value="all">Movies &amp; TV Shows</option>
                    <option value="movie">Movies Only</option>
                    <option value="tv">TV Shows Only</option>
                  </select>
                </div>
              </div>
            )}

            {activeTab === "notifications" && (
              <div className="space-y-3">
                {[
                  { label: "In-App Social Alerts", desc: "Review likes, comments, replies, and friend requests.", val: inAppAlerts, set: setInAppAlerts },
                  { label: "Upcoming Movie Reminders", desc: "Reminders for tracked theatrical & OTT film releases.", val: movieReminders, set: setMovieReminders },
                  { label: "TV Episode Reminders", desc: "Alerts for tracked series new episodes and finales.", val: episodeReminders, set: setEpisodeReminders },
                ].map((item) => (
                  <label
                    key={item.label}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-[#09090B]/60 border border-white/10 cursor-pointer"
                  >
                    <div>
                      <div className="font-semibold text-[#EDEAE3]">{item.label}</div>
                      <div className="text-[11px] text-[#77777F]">{item.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={item.val}
                      onChange={(e) => item.set(e.target.checked)}
                      className="accent-[#C5A46D] w-4 h-4"
                    />
                  </label>
                ))}
              </div>
            )}

            {activeTab === "privacy" && (
              <div className="space-y-3">
                <div className="font-cinzel text-sm font-bold text-[#EDEAE3]">
                  Profile, Ratings &amp; Library Visibility
                </div>
                {[
                  { id: "public", title: "Public Profile", desc: "Anyone can view your ratings, reviews, and watched library." },
                  { id: "friends", title: "Friends Only", desc: "Only confirmed CINNOIR friends can view your ratings, reviews, and library." },
                  { id: "private", title: "Private Vault", desc: "Only you can view your ratings, reviews, and watched history." },
                ].map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex items-start gap-3 p-3.5 rounded-2xl border cursor-pointer ${
                      profileVisibility === opt.id
                        ? "border-[#C5A46D] bg-[#C5A46D]/10"
                        : "border-white/10 bg-[#09090B]/60"
                    }`}
                  >
                    <input
                      type="radio"
                      name="visibility"
                      checked={profileVisibility === opt.id}
                      onChange={() => setProfileVisibility(opt.id as typeof profileVisibility)}
                      className="accent-[#C5A46D] mt-0.5"
                    />
                    <div>
                      <div className="font-semibold text-[#EDEAE3]">{opt.title}</div>
                      <div className="text-[11px] text-[#77777F]">{opt.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            )}

            {activeTab === "data" && (
              <div className="space-y-5">
                <div className="p-4 rounded-2xl bg-[#09090B]/60 border border-white/10 space-y-3">
                  <div className="font-semibold text-[#EDEAE3]">Letterboxd Archive &amp; Vault Export</div>
                  <div className="flex flex-wrap gap-2.5">
                    <Link
                      href="/profile?tab=library"
                      onClick={closeSettings}
                      className="px-3.5 py-2 rounded-xl bg-[#C5A46D] text-[#09090B] font-semibold"
                    >
                      Manage Letterboxd Import
                    </Link>
                    {currentUser && (
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => void handleExportData()}
                        className="px-3.5 py-2 rounded-xl bg-[#222228] border border-white/10 text-[#EDEAE3] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-[#C5A46D]" />
                        <span>{isExporting ? "Exporting..." : "Export Library JSON"}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Permanent Account Deletion */}
                {currentUser && (
                  <div className="p-4 rounded-2xl bg-red-950/20 border border-red-500/30 space-y-3">
                    <div className="flex items-center gap-2 text-red-300 font-semibold">
                      <AlertTriangle className="w-4 h-4" />
                      <span>Danger Zone — Permanent Account Deletion</span>
                    </div>
                    <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                      Permanently deletes your Supabase Auth account, profile, ratings, reviews, watchlists, trackers, friends, AI conversations, and Road to Doomsday progress. This action is irreversible.
                    </p>

                    {!showDeleteConfirm ? (
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(true)}
                        className="px-3.5 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Account</span>
                      </button>
                    ) : (
                      <div className="space-y-3 pt-2 border-t border-red-500/20">
                        <input
                          type="password"
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          placeholder="Confirm your account password"
                          className="w-full px-3 py-2 rounded-xl bg-[#09090B] border border-red-500/30 text-[#EDEAE3]"
                        />
                        <input
                          type="text"
                          value={deleteTyped}
                          onChange={(e) => setDeleteTyped(e.target.value)}
                          placeholder="Type DELETE to confirm"
                          className="w-full px-3 py-2 rounded-xl bg-[#09090B] border border-red-500/30 text-[#EDEAE3] font-mono"
                        />
                        {deleteError && <p className="text-red-300 text-[11px]">{deleteError}</p>}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isDeletingAccount}
                            onClick={() => void handlePermanentDeleteAccount()}
                            className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {isDeletingAccount ? "Deleting permanently..." : "Permanently Delete My Account"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowDeleteConfirm(false)}
                            className="px-3 py-2 rounded-xl bg-[#222228] text-[#A1A1AA] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === "ai_taste" && (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#09090B]/60 border border-white/10 space-y-2.5">
                  <div className="font-semibold text-[#EDEAE3]">Taste Intelligence &amp; This-or-That Learning</div>
                  <p className="text-[11px] text-[#A1A1AA]">
                    Your pairwise This-or-That comparisons calibrate AI Chat and Find My Type without ever mutating your watched library or ratings.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      href="/this-or-that"
                      onClick={closeSettings}
                      className="px-3 py-1.5 rounded-xl bg-[#C5A46D] text-[#09090B] font-semibold"
                    >
                      Open This or That
                    </Link>
                    <Link
                      href="/ai-chat"
                      onClick={closeSettings}
                      className="px-3 py-1.5 rounded-xl bg-[#222228] text-[#EDEAE3] border border-white/10"
                    >
                      Open AI Chat
                    </Link>
                    <button
                      type="button"
                      disabled={isResettingTaste}
                      onClick={() => void handleResetTaste()}
                      className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{isResettingTaste ? "Clearing..." : "Reset This-or-That Learning"}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {feedback && (
              <div
                className={`p-3 rounded-xl border ${
                  feedback.type === "success"
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                    : "bg-red-500/10 border-red-500/30 text-red-300"
                }`}
              >
                {feedback.text}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-white/10 bg-[#09090B]/60 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={closeSettings}
            className="px-4 py-2 rounded-xl bg-[#222228] text-[#A1A1AA] hover:text-[#EDEAE3] text-xs cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleSaveAll()}
            className="px-5 py-2 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Save Settings</span>
          </button>
        </div>
      </div>
    </div>
  );
}
