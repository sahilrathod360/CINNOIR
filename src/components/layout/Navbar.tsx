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
  Sun,
  Moon,
  Palette,
  Home,
  Compass,
  Sparkles,
  User,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";
import { CinnoirTheme } from "@/types";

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
  const isDoomsdayActive = isHydrated && Date.now() <= new Date("2026-12-17T23:59:59+05:30").getTime();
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
    setMobileMenuOpen(false);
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

  // Close mobile drawer on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  // Center desktop navigation links (core CINNOIR experience)
  const centerNavLinks = [
    { href: "/", label: "Home" },
    { href: "/discover", label: "Discover" },
    { href: "/noirtracker", label: "NOIRTRACKER", isLive: true },
    { href: "/find-my-type", label: "Find My Type" },
    { href: "/news", label: "News" },
    { href: "/calendar", label: "Calendar" },
  ];

  // Compact secondary group inside "More" dropdown
  const ecosystemLinks = [
    { href: "/taste-analysis", label: "Taste DNA" },
    { href: "/collections", label: "Collections" },
    { href: "/friends", label: "Friends" },
    { href: "/moods", label: "Moods" },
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

      <header
        className={`sticky top-0 z-40 w-full transition-colors duration-200 ${
          isScrolled
            ? "bg-[#09090B]/96 border-b border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.6)]"
            : "bg-[#09090B]/85 border-b border-white/5"
        }`}
      >
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-4 xl:px-5 2xl:px-8 h-14 sm:h-16 lg:h-18 flex items-center justify-between gap-2 sm:gap-3 lg:gap-3 xl:gap-3 2xl:gap-6">
          {/* LEFT: Logo & Brand Wordmark */}
          <Link href="/" className="group flex items-center gap-2 sm:gap-2.5 shrink-0">
            <div className="w-8 h-8 sm:w-8.5 sm:h-8.5 rounded-lg bg-gradient-to-br from-[#17171B] to-[#09090B] border border-[#C5A46D]/40 flex items-center justify-center shadow-[0_0_15px_rgba(197,164,109,0.15)] group-hover:border-[#C5A46D] transition-colors">
              <span className="font-cinzel text-base sm:text-lg font-bold text-[#C5A46D]">C</span>
            </div>
            <div className="flex flex-col">
              <span className="font-cinzel text-lg sm:text-xl 2xl:text-2xl font-bold tracking-[0.16em] text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors leading-none">
                CINNOIR
              </span>
              <span className="text-[7.5px] xl:text-[8px] uppercase tracking-[0.25em] text-[#77777F] font-medium hidden sm:block mt-0.5">
                Cinema Noir
              </span>
            </div>
          </Link>

          {/* CENTER: Desktop Navigation (Single-row, fits cleanly at >= 1024px & 1280px) */}
          <nav className="hidden lg:flex items-center gap-0.5 xl:gap-1 2xl:gap-1.5 shrink min-w-0" aria-label="Main Navigation">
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
                  className={`group relative px-2.5 py-1.5 xl:px-3 xl:py-1.5 2xl:px-3.5 2xl:py-2 rounded-lg text-[11.5px] xl:text-[12px] 2xl:text-[13px] tracking-normal 2xl:tracking-wide whitespace-nowrap transition-all duration-200 flex items-center gap-1.5 hover:-translate-y-0.5 ${
                    isActive
                      ? "text-[#C5A46D] font-semibold bg-[#17171B]/95 border border-[#C5A46D]/40 shadow-[0_0_16px_rgba(197,164,109,0.18)]"
                      : "text-[#EDEAE3]/75 hover:text-[#EDEAE3] hover:bg-white/[0.06] border border-transparent hover:border-white/10"
                  }`}
                >
                  <span>{link.label}</span>
                  {link.isLive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D] animate-pulse" />
                  )}
                  <span
                    className={`pointer-events-none absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-gradient-to-r from-transparent via-[#C5A46D] to-transparent transition-opacity duration-200 ${
                      isActive ? "opacity-100" : "opacity-0 group-hover:opacity-60"
                    }`}
                  />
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
                className={`px-2 py-1.5 xl:px-2.5 rounded-lg text-[11.5px] xl:text-[12px] whitespace-nowrap transition-all duration-200 flex items-center gap-1 cursor-pointer ${
                  ecosystemLinks.some((e) => pathname.startsWith(e.href.split("?")[0]))
                    ? "text-[#C5A46D] font-semibold bg-[#17171B]/90 border border-[#C5A46D]/30"
                    : "text-[#EDEAE3]/75 hover:text-[#EDEAE3] hover:bg-white/[0.04]"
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
                  <div className="absolute right-0 mt-2 w-52 rounded-2xl bg-[#17171B] border border-white/15 shadow-2xl p-2 z-50 space-y-0.5">
                    {ecosystemLinks.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setExploreDropdownOpen(false)}
                        className="block px-3 py-2 rounded-xl text-xs text-[#EDEAE3]/85 hover:text-[#C5A46D] hover:bg-white/5 transition-colors"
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
                {currentTheme === "cinnoir-light" ? (
                  <Sun className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#8B6B32]" />
                ) : currentTheme === "cinema" || currentTheme === "midnight" ? (
                  <Moon className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#D6A85C]" />
                ) : currentTheme === "oled-black" ? (
                  <Palette className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#D4AF37]" />
                ) : (
                  <Palette className="w-3.5 h-3.5 xl:w-4 xl:h-4 text-[#C5A46D]" />
                )}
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
                      { id: "cinnoir-dark", label: "CINNOIR Dark", dot: "#09090B" },
                      { id: "oled-black", label: "AMOLED Black", dot: "#000000" },
                      { id: "cinnoir-light", label: "CINNOIR Light", dot: "#F7F4EC" },
                      { id: "cinema", label: "Cinema", dot: "#8E2936" },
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

          {/* MOBILE RIGHT CONTROLS (<1024px): Search, Notifications, Hamburger */}
          <div className="flex lg:hidden items-center gap-1.5 sm:gap-2">
            <button
              onClick={openSearch}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-white/8 bg-[#17171B] text-[#C5A46D] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              aria-label="Search cinema"
            >
              <Search className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </button>

            <button
              onClick={openNotifications}
              className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-white/8 bg-[#17171B] text-[#EDEAE3] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[15px] h-3.5 px-1 rounded-full bg-[#C5A46D] text-[#09090B] font-mono text-[8px] font-bold flex items-center justify-center">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-lg border border-white/8 bg-[#17171B] text-[#EDEAE3] flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5 text-[#C5A46D]" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* MOBILE SLIDE-OUT DRAWER MENU (Compact 2-Column Hub) */}
        {mobileMenuOpen && (
          <div
            className="lg:hidden border-t border-white/10 bg-[#09090B] px-4 py-4 space-y-4 max-h-[82vh] overflow-y-auto z-40 relative shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation Menu"
          >
            {/* Mobile Auth / Profile Card */}
            {currentUser ? (
              <div className="flex items-center gap-2">
                <Link
                  href="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex-1 min-w-0 p-3 rounded-xl bg-[#17171B] border border-[#C5A46D]/30 hover:border-[#C5A46D] flex items-center justify-between transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="relative w-9 h-9 rounded-full bg-[#C5A46D]/20 border border-[#C5A46D] flex items-center justify-center font-cinzel text-sm font-bold text-[#C5A46D] shrink-0">
                      {currentUser.username
                        ? currentUser.username.charAt(0).toUpperCase()
                        : "C"}
                      <span className="absolute bottom-0 right-0 w-2 h-2 rounded-full bg-emerald-500 border border-[#09090B]" />
                    </div>
                    <div className="min-w-0">
                      <span className="font-semibold text-sm text-[#EDEAE3] block truncate">
                        {currentUser.displayName || currentUser.username || "Curator"}
                      </span>
                      <span className="text-[11px] text-[#C5A46D] font-mono block truncate">
                        @{currentUser.username || "curator"}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#C5A46D] shrink-0" />
                </Link>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    logout();
                  }}
                  aria-label="Sign Out"
                  className="p-3 rounded-xl bg-[#722D35]/20 hover:bg-[#722D35]/40 border border-[#722D35]/40 text-[#DFCA9F] flex items-center justify-center cursor-pointer shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-[#17171B] border border-[#C5A46D]/40 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="font-cinzel text-sm font-bold text-[#EDEAE3] block">
                    Cinema Curator
                  </span>
                  <span className="text-[11px] text-[#77777F] block truncate">
                    Sign in to sync ratings & watchlist
                  </span>
                </div>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openAuth("signin");
                  }}
                  className="px-3.5 py-2 rounded-lg bg-[#C5A46D] text-[#09090B] font-semibold text-xs tracking-wide cursor-pointer shrink-0"
                >
                  Sign In
                </button>
              </div>
            )}

            {/* Compact 2-Column Mobile Links */}
            <nav className="grid grid-cols-2 gap-2" aria-label="Mobile Menu Links">
              {mobileNavLinks.map((link) => {
                const isActive =
                  link.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(link.href);

                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-colors border ${
                      isActive
                        ? "bg-[#C5A46D] text-[#09090B] border-[#C5A46D] font-semibold"
                        : "bg-[#17171B]/80 border-white/8 text-[#EDEAE3]/85 hover:text-[#EDEAE3]"
                    }`}
                  >
                    <span className="truncate flex items-center gap-1.5">
                      {link.isVs && (
                        <span className="px-1 py-0.5 rounded bg-[#C5A46D]/20 text-[#C5A46D] font-cinzel font-bold text-[9px]">
                          VS
                        </span>
                      )}
                      <span className="truncate">{link.label}</span>
                    </span>
                    {link.isLive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D] shrink-0" />
                    )}
                    {typeof link.count === "number" && link.count > 0 && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono shrink-0 ${
                          isActive
                            ? "bg-[#09090B] text-[#C5A46D]"
                            : "bg-[#09090B] text-[#C5A46D] border border-[#C5A46D]/30"
                        }`}
                      >
                        {link.count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Preferences & Quick Actions */}
            <div className="pt-2 border-t border-white/8 grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  openSettings();
                }}
                className="p-2.5 rounded-xl bg-[#17171B] border border-white/8 text-xs text-[#EDEAE3] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Settings className="w-4 h-4 text-[#C5A46D]" />
                <span>Preferences</span>
              </button>

              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  openNotifications();
                }}
                className="p-2.5 rounded-xl bg-[#17171B] border border-white/8 text-xs text-[#EDEAE3] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Bell className="w-4 h-4 text-[#C5A46D]" />
                <span>Alerts ({unreadNotificationsCount})</span>
              </button>
            </div>

            {/* Mobile Theme Selection Row */}
            <div>
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F] mb-1.5 block">
                Theme
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { id: "cinnoir-dark", label: "Dark" },
                  { id: "cinnoir-light", label: "Light" },
                  { id: "cinema", label: "Cinema" },
                  { id: "oled-black", label: "OLED" },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTheme(t.id as CinnoirTheme)}
                    className={`py-2 px-1 rounded-lg border text-center text-[11px] font-medium transition-colors cursor-pointer ${
                      currentTheme === t.id
                        ? "bg-[#C5A46D] text-[#09090B] border-[#C5A46D] font-bold"
                        : "bg-[#17171B] border-white/8 text-[#77777F]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* STICKY MOBILE BOTTOM NAVIGATION BAR (<1024px) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#09090B]/96 border-t border-white/10 pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-15 max-w-lg mx-auto">
          <Link
            href="/"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              pathname === "/" ? "text-[#C5A46D]" : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            <Home className="w-4.5 h-4.5" />
            <span>Home</span>
          </Link>

          <Link
            href="/discover"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              pathname.startsWith("/discover") ? "text-[#C5A46D]" : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            <Compass className="w-4.5 h-4.5" />
            <span>Discover</span>
          </Link>

          <Link
            href="/find-my-type"
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              pathname.startsWith("/find-my-type") ? "text-[#C5A46D]" : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            <Sparkles className="w-4.5 h-4.5" />
            <span>For You</span>
          </Link>

          <Link
            href="/watchlist"
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
              pathname.startsWith("/watchlist") ? "text-[#C5A46D]" : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            <div className="relative">
              <Bookmark className="w-4.5 h-4.5" />
              {watchlistCount > 0 && (
                <span className="absolute -top-1 -right-2 min-w-[14px] h-3.5 px-1 rounded-full bg-[#C5A46D] text-[#09090B] font-mono text-[8px] font-bold flex items-center justify-center">
                  {watchlistCount > 99 ? "99+" : watchlistCount}
                </span>
              )}
            </div>
            <span>Watchlist</span>
          </Link>

          {isHydrated && currentUser ? (
            <Link
              href="/profile"
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                pathname.startsWith("/profile") ? "text-[#C5A46D]" : "text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              <User className="w-4.5 h-4.5" />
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
