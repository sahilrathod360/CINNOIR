"use client";

import { useState, useEffect } from "react";
import {
  Settings,
  X,
  User,
  Palette,
  Bell,
  Globe,
  Eye,
  Check,
  RotateCcw,
  Sparkles,
  Loader2,
  Moon,
  Sun,
  Shield,
  Monitor,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { UserSettings, CinnoirTheme } from "@/types";

export default function SettingsModal() {
  const {
    currentUser,
    userSettings,
    updateSettings,
    setTheme,
    userProfile,
    updateProfile,
    isSettingsOpen,
    closeSettings,
    showToast,
  } = useCinnoirStore();

  const [activeTab, setActiveTab] = useState<
    "account" | "appearance" | "notifications" | "playback" | "accessibility"
  >("appearance");

  // Local form drafts
  const [displayName, setDisplayName] = useState(userProfile.displayName);
  const [username, setUsername] = useState(userProfile.username);
  const [isPrivate, setIsPrivate] = useState(userProfile.isPrivate);

  const [selectedTheme, setSelectedTheme] = useState<CinnoirTheme>(
    userSettings.appearance.theme || "cinnoir-dark"
  );
  const [accent, setAccent] = useState(userSettings.appearance.accentColor);
  const [animIntensity, setAnimIntensity] = useState(userSettings.appearance.animationIntensity);

  const [movieReminders, setMovieReminders] = useState(userSettings.notifications.movieReminders);
  const [episodeReminders, setEpisodeReminders] = useState(userSettings.notifications.episodeReminders);
  const [inAppAlerts, setInAppAlerts] = useState(userSettings.notifications.inAppAlerts);

  const [language, setLanguage] = useState(userSettings.playback.preferredLanguage);
  const [country, setCountry] = useState(userSettings.playback.preferredCountry);
  const [contentType, setContentType] = useState(userSettings.playback.defaultContentType);

  const [reduceMotion, setReduceMotion] = useState(userSettings.accessibility.reduceMotion);
  const [spoilerBlur, setSpoilerBlur] = useState(userSettings.accessibility.spoilerBlur);

  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Sync draft when opened
  useEffect(() => {
    if (isSettingsOpen) {
      setDisplayName(userProfile.displayName || currentUser?.displayName || "");
      setUsername(userProfile.username || currentUser?.username || "");
      setIsPrivate(userProfile.isPrivate || false);

      setSelectedTheme(userSettings.appearance.theme || "cinnoir-dark");
      setAccent(userSettings.appearance.accentColor);
      setAnimIntensity(userSettings.appearance.animationIntensity);

      setMovieReminders(userSettings.notifications.movieReminders);
      setEpisodeReminders(userSettings.notifications.episodeReminders);
      setInAppAlerts(userSettings.notifications.inAppAlerts);

      setLanguage(userSettings.playback.preferredLanguage);
      setCountry(userSettings.playback.preferredCountry);
      setContentType(userSettings.playback.defaultContentType);

      setReduceMotion(userSettings.accessibility.reduceMotion);
      setSpoilerBlur(userSettings.accessibility.spoilerBlur);
      setFeedback(null);
    }
  }, [isSettingsOpen, userProfile, userSettings, currentUser]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isSettingsOpen) {
        closeSettings();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSettingsOpen, closeSettings]);

  if (!isSettingsOpen) return null;

  const handleThemeChange = (newTheme: CinnoirTheme) => {
    setSelectedTheme(newTheme);
    setTheme(newTheme);
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    setFeedback(null);

    try {
      // 1. Update local Zustand state
      updateProfile({
        displayName: displayName.trim(),
        isPrivate,
      });

      updateSettings("appearance", {
        theme: selectedTheme,
        accentColor: accent,
        animationIntensity: animIntensity,
      });
      setTheme(selectedTheme);

      updateSettings("notifications", {
        movieReminders,
        episodeReminders,
        inAppAlerts,
      });

      updateSettings("playback", {
        preferredLanguage: language,
        preferredCountry: country,
        defaultContentType: contentType,
      });

      updateSettings("accessibility", {
        reduceMotion,
        spoilerBlur,
      });

      // 2. Persist to Supabase if authenticated
      if (currentUser?.id) {
        const [profileRes, settingsRes] = await Promise.all([
          fetch("/api/profiles/me", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              displayName: displayName.trim(),
              isPrivate,
            }),
          }),
          fetch("/api/user/settings", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              theme: selectedTheme,
              accentColor: accent,
              animationIntensity: animIntensity,
              reduceMotion,
              spoilerBlur,
              preferredLanguage: language,
              preferredCountry: country,
              movieReminders,
              episodeReminders,
              inAppAlerts,
            }),
          }),
        ]);

        if (!profileRes.ok || !settingsRes.ok) {
          throw new Error("Could not sync all settings with cloud database.");
        }

        setFeedback({
          type: "success",
          text: "Preferences saved to your cloud profile.",
        });
      } else {
        setFeedback({
          type: "success",
          text: "Preferences applied locally to current browser session.",
        });
      }

      showToast("Preferences Updated", "All interface, alert, and theme changes saved.", "gold");
      setTimeout(() => {
        closeSettings();
      }, 700);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save settings.";
      setFeedback({
        type: "error",
        text: `${msg} (Changes kept locally).`,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="absolute inset-0" onClick={closeSettings} aria-hidden="true" />

      <div className="relative w-full max-w-2xl bg-[#141418] border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-10 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-5 border-b border-white/8 flex items-center justify-between bg-[#17171B]/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#C5A46D]/30 flex items-center justify-center">
              <Settings className="w-4 h-4 text-[#C5A46D]" />
            </div>
            <div>
              <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
                PLATFORM PREFERENCES
              </h3>
              <p className="text-[11px] text-[#77777F]">
                Configure personal account, notification filters, and viewing environment.
              </p>
            </div>
          </div>
          <button
            onClick={closeSettings}
            className="p-1.5 rounded-lg text-[#77777F] hover:text-[#EDEAE3] hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex items-center gap-1 px-6 py-3 border-b border-white/5 bg-[#17171B]/30 text-xs overflow-x-auto no-scrollbar">
          {[
            { id: "account", label: "Account", icon: User },
            { id: "appearance", label: "Appearance", icon: Palette },
            { id: "notifications", label: "Alerts", icon: Bell },
            { id: "playback", label: "Discovery", icon: Globe },
            { id: "accessibility", label: "Accessibility", icon: Eye },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`px-3.5 py-1.5 rounded-lg font-medium transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                    : "text-[#77777F] hover:text-[#EDEAE3] hover:bg-white/5"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {/* TAB 1: ACCOUNT */}
          {activeTab === "account" && (
            <div className="space-y-4 animate-fade-in">
              <div className="space-y-1.5">
                <label className="text-[11px] uppercase tracking-wider text-[#77777F] font-mono">
                  Display Name
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] uppercase tracking-wider text-[#77777F] font-mono">
                  Username Identifier
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#77777F]">
                    @
                  </span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full pl-8 pr-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-white/5 flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-[#EDEAE3] block">
                    Private Profile
                  </span>
                  <p className="text-[11px] text-[#77777F]">
                    Hide your watchlists, custom lists, and detailed ratings from public visitors.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={isPrivate}
                  onChange={(e) => setIsPrivate(e.target.checked)}
                  className="w-4 h-4 accent-[#C5A46D] cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* TAB 2: APPEARANCE */}
          {activeTab === "appearance" && (
            <div className="space-y-6 animate-fade-in">
              {/* THEME SELECTOR */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] uppercase tracking-wider text-[#77777F] font-mono">
                    Visual Atmosphere & Aesthetic Theme
                  </label>
                  <span className="text-[10px] text-[#C5A46D] font-mono uppercase tracking-wider">
                    Instant Live Preview
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      id: "cinnoir-dark" as CinnoirTheme,
                      name: "CINNOIR Dark",
                      tag: "Default Noir",
                      desc: "Deep obsidian canvas with warm champagne gold accents",
                      canvasHex: "#09090B",
                      surfaceHex: "#17171B",
                      accentHex: "#C5A46D",
                      icon: Moon,
                    },
                    {
                      id: "cinnoir-light" as CinnoirTheme,
                      name: "CINNOIR Light",
                      tag: "Parchment Edition",
                      desc: "Warm ivory linen canvas with refined antique gold accents",
                      canvasHex: "#F6F4EE",
                      surfaceHex: "#FFFFFF",
                      accentHex: "#9A7B44",
                      icon: Sun,
                    },
                    {
                      id: "midnight" as CinnoirTheme,
                      name: "Midnight Navy",
                      tag: "Celestial Noir",
                      desc: "Deep sapphire indigo with radiant ice blue accents",
                      canvasHex: "#060913",
                      surfaceHex: "#0E1528",
                      accentHex: "#60A5FA",
                      icon: Sparkles,
                    },
                    {
                      id: "oled-black" as CinnoirTheme,
                      name: "OLED True Black",
                      tag: "Infinite Contrast",
                      desc: "Pure #000000 canvas designed for HDR & OLED panels",
                      canvasHex: "#000000",
                      surfaceHex: "#0D0D10",
                      accentHex: "#D4AF37",
                      icon: Shield,
                    },
                  ].map((themeOpt) => {
                    const isSelected = selectedTheme === themeOpt.id;
                    const Icon = themeOpt.icon;
                    return (
                      <button
                        key={themeOpt.id}
                        type="button"
                        onClick={() => handleThemeChange(themeOpt.id)}
                        className={`group relative p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                          isSelected
                            ? "bg-[#17171B] border-[#C5A46D] shadow-[0_0_20px_rgba(197,164,109,0.15)] ring-1 ring-[#C5A46D]/50"
                            : "bg-[#09090B]/60 border-white/8 hover:border-white/20 hover:bg-[#17171B]/50"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <div
                              className="w-7 h-7 rounded-lg flex items-center justify-center border"
                              style={{
                                backgroundColor: themeOpt.surfaceHex,
                                borderColor: themeOpt.accentHex,
                              }}
                            >
                              <Icon className="w-3.5 h-3.5" style={{ color: themeOpt.accentHex }} />
                            </div>
                            <div>
                              <div className="text-xs font-semibold text-[#EDEAE3] flex items-center gap-1.5">
                                <span>{themeOpt.name}</span>
                                {isSelected && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
                                )}
                              </div>
                              <span className="text-[10px] text-[#77777F] uppercase tracking-wider font-mono">
                                {themeOpt.tag}
                              </span>
                            </div>
                          </div>

                          {/* Mini 3-dot color palette */}
                          <div className="flex items-center gap-1 bg-black/40 px-1.5 py-1 rounded-md border border-white/5">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/20"
                              style={{ backgroundColor: themeOpt.canvasHex }}
                              title="Canvas"
                            />
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/20"
                              style={{ backgroundColor: themeOpt.surfaceHex }}
                              title="Surface"
                            />
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-white/20"
                              style={{ backgroundColor: themeOpt.accentHex }}
                              title="Accent"
                            />
                          </div>
                        </div>

                        <p className="text-[11px] text-[#77777F] leading-relaxed line-clamp-2">
                          {themeOpt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ACCENT COLORWAY */}
              <div className="pt-3 border-t border-white/5 space-y-2">
                <label className="text-[11px] uppercase tracking-wider text-[#77777F] font-mono block">
                  Secondary Accent Tone
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { id: "gold", label: "Champagne Gold", hex: "#C5A46D" },
                    { id: "crimson", label: "Burgundy Crimson", hex: "#722D35" },
                    { id: "silver", label: "Muted Silver", hex: "#77777F" },
                    { id: "emerald", label: "Celadon Noir", hex: "#4A7C59" },
                  ].map((color) => (
                    <button
                      key={color.id}
                      type="button"
                      onClick={() => setAccent(color.id as typeof accent)}
                      className={`p-3 rounded-xl border flex flex-col items-center gap-2 cursor-pointer transition-all ${
                        accent === color.id
                          ? "bg-[#17171B] border-[#C5A46D]"
                          : "bg-[#09090B] border-white/5 hover:border-white/20"
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full border border-white/20 shadow-sm"
                        style={{ backgroundColor: color.hex }}
                      />
                      <span className="text-[11px] text-[#EDEAE3]">{color.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 3D ANIMATION INTENSITY */}
              <div className="pt-3 border-t border-white/5 space-y-2">
                <label className="text-[11px] uppercase tracking-wider text-[#77777F] font-mono block">
                  3D Animation & Atmospheric Depth
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "full", label: "Full Atmospheric 3D" },
                    { id: "subtle", label: "Subtle Embers" },
                    { id: "off", label: "Static Minimalist" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAnimIntensity(opt.id as typeof animIntensity)}
                      className={`py-2 px-3 rounded-lg border text-center transition-all cursor-pointer ${
                        animIntensity === opt.id
                          ? "bg-[#C5A46D]/15 border-[#C5A46D] text-[#C5A46D] font-semibold"
                          : "bg-[#09090B] border-white/5 text-[#77777F] hover:text-[#EDEAE3]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: NOTIFICATIONS */}
          {activeTab === "notifications" && (
            <div className="space-y-4 animate-fade-in">
              <div className="flex items-center justify-between py-2 border-b border-white/5">
                <div>
                  <span className="font-semibold text-[#EDEAE3] block">
                    Theatrical Release Reminders
                  </span>
                  <p className="text-[11px] text-[#77777F]">
                    Receive countdown alerts for upcoming movies tracked in your vault.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={movieReminders}
                  onChange={(e) => setMovieReminders(e.target.checked)}
                  className="w-4 h-4 accent-[#C5A46D] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between py-2 border-b border-white/5">
                <div>
                  <span className="font-semibold text-[#EDEAE3] block">
                    TV Broadcast Airing Alerts
                  </span>
                  <p className="text-[11px] text-[#77777F]">
                    Notify when active episodic series broadcast new episodes.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={episodeReminders}
                  onChange={(e) => setEpisodeReminders(e.target.checked)}
                  className="w-4 h-4 accent-[#C5A46D] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between py-2">
                <div>
                  <span className="font-semibold text-[#EDEAE3] block">
                    In-App Toast Confirmations
                  </span>
                  <p className="text-[11px] text-[#77777F]">
                    Show brief onscreen feedback when rating, reviewing, or shelving titles.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={inAppAlerts}
                  onChange={(e) => setInAppAlerts(e.target.checked)}
                  className="w-4 h-4 accent-[#C5A46D] cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* TAB 4: PLAYBACK & DISCOVERY */}
          {activeTab === "playback" && (
            <div className="space-y-4 animate-fade-in">
              <div className="space-y-1.5">
                <label className="text-[11px] uppercase tracking-wider text-[#77777F] font-mono">
                  Preferred Cinema Language
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D] cursor-pointer"
                >
                  <option value="English">English</option>
                  <option value="Hindi">Hindi (Indian Cinema)</option>
                  <option value="Korean">Korean</option>
                  <option value="German">German</option>
                  <option value="French">French</option>
                  <option value="Japanese">Japanese</option>
                  <option value="Spanish">Spanish</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] uppercase tracking-wider text-[#77777F] font-mono">
                  Primary Release Region / Country
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D] cursor-pointer"
                >
                  <option value="India">India (Initial Market Launch)</option>
                  <option value="United States">United States</option>
                  <option value="South Korea">South Korea</option>
                  <option value="Germany">Germany</option>
                  <option value="United Kingdom">United Kingdom</option>
                  <option value="France">France</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] uppercase tracking-wider text-[#77777F] font-mono">
                  Default Content Perspective
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "all", label: "Unified Cinema" },
                    { id: "movie", label: "Feature Films" },
                    { id: "tv", label: "Television Series" },
                  ].map((c) => (
                    <button
                      key={c.id}
                      onClick={() => setContentType(c.id as typeof contentType)}
                      className={`py-2 px-3 rounded-lg border text-center transition-all cursor-pointer ${
                        contentType === c.id
                          ? "bg-[#C5A46D]/15 border-[#C5A46D] text-[#C5A46D] font-semibold"
                          : "bg-[#09090B] border-white/5 text-[#77777F] hover:text-[#EDEAE3]"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: ACCESSIBILITY */}
          {activeTab === "accessibility" && (
            <div className="space-y-4 animate-fade-in">
              <div className="flex items-center justify-between py-2 border-b border-white/5">
                <div>
                  <span className="font-semibold text-[#EDEAE3] block">
                    Respect Reduced Motion
                  </span>
                  <p className="text-[11px] text-[#77777F]">
                    Disables parallax shifts, Three.js rotations, and fast transition animations.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={reduceMotion}
                  onChange={(e) => setReduceMotion(e.target.checked)}
                  className="w-4 h-4 accent-[#C5A46D] cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between py-2">
                <div>
                  <span className="font-semibold text-[#EDEAE3] block">
                    Spoiler Protection Mask
                  </span>
                  <p className="text-[11px] text-[#77777F]">
                    Automatically blurs user review sections flagged as containing major narrative twists until clicked.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={spoilerBlur}
                  onChange={(e) => setSpoilerBlur(e.target.checked)}
                  className="w-4 h-4 accent-[#C5A46D] cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>

        {/* Feedback Alert if present */}
        {feedback && (
          <div
            className={`mx-6 mb-2 px-4 py-2.5 rounded-xl text-xs flex items-center justify-between border ${
              feedback.type === "success"
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                : "bg-red-500/10 border-red-500/30 text-red-400"
            }`}
          >
            <span>{feedback.text}</span>
            <button
              onClick={() => setFeedback(null)}
              className="text-white/60 hover:text-white ml-2 text-sm"
            >
              ×
            </button>
          </div>
        )}

        {/* Footer Actions */}
        <div className="p-5 border-t border-white/8 bg-[#17171B]/50 flex items-center justify-between gap-3">
          <div className="text-[11px] text-[#77777F] hidden sm:block">
            {currentUser ? `Syncing with @${currentUser.username || "user"}` : "Local browser mode"}
          </div>
          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={closeSettings}
              disabled={isSaving}
              className="px-4 py-2 rounded-xl bg-transparent hover:bg-white/5 text-[#77777F] hover:text-[#EDEAE3] text-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={isSaving}
              className="px-5 py-2 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs transition-all shadow-[0_0_15px_rgba(197,164,109,0.3)] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Save Preferences</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
