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
  Shield,
  Database,
  Info,
  Check,
  Loader2,
  Trash2,
  Download,
  RotateCcw,
  AlertTriangle,
  LogOut,
  ExternalLink,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { CinnoirTheme } from "@/types";
import InstallCinnoirButton from "@/components/pwa/InstallCinnoirButton";

type SettingsSection =
  | "account"
  | "appearance"
  | "privacy"
  | "notifications"
  | "data"
  | "about";

const THEMES: Array<{ id: CinnoirTheme; name: string; desc: string; swatch: string }> = [
  { id: "obsidian", name: "Obsidian", desc: "Deep neutral black and muted blood-red", swatch: "#08090A" },
  { id: "gunmetal", name: "Gunmetal", desc: "Cool slate charcoal with steel contrast", swatch: "#14181D" },
  { id: "darkroom", name: "Darkroom", desc: "Intense crimson-tinted cinema dark", swatch: "#160A0D" },
];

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

  const [activeSection, setActiveSection] = useState<SettingsSection>("account");
  const [displayName, setDisplayName] = useState(userProfile.displayName);
  const [profileVisibility, setProfileVisibility] = useState<"public" | "friends" | "private">(
    userProfile.isPrivate ? "private" : "public"
  );
  const [selectedTheme, setSelectedTheme] = useState<CinnoirTheme>(
    userSettings.appearance.theme || "obsidian"
  );
  const [reduceMotion, setReduceMotion] = useState(userSettings.accessibility.reduceMotion);
  const [spoilerBlur, setSpoilerBlur] = useState(userSettings.accessibility.spoilerBlur);
  const [language, setLanguage] = useState(userSettings.playback.preferredLanguage || "en");
  const [country, setCountry] = useState(userSettings.playback.preferredCountry || "IN");
  const [movieReminders, setMovieReminders] = useState(userSettings.notifications.movieReminders);
  const [episodeReminders, setEpisodeReminders] = useState(userSettings.notifications.episodeReminders);
  const [inAppAlerts, setInAppAlerts] = useState(userSettings.notifications.inAppAlerts);

  const [isSaving, setIsSaving] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isResettingTaste, setIsResettingTaste] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteTyped, setDeleteTyped] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSettingsOpen) return;
    const idRaf = requestAnimationFrame(() => {
      setDisplayName(userProfile.displayName || currentUser?.displayName || "");
      setSelectedTheme(userSettings.appearance.theme || "obsidian");
      setReduceMotion(userSettings.accessibility.reduceMotion);
      setSpoilerBlur(userSettings.accessibility.spoilerBlur);
      setLanguage(userSettings.playback.preferredLanguage || "en");
      setCountry(userSettings.playback.preferredCountry || "IN");
      setMovieReminders(userSettings.notifications.movieReminders);
      setEpisodeReminders(userSettings.notifications.episodeReminders);
      setInAppAlerts(userSettings.notifications.inAppAlerts);
      setFeedback(null);
      setShowDeleteConfirm(false);
      setDeletePassword("");
      setDeleteTyped("");
      setDeleteError(null);
    });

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

    return () => cancelAnimationFrame(idRaf);
  }, [isSettingsOpen, userProfile, userSettings, currentUser]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isSettingsOpen) closeSettings();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSettingsOpen, closeSettings]);

  if (!isSettingsOpen) return null;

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
      updateSettings("playback", { preferredLanguage: language, preferredCountry: country });
      updateSettings("notifications", { movieReminders, episodeReminders, inAppAlerts });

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
          throw new Error("Could not save all settings to your account.");
        }
      }

      setFeedback({ type: "success", text: "Settings saved." });
      showToast("Settings Saved", "Your preferences have been updated.", "gold");
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save settings.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSendPasswordReset = async () => {
    if (!currentUser?.email) return;
    setIsSendingReset(true);
    try {
      const res = await fetch("/api/auth/recover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: currentUser.email }),
      });
      if (!res.ok) throw new Error("Unable to send reset email.");
      setFeedback({ type: "success", text: "Password reset link sent to your email." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Password reset failed.",
      });
    } finally {
      setIsSendingReset(false);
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
      a.download = `cinnoir-library-${currentUser.username || "export"}.json`;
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
        if (!res.ok) throw new Error("Failed to reset taste comparisons");
      }
      setFeedback({ type: "success", text: "This or That comparison history cleared." });
    } catch {
      setFeedback({ type: "error", text: "Failed to reset comparison history." });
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
        body: JSON.stringify({ confirmText: deleteTyped, password: deletePassword }),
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

  const sections: Array<{ id: SettingsSection; label: string; icon: typeof User }> = [
    { id: "account", label: "Account", icon: User },
    { id: "appearance", label: "Appearance", icon: Palette },
    { id: "privacy", label: "Privacy", icon: Shield },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "data", label: "Data & Security", icon: Database },
    { id: "about", label: "About CINNOIR", icon: Info },
  ];

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center sm:p-4 bg-black/80 backdrop-blur-sm"
      onClick={closeSettings}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        className="w-full sm:max-w-3xl max-h-[90vh] rounded-t-2xl sm:rounded-xl bg-[#111214] border border-white/10 flex flex-col overflow-hidden text-[#E4E5E7]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings className="w-4 h-4 text-[#A62633]" />
            <h2 className="text-base font-semibold">Settings</h2>
          </div>
          <button
            type="button"
            onClick={closeSettings}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-[#92979E] hover:text-[#E4E5E7] hover:bg-[#181A1E] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col sm:flex-row overflow-hidden">
          {/* Sidebar / Mobile Horizontal Tabs */}
          <nav className="sm:w-52 shrink-0 border-b sm:border-b-0 sm:border-r border-white/[0.08] p-2.5 flex sm:flex-col gap-1 overflow-x-auto no-scrollbar bg-[#0C0D0F]">
            {sections.map((sec) => {
              const Icon = sec.icon;
              const active = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveSection(sec.id)}
                  className={`shrink-0 px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 transition-colors cursor-pointer ${
                    active
                      ? "bg-[#791B24] text-white"
                      : "text-[#92979E] hover:text-[#E4E5E7] hover:bg-[#181A1E]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{sec.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Content Panel */}
          <div className="flex-1 p-5 overflow-y-auto space-y-5">
            {feedback && (
              <div
                className={`p-3 rounded-lg text-xs border ${
                  feedback.type === "success"
                    ? "bg-[#142019] border-emerald-500/30 text-emerald-300"
                    : "bg-[#241114] border-[#A62633]/40 text-[#E4E5E7]"
                }`}
              >
                {feedback.text}
              </div>
            )}

            {activeSection === "account" && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-[#E4E5E7]">Account</h3>
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <label className="text-xs text-[#92979E] block">Display Name</label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-sm text-[#E4E5E7]"
                    />
                  </div>
                  {currentUser?.email && (
                    <div className="p-3 rounded-lg bg-[#08090A] border border-white/[0.06] flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs text-[#92979E]">Email</p>
                        <p className="text-sm text-[#E4E5E7]">{currentUser.email}</p>
                      </div>
                      <button
                        type="button"
                        onClick={handleSendPasswordReset}
                        disabled={isSendingReset}
                        className="px-3 py-1.5 rounded-lg bg-[#181A1E] hover:bg-[#24272B] text-xs text-[#E4E5E7] cursor-pointer"
                      >
                        {isSendingReset ? "Sending..." : "Reset Password"}
                      </button>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <Link
                      href="/profile"
                      onClick={closeSettings}
                      className="px-3.5 py-2 rounded-lg bg-[#181A1E] hover:bg-[#24272B] text-xs font-medium text-[#E4E5E7] inline-flex items-center gap-1.5"
                    >
                      <span>Edit Full Profile</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                    {currentUser && (
                      <button
                        type="button"
                        onClick={async () => {
                          await logout();
                          closeSettings();
                        }}
                        className="px-3.5 py-2 rounded-lg bg-[#181A1E] hover:bg-[#24272B] text-xs font-medium text-[#92979E] hover:text-[#E4E5E7] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {activeSection === "appearance" && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-[#E4E5E7]">Appearance &amp; Region</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {THEMES.map((t) => {
                    const active = selectedTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSelectedTheme(t.id);
                          setTheme(t.id);
                        }}
                        className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? "bg-[#181A1E] border-[#A62633]"
                            : "bg-[#08090A] border-white/[0.06] hover:border-white/20"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span
                            className="w-4 h-4 rounded-full border border-white/20"
                            style={{ backgroundColor: t.swatch }}
                          />
                          {active && <Check className="w-3.5 h-3.5 text-[#A62633]" />}
                        </div>
                        <p className="text-xs font-semibold text-[#E4E5E7]">{t.name}</p>
                        <p className="text-[11px] text-[#92979E] mt-0.5">{t.desc}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2.5">
                  <label className="flex items-center justify-between p-3 rounded-lg bg-[#08090A] border border-white/[0.06] cursor-pointer">
                    <div>
                      <span className="text-xs font-medium text-[#E4E5E7] block">Reduce Motion</span>
                      <span className="text-[11px] text-[#92979E]">Minimise transitions and animated effects</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={reduceMotion}
                      onChange={(e) => {
                        setReduceMotion(e.target.checked);
                        updateSettings("accessibility", { reduceMotion: e.target.checked });
                      }}
                      className="accent-[#A62633]"
                    />
                  </label>
                  <label className="flex items-center justify-between p-3 rounded-lg bg-[#08090A] border border-white/[0.06] cursor-pointer">
                    <div>
                      <span className="text-xs font-medium text-[#E4E5E7] block">Blur Spoilers by Default</span>
                      <span className="text-[11px] text-[#92979E]">Hide reviews flagged with spoilers until clicked</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={spoilerBlur}
                      onChange={(e) => setSpoilerBlur(e.target.checked)}
                      className="accent-[#A62633]"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-[#92979E] block">Preferred Language</label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7]"
                    >
                      <option value="en">English</option>
                      <option value="hi">Hindi</option>
                      <option value="ta">Tamil</option>
                      <option value="te">Telugu</option>
                      <option value="ml">Malayalam</option>
                      <option value="ko">Korean</option>
                      <option value="ja">Japanese</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-[#92979E] block">Release Region</label>
                    <select
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7]"
                    >
                      <option value="IN">India (IN)</option>
                      <option value="US">United States (US)</option>
                      <option value="GB">United Kingdom (GB)</option>
                      <option value="KR">South Korea (KR)</option>
                      <option value="JP">Japan (JP)</option>
                      <option value="FR">France (FR)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {activeSection === "privacy" && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-[#E4E5E7]">Privacy</h3>
                <div className="space-y-2">
                  {(
                    [
                      { id: "public", label: "Public Profile", desc: "Anyone can view your profile, library, and reviews." },
                      { id: "friends", label: "Friends Only", desc: "Only accepted friends can view your full activity." },
                      { id: "private", label: "Private Profile", desc: "Hide your library, ratings, and reviews from other users." },
                    ] as const
                  ).map((opt) => (
                    <label
                      key={opt.id}
                      className={`flex items-start justify-between gap-3 p-3 rounded-lg border cursor-pointer ${
                        profileVisibility === opt.id
                          ? "bg-[#181A1E] border-[#A62633]"
                          : "bg-[#08090A] border-white/[0.06]"
                      }`}
                    >
                      <div>
                        <span className="text-xs font-semibold text-[#E4E5E7] block">{opt.label}</span>
                        <span className="text-[11px] text-[#92979E]">{opt.desc}</span>
                      </div>
                      <input
                        type="radio"
                        name="visibility"
                        checked={profileVisibility === opt.id}
                        onChange={() => setProfileVisibility(opt.id)}
                        className="mt-1 accent-[#A62633]"
                      />
                    </label>
                  ))}
                </div>
                <Link
                  href="/friends"
                  onClick={closeSettings}
                  className="inline-flex items-center gap-1.5 text-xs text-[#92979E] hover:text-[#E4E5E7]"
                >
                  <span>Manage blocked users &amp; friends</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {activeSection === "notifications" && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-[#E4E5E7]">Notification Preferences</h3>
                <div className="space-y-2.5">
                  <label className="flex items-center justify-between p-3 rounded-lg bg-[#08090A] border border-white/[0.06] cursor-pointer">
                    <div>
                      <span className="text-xs font-medium text-[#E4E5E7] block">Release Reminders</span>
                      <span className="text-[11px] text-[#92979E]">In-app alerts for tracked theatrical/OTT releases</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={movieReminders}
                      onChange={(e) => setMovieReminders(e.target.checked)}
                      className="accent-[#A62633]"
                    />
                  </label>
                  <label className="flex items-center justify-between p-3 rounded-lg bg-[#08090A] border border-white/[0.06] cursor-pointer">
                    <div>
                      <span className="text-xs font-medium text-[#E4E5E7] block">Episode Reminders</span>
                      <span className="text-[11px] text-[#92979E]">Updates when tracked TV episodes air</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={episodeReminders}
                      onChange={(e) => setEpisodeReminders(e.target.checked)}
                      className="accent-[#A62633]"
                    />
                  </label>
                  <label className="flex items-center justify-between p-3 rounded-lg bg-[#08090A] border border-white/[0.06] cursor-pointer">
                    <div>
                      <span className="text-xs font-medium text-[#E4E5E7] block">Social &amp; In-App Activity</span>
                      <span className="text-[11px] text-[#92979E]">Friend requests, review likes, and replies</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={inAppAlerts}
                      onChange={(e) => setInAppAlerts(e.target.checked)}
                      className="accent-[#A62633]"
                    />
                  </label>
                </div>
              </div>
            )}

            {activeSection === "data" && (
              <div className="space-y-5">
                <h3 className="text-sm font-semibold text-[#E4E5E7]">Data &amp; Security</h3>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleExportData}
                    disabled={!currentUser || isExporting}
                    className="px-3.5 py-2 rounded-lg bg-[#181A1E] hover:bg-[#24272B] border border-white/[0.08] text-xs font-medium text-[#E4E5E7] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                  >
                    <Download className="w-3.5 h-3.5 text-[#A62633]" />
                    <span>{isExporting ? "Exporting..." : "Export Library JSON"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetTaste}
                    disabled={isResettingTaste}
                    className="px-3.5 py-2 rounded-lg bg-[#181A1E] hover:bg-[#24272B] border border-white/[0.08] text-xs font-medium text-[#E4E5E7] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset This or That History</span>
                  </button>
                  <InstallCinnoirButton />
                </div>

                {currentUser && (
                  <div className="p-4 rounded-xl bg-[#1A0D10] border border-[#A62633]/40 space-y-3">
                    <div className="flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-[#A62633] shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-semibold text-[#E4E5E7]">Delete Account</h4>
                        <p className="text-[11px] text-[#92979E] mt-0.5">
                          Permanently remove your account, library, reviews, and tracking history. This cannot be undone.
                        </p>
                      </div>
                    </div>
                    {!showDeleteConfirm ? (
                      <button
                        type="button"
                        onClick={() => setShowDeleteConfirm(true)}
                        className="px-3 py-1.5 rounded-lg bg-[#791B24] hover:bg-[#8E202B] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Account</span>
                      </button>
                    ) : (
                      <div className="space-y-2.5 pt-1">
                        <input
                          type="password"
                          placeholder="Confirm your password"
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-[#08090A] border border-white/10 text-xs text-[#E4E5E7]"
                        />
                        <input
                          type="text"
                          placeholder="Type DELETE to confirm"
                          value={deleteTyped}
                          onChange={(e) => setDeleteTyped(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-[#08090A] border border-white/10 text-xs text-[#E4E5E7]"
                        />
                        {deleteError && <p className="text-xs text-[#E4E5E7]">{deleteError}</p>}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setShowDeleteConfirm(false)}
                            className="px-3 py-1.5 rounded-lg bg-[#181A1E] text-xs text-[#92979E] cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isDeletingAccount}
                            onClick={handlePermanentDeleteAccount}
                            className="px-3 py-1.5 rounded-lg bg-[#791B24] text-white text-xs font-semibold cursor-pointer"
                          >
                            {isDeletingAccount ? "Deleting..." : "Confirm Permanent Delete"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeSection === "about" && (
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-[#E4E5E7]">About CINNOIR</h3>
                <p className="text-xs text-[#92979E] leading-relaxed">
                  CINNOIR is a cinema discovery, personal film vault, and episode-tracking platform powered by TMDB, OMDb, TVmaze, and Watchmode.
                </p>
                <div className="flex flex-wrap gap-3 text-xs">
                  <Link href="/privacy" onClick={closeSettings} className="text-[#E4E5E7] hover:underline">
                    Privacy Policy
                  </Link>
                  <Link href="/terms" onClick={closeSettings} className="text-[#E4E5E7] hover:underline">
                    Terms of Use
                  </Link>
                  <Link href="/contact" onClick={closeSettings} className="text-[#E4E5E7] hover:underline">
                    Send Feedback
                  </Link>
                </div>
                <p className="text-[11px] font-mono text-[#92979E]">Version 2.0</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/[0.08] bg-[#0C0D0F] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={closeSettings}
            className="px-4 py-2 rounded-lg text-xs text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleSaveAll}
            disabled={isSaving}
            className="px-4 py-2 rounded-lg bg-[#791B24] hover:bg-[#8E202B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isSaving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
