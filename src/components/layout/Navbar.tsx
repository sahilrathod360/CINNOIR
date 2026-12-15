"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Search,
  Bell,
  Settings,
  Menu,
  X,
  ChevronRight,
  ChevronDown,
  Bookmark,
  LogOut,
  Palette,
  Home,
  Compass,
  Sparkles,
  User,
  Tv,
  Flame,
  Calendar,
  FolderKanban,
  Users,
  Newspaper,
  Dna,
  Swords,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";
import { CinnoirTheme } from "@/types";
import CinnoirWordmark from "@/components/brand/CinnoirWordmark";

export default function Navbar() {
  const pathname = usePathname();
  const {
    openSearch,
    openSettings,
    openNotifications,
    openAuth,
    currentUser,
    isAuthLoading,
    checkAuth,
    logout,
    watchlist,
    userRatings,
    trackedMovies,
    trackedShows,
    notifications,
    userProfile,
    userSettings,
    setTheme,
  } = useCinnoirStore();

  const isHydrated = useHydrated();
  const [isDoomsdayActive, setIsDoomsdayActive] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setIsDoomsdayActive(Date.now() <= new Date("2026-12-17T23:59:59+05:30").getTime());
    });
    return () => cancelAnimationFrame(id);
  }, []);
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);
  const [exploreDropdownOpen, setExploreDropdownOpen] = useState(false);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  const watchlistCount = isHydrated
    ? Object.entries(watchlist).filter(([id, item]) => {
        if (item?.status !== "want_to_watch") return false;
        if (userRatings[id]?.rating) return false;
        if (trackedMovies[id]?.isWatched) return false;
        if (trackedShows[id]?.status === "completed") return false;
        return true;
      }).length
    : 0;
  const unreadNotificationsCount = isHydrated
    ? notifications.filter((n) => !n.read).length
    : 0;
  const currentTheme = userSettings?.appearance?.theme || "cinnoir-dark";

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    const id = requestAnimationFrame(() => setMobileMenuOpen(false));
    return () => cancelAnimationFrame(id);
  }, [pathname]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileMenuOpen]);

  // Close mobile drawer or dropdown on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (mobileMenuOpen) setMobileMenuOpen(false);
        if (exploreDropdownOpen) setExploreDropdownOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen, exploreDropdownOpen]);

  // Center desktop navigation links (focused core CINNOIR experience)
  const centerNavLinks = [
    { href: "/", label: "Home" },
    { href: "/discover", label: "Discover" },
    { href: "/find-my-type", label: "Find My Type" },
    { href: "/noirtracker", label: "NOIRTRACKER", isLive: true },
  ];

  // Compact secondary group inside "More" dropdown
  const ecosystemLinks = [
    { href: "/moods", label: "Explore by Mood" },
    { href: "/calendar", label: "Release Calendar" },
    { href: "/collections", label: "Collections" },
    { href: "/taste-analysis", label: "Taste DNA" },
    { href: "/friends", label: "Friends & Community" },
    { href: "/news", label: "Cinema News" },
    { href: "/watchlist", label: "Watchlist" },
    { href: "/this-or-that", label: "This or That" },
    ...(isDoomsdayActive ? [{ href: "/road-to-doomsday", label: "Road to Doomsday" }] : []),
  ];

  const mobileNavLinks: Array<{
    href: string;
    label: string;
    isLive?: boolean;
    isVs?: boolean;
    count?: number;
  }> = [
    { href: "/", label: "Home" },
    { href: "/discover", label: "Discover" },
    { href: "/noirtracker", label: "NOIRTRACKER", isLive: true },
    { href: "/find-my-type", label: "Find My Type" },
    { href: "/news", label: "News" },
    { href: "/calendar", label: "Calendar" },
    { href: "/watchlist", label: "Watchlist", count: watchlistCount },
    { href: "/this-or-that", label: "This or That", isVs: true },
    { href: "/taste-analysis", label: "Taste DNA" },
    { href: "/collections", label: "Collections" },
    { href: "/friends", label: "Friends" },
    { href: "/moods", label: "Moods" },
    ...(isDoomsdayActive ? [{ href: "/road-to-doomsday", label: "Road to Doomsday" }] : []),
  ];

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/75 z-30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <header className="sticky top-0 z-40 w-full bg-[#07080A]/80 backdrop-blur-xl border-b border-white/[0.06] transition-colors">
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-4 xl:px-5 2xl:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3 lg:gap-3 xl:gap-3 2xl:gap-6">
          {/* LEFT: Animated CINNOIR Wordmark (No icon before text) */}
          <Link href="/" className="group flex items-center shrink-0" aria-label="CINNOIR Home">
            <CinnoirWordmark size="md" />
          </Link>

          {/* CENTER: Desktop Navigation (Single-row, clean indicator) */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-2 shrink min-w-0" aria-label="Main Navigation">
            {centerNavLinks.map((link) => {
              const isActive =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  prefetch={true}
                  className={`relative px-3 py-1.5 rounded-lg text-[13px] whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                    isActive
                      ? "text-[#F2ECE4] font-semibold"
                      : "text-[#9A8F94] hover:text-[#F2ECE4]"
                  }`}
                >
                  <span>{link.label}</span>
                  {link.isLive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)]" />
                  )}
                  {isActive && (
                    <span className="absolute inset-x-3 -bottom-0.5 h-[2px] rounded-full bg-[var(--accent)]" />
                  )}
                </Link>
              );
            })}

            {/* Compact Ecosystem Hub Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setExploreDropdownOpen((prev) => !prev)}
                aria-expanded={exploreDropdownOpen}
                aria-label="Explore Cinema Ecosystem"
                className={`px-3 py-1.5 rounded-lg text-[13px] whitespace-nowrap transition-colors flex items-center gap-1 cursor-pointer ${
                  ecosystemLinks.some((e) => pathname.startsWith(e.href.split("?")[0]))
                    ? "text-[#F2ECE4] font-semibold"
                    : "text-[#9A8F94] hover:text-[#F2ECE4]"
                }`}
              >
                <span>More</span>
                <ChevronDown className="w-3 h-3" />
              </button>
              {exploreDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setExploreDropdownOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2.5 w-56 rounded-2xl bg-[#111317]/95 backdrop-blur-xl ring-1 ring-white/10 shadow-[0_20px_50px_rgba(0,0,0,0.85)] p-1.5 z-50 space-y-0.5">
                    {ecosystemLinks.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setExploreDropdownOpen(false)}
                        className="block px-3 py-2 rounded-xl text-[13px] text-[#F2EFE9]/85 hover:text-white hover:bg-white/[0.07] transition-colors duration-150"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </>
              )}
            </div>
          </nav>

          {/* RIGHT: Desktop Actions & Profile (Always visible on a single row) */}
          <div className="hidden lg:flex items-center gap-1.5 2xl:gap-2.5 shrink-0">
            {/* 1. This or That (Compact VS Icon Button with gold accent) */}
            <Link
              href="/this-or-that"
              prefetch={true}
              title="This or That (Cinema Showdown)"
              aria-label="This or That (Cinema Showdown)"
              className={`w-8 h-8 xl:w-8.5 xl:h-8.5 rounded-lg border flex items-center justify-center transition-all duration-200 cursor-pointer ${
                pathname === "/this-or-that"
                  ? "bg-[#C5A46D] text-[#09090B] border-[#C5A46D] shadow-[0_0_12px_rgba(197,164,109,0.3)]"
                  : "bg-[#17171B]/70 border-white/8 hover:border-[#C5A46D]/50 text-[#C5A46D] hover:bg-[#17171B]"
              }`}
            >
              <span className="font-cinzel font-black text-[11px] xl:text-xs tracking-tight leading-none select-none">
                VS
              </span>
            </Link>

            {/* 2. Watchlist (With count badge) */}
            <Link
              href="/watchlist"
              prefetch={true}
              title={`Watchlist & Library (${watchlistCount} titles)`}
              aria-label={`Watchlist & Library (${watchlistCount} titles)`}
              className={`relative w-8 h-8 xl:w-8.5 xl:h-8.5 rounded-lg border flex items-center justify-center transition-all duration-200 cursor-pointer ${
                pathname === "/watchlist"
                  ? "bg-[#C5A46D]/20 border-[#C5A46D] text-[#C5A46D]"
                  : "bg-[#17171B]/70 border-white/8 hover:border-[#C5A46D]/40 text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              <Bookmark className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
              {watchlistCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] h-3.5 xl:min-w-[16px] xl:h-4 px-1 rounded-full bg-[#C5A46D] text-[#09090B] font-mono text-[8.5px] xl:text-[9px] font-bold flex items-center justify-center shadow-md">
                  {watchlistCount}
                </span>
              )}
            </Link>

            {/* 3. Auth / Profile (Curator Account or Sign In trigger) */}
            {isHydrated && currentUser ? (
              <div className="flex items-center gap-1">
                <Link
                  href="/profile"
                  prefetch={true}
                  title={`Curator Profile (@${currentUser.username || userProfile.username})`}
                  aria-label={`Curator Profile (@${currentUser.username || userProfile.username})`}
                  className={`relative flex items-center justify-center gap-1.5 rounded-lg border transition-all duration-200 cursor-pointer ${
                    pathname.startsWith("/profile")
                      ? "bg-[#C5A46D]/20 border-[#C5A46D] text-[#EDEAE3] shadow-[0_0_12px_rgba(197,164,109,0.15)]"
                      : "bg-[#17171B]/70 border-white/8 hover:border-[#C5A46D]/40 text-[#EDEAE3]/80 hover:text-[#EDEAE3]"
                  } w-8 h-8 xl:w-auto xl:pl-1.5 xl:pr-2.5 xl:py-1`}
                >
                  <div className="relative w-5.5 h-5.5 xl:w-6 xl:h-6 rounded-full bg-gradient-to-br from-[#222228] to-[#141418] border border-[#C5A46D]/70 flex items-center justify-center text-[10.5px] xl:text-[11px] font-cinzel font-bold text-[#C5A46D] shrink-0">
                    {currentUser.username
                      ? currentUser.username.charAt(0).toUpperCase()
                      : "C"}
                    <span className="absolute -bottom-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-emerald-500 border border-[#09090B]" />
                  </div>
                  <span className="text-xs font-semibold max-w-[80px] truncate hidden xl:inline">
                    {currentUser.username || "Profile"}
                  </span>
                </Link>

                <button
                  onClick={logout}
                  title="Sign Out"
                  aria-label="Sign Out"
                  className="p-1.5 rounded-lg border border-white/8 bg-[#17171B]/70 hover:bg-[#722D35]/30 hover:border-[#722D35] text-[#77777F] hover:text-[#EDEAE3] transition-colors cursor-pointer hidden sm:flex items-center justify-center"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : isAuthLoading && !isHydrated ? (
              <div className="w-16 h-7 rounded-lg bg-white/5 animate-pulse" />
            ) : (
              <button
                onClick={() => openAuth("signin")}
                className="px-2.5 py-1.5 rounded-lg border border-[#C5A46D]/40 bg-[#17171B]/80 hover:bg-[#C5A46D] text-[#C5A46D] hover:text-[#09090B] text-[11px] xl:text-xs font-semibold tracking-wide transition-all duration-200 cursor-pointer shadow-sm hover:shadow-[0_0_12px_rgba(197,164,109,0.25)]"
              >
                Sign In
              </button>
            )}

            {/* 4. Global Search Trigger */}
            <button
              onClick={openSearch}
              className="w-8 h-8 xl:w-8.5 xl:h-8.5 rounded-lg border border-white/8 bg-[#17171B]/70 hover:bg-[#17171B] hover:border-[#C5A46D]/40 text-[#77777F] hover:text-[#EDEAE3] flex items-center justify-center transition-all duration-200 cursor-pointer"
              title="Search cinema (Ctrl + K)"
              aria-label="Search cinema"
            >
              <Search className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#C5A46D]" />
            </button>

            {/* 5. Notifications Trigger */}
            <button
              onClick={openNotifications}
              className="relative w-8 h-8 xl:w-8.5 xl:h-8.5 rounded-lg border border-white/8 bg-[#17171B]/70 hover:bg-[#17171B] hover:border-[#C5A46D]/40 text-[#77777F] hover:text-[#EDEAE3] flex items-center justify-center transition-colors cursor-pointer"
              title="Notifications"
              aria-label="Notifications"
            >
              <Bell className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] h-3.5 xl:min-w-[16px] xl:h-4 px-1 rounded-full bg-[#C5A46D] text-[#09090B] font-mono text-[8.5px] xl:text-[9px] font-bold flex items-center justify-center shadow-md animate-pulse">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            {/* 6. Quick Theme Switcher Trigger & Dropdown */}
            <div className="relative">
              <button
                onClick={() => setThemeDropdownOpen(!themeDropdownOpen)}
                className="w-8 h-8 xl:w-8.5 xl:h-8.5 rounded-lg border border-white/8 bg-[#17171B]/70 hover:bg-[#17171B] hover:border-[#C5A46D]/40 text-[#77777F] hover:text-[#EDEAE3] flex items-center justify-center transition-colors cursor-pointer"
                title={`Application Theme (${currentTheme.replace('-', ' ')})`}
                aria-label="Change Application Theme"
              >
                <Palette className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#92979E]" />
              </button>

              {themeDropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setThemeDropdownOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="absolute right-0 mt-2 w-48 rounded-xl bg-[#141418] border border-white/10 shadow-2xl z-50 p-1.5 space-y-1 animate-fade-in text-xs">
                    <div className="px-2.5 py-1 text-[10px] uppercase font-mono tracking-wider text-[#77777F]">
                      Theme Switcher
                    </div>
                    {[
                      { id: "obsidian", label: "Obsidian", dot: "#A62633" },
                      { id: "gunmetal", label: "Gunmetal", dot: "#6E7785" },
                      { id: "darkroom", label: "Darkroom", dot: "#8A2430" },
                    ].map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          setTheme(t.id as CinnoirTheme);
                          setThemeDropdownOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer text-left ${
                          currentTheme === t.id
                            ? "bg-[#C5A46D]/15 text-[#C5A46D] font-semibold"
                            : "text-[#EDEAE3]/80 hover:text-[#EDEAE3] hover:bg-white/5"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span
                            className="w-3 h-3 rounded-full border border-white/20 inline-block shadow-sm"
                            style={{ backgroundColor: t.dot }}
                          />
                          <span>{t.label}</span>
                        </span>
                        {currentTheme === t.id && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
                        )}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* 7. Settings Modal Trigger */}
            <button
              onClick={openSettings}
              className="w-8 h-8 xl:w-8.5 xl:h-8.5 rounded-lg border border-white/8 bg-[#17171B]/70 hover:bg-[#17171B] hover:border-[#C5A46D]/40 text-[#77777F] hover:text-[#EDEAE3] flex items-center justify-center transition-colors cursor-pointer"
              title="Preferences & Settings"
              aria-label="Preferences & Settings"
            >
              <Settings className="w-3.5 h-3.5 xl:w-4 xl:h-4" />
            </button>
          </div>

          {/* MOBILE RIGHT CONTROLS (<1024px): Clean native header actions (no boxed borders) */}
          <div className="flex lg:hidden items-center gap-1">
            <button
              onClick={openSearch}
              className="w-9 h-9 rounded-lg text-[#92979E] hover:text-[#E4E5E7] flex items-center justify-center cursor-pointer active:scale-95 transition-all"
              aria-label="Search cinema"
            >
              <Search className="w-[18px] h-[18px]" />
            </button>

            <button
              onClick={openNotifications}
              className="relative w-9 h-9 rounded-lg text-[#92979E] hover:text-[#E4E5E7] flex items-center justify-center cursor-pointer active:scale-95 transition-all"
              aria-label="Notifications"
            >
              <Bell className="w-[18px] h-[18px]" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#A62633]" />
              )}
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-9 h-9 rounded-lg text-[#E4E5E7] flex items-center justify-center cursor-pointer active:scale-95 transition-all"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5 text-[#E4E5E7]" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* MOBILE FULL-SCREEN GROUPED NAVIGATION SHEET */}
        {mobileMenuOpen && (
          <div
            className="lg:hidden fixed inset-x-0 top-14 sm:top-16 bottom-0 bg-[#08090A]/98 backdrop-blur-md px-5 pt-4 pb-28 overflow-y-auto z-50 space-y-6 animate-fade-in"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation Menu"
          >
            {/* Group 1: Discover */}
            <div className="space-y-1.5">
              <div className="px-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#92979E]">
                Discover
              </div>
              <div className="divide-y divide-[#24272B]/60 border-y border-[#24272B]/60">
                {[
                  { href: "/discover", label: "Discover", icon: Compass },
                  { href: "/find-my-type", label: "Find My Type", icon: Sparkles },
                  { href: "/moods", label: "Moods", icon: Flame },
                  { href: "/this-or-that", label: "This or That", icon: Swords },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center justify-between py-3 px-2 text-sm transition-colors ${
                        active ? "text-[#E4E5E7] font-semibold" : "text-[#92979E] hover:text-[#E4E5E7]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 ${active ? "text-[#A62633]" : "text-[#92979E]"}`} />
                        <span>{item.label}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 opacity-40" />
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Group 2: Your Cinema */}
            <div className="space-y-1.5">
              <div className="px-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#92979E]">
                Your Cinema
              </div>
              <div className="divide-y divide-[#24272B]/60 border-y border-[#24272B]/60">
                {[
                  { href: "/noirtracker", label: "NOIRTRACKER", icon: Tv },
                  { href: "/taste-analysis", label: "Taste DNA", icon: Dna },
                  { href: "/collections", label: "Collections", icon: FolderKanban },
                  { href: "/calendar", label: "Release Calendar", icon: Calendar },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center justify-between py-3 px-2 text-sm transition-colors ${
                        active ? "text-[#E4E5E7] font-semibold" : "text-[#92979E] hover:text-[#E4E5E7]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 ${active ? "text-[#A62633]" : "text-[#92979E]"}`} />
                        <span>{item.label}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 opacity-40" />
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Group 3: Community */}
            <div className="space-y-1.5">
              <div className="px-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#92979E]">
                Community
              </div>
              <div className="divide-y divide-[#24272B]/60 border-y border-[#24272B]/60">
                {[
                  { href: "/friends", label: "Friends", icon: Users },
                  { href: "/news", label: "Cinema News", icon: Newspaper },
                  ...(isDoomsdayActive
                    ? [{ href: "/road-to-doomsday", label: "Road to Doomsday", icon: Sparkles }]
                    : []),
                ].map((item) => {
                  const Icon = item.icon;
                  const active = pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center justify-between py-3 px-2 text-sm transition-colors ${
                        active ? "text-[#E4E5E7] font-semibold" : "text-[#92979E] hover:text-[#E4E5E7]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 ${active ? "text-[#A62633]" : "text-[#92979E]"}`} />
                        <span>{item.label}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 opacity-40" />
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Group 4: Account */}
            <div className="space-y-1.5">
              <div className="px-2 text-[10px] font-mono uppercase tracking-[0.2em] text-[#92979E]">
                Account
              </div>
              <div className="divide-y divide-[#24272B]/60 border-y border-[#24272B]/60">
                {currentUser ? (
                  <Link
                    href="/profile"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between py-3 px-2 text-sm text-[#E4E5E7]"
                  >
                    <span className="flex items-center gap-3">
                      <User className="w-4 h-4 text-[#92979E]" />
                      <span>Profile (@{currentUser.username || "curator"})</span>
                    </span>
                    <ChevronRight className="w-4 h-4 opacity-40" />
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openAuth("signin");
                    }}
                    className="w-full flex items-center justify-between py-3 px-2 text-sm text-[#E4E5E7] cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <User className="w-4 h-4 text-[#A62633]" />
                      <span className="font-semibold">Sign In</span>
                    </span>
                    <ChevronRight className="w-4 h-4 opacity-40" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openSettings();
                  }}
                  className="w-full flex items-center justify-between py-3 px-2 text-sm text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Settings className="w-4 h-4" />
                    <span>Settings</span>
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-40" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openNotifications();
                  }}
                  className="w-full flex items-center justify-between py-3 px-2 text-sm text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Bell className="w-4 h-4" />
                    <span>Notifications {unreadNotificationsCount > 0 ? `(${unreadNotificationsCount})` : ""}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-40" />
                </button>

                {currentUser && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center justify-between py-3 px-2 text-sm text-[#A62633] cursor-pointer"
                  >
                    <span className="flex items-center gap-3">
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* STICKY MOBILE BOTTOM NAVIGATION BAR (<1024px): Home, Discover, NOIRTRACKER, Watchlist, Profile */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#07080A]/88 backdrop-blur-xl border-t border-white/[0.07] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-14 max-w-lg mx-auto">
          <Link
            href="/"
            className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
              pathname === "/" ? "text-[#E4E5E7]" : "text-[#92979E] hover:text-[#E4E5E7]"
            }`}
          >
            {pathname === "/" && (
              <span className="absolute top-0 inset-x-4 h-[2px] bg-[#A62633]" />
            )}
            <Home className="w-4 h-4" />
            <span>Home</span>
          </Link>

          <Link
            href="/discover"
            className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
              pathname.startsWith("/discover") ? "text-[#E4E5E7]" : "text-[#92979E] hover:text-[#E4E5E7]"
            }`}
          >
            {pathname.startsWith("/discover") && (
              <span className="absolute top-0 inset-x-4 h-[2px] bg-[#A62633]" />
            )}
            <Compass className="w-4 h-4" />
            <span>Discover</span>
          </Link>

          <Link
            href="/noirtracker"
            className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
              pathname.startsWith("/noirtracker") ? "text-[#E4E5E7]" : "text-[#92979E] hover:text-[#E4E5E7]"
            }`}
          >
            {pathname.startsWith("/noirtracker") && (
              <span className="absolute top-0 inset-x-4 h-[2px] bg-[#A62633]" />
            )}
            <Tv className="w-4 h-4" />
            <span>Tracker</span>
          </Link>

          <Link
            href="/watchlist"
            className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
              pathname.startsWith("/watchlist") ? "text-[#E4E5E7]" : "text-[#92979E] hover:text-[#E4E5E7]"
            }`}
          >
            {pathname.startsWith("/watchlist") && (
              <span className="absolute top-0 inset-x-4 h-[2px] bg-[#A62633]" />
            )}
            <div className="relative">
              <Bookmark className="w-4 h-4" />
              {watchlistCount > 0 && (
                <span className="absolute -top-1 -right-2 min-w-[14px] h-3.5 px-1 rounded-full bg-[#791B24] text-[#E4E5E7] font-mono text-[8px] font-bold flex items-center justify-center">
                  {watchlistCount > 99 ? "99+" : watchlistCount}
                </span>
              )}
            </div>
            <span>Watchlist</span>
          </Link>

          {isHydrated && currentUser ? (
            <Link
              href="/profile"
              className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors ${
                pathname.startsWith("/profile") ? "text-[#E4E5E7]" : "text-[#92979E] hover:text-[#E4E5E7]"
              }`}
            >
              {pathname.startsWith("/profile") && (
                <span className="absolute top-0 inset-x-4 h-[2px] bg-[#A62633]" />
              )}
              <User className="w-4 h-4" />
              <span>Profile</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openAuth("signin")}
              className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#77777F] hover:text-[#EDEAE3] transition-colors cursor-pointer"
            >
              <User className="w-4.5 h-4.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
