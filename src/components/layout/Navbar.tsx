"use client";

import { useState, useEffect, useRef } from "react";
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
  Check,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";
import { CinnoirTheme } from "@/types";
import CinnoirWordmark from "@/components/brand/CinnoirWordmark";

const THEMES: Array<{ id: CinnoirTheme; label: string; dot: string }> = [
  { id: "obsidian", label: "Obsidian", dot: "#A62633" },
  { id: "gunmetal", label: "Gunmetal", dot: "#6E7785" },
  { id: "darkroom", label: "Darkroom", dot: "#8A2430" },
];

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
  const [exploreDropdownOpen, setExploreDropdownOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const exploreMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    const handleScroll = () => {
      const scrolled = window.scrollY > 18;
      setIsScrolled((prev) => (prev === scrolled ? prev : scrolled));
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close menus on route change
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setMobileMenuOpen(false);
      setExploreDropdownOpen(false);
      setAccountMenuOpen(false);
    });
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

  // Escape & outside-click dismissal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        setExploreDropdownOpen(false);
        setAccountMenuOpen(false);
      }
    };
    const handlePointerDown = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
      if (exploreMenuRef.current && !exploreMenuRef.current.contains(e.target as Node)) {
        setExploreDropdownOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("mousedown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("mousedown", handlePointerDown);
    };
  }, []);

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
  const currentTheme = userSettings?.appearance?.theme || "obsidian";

  const avatarUrl = userProfile?.avatarUrl || currentUser?.avatarUrl || "";
  const initials = (
    userProfile?.displayName ||
    currentUser?.displayName ||
    currentUser?.username ||
    "C"
  )
    .trim()
    .charAt(0)
    .toUpperCase();

  const primaryNavLinks = [
    { href: "/", label: "Home" },
    { href: "/discover", label: "Discover" },
    { href: "/find-my-type", label: "Find My Type" },
    { href: "/noirtracker", label: "NOIRTRACKER" },
  ];

  const ecosystemLinks = [
    { href: "/this-or-that", label: "This or That", icon: Swords },
    { href: "/moods", label: "Moods", icon: Flame },
    { href: "/taste-analysis", label: "Taste DNA", icon: Dna },
    { href: "/calendar", label: "Release Calendar", icon: Calendar },
    { href: "/collections", label: "Collections", icon: FolderKanban },
    { href: "/friends", label: "Friends", icon: Users },
    { href: "/news", label: "Cinema News", icon: Newspaper },
    ...(isDoomsdayActive
      ? [{ href: "/road-to-doomsday", label: "Road to Doomsday", icon: Sparkles }]
      : []),
  ];

  const isMoreActive = ecosystemLinks.some((e) => pathname.startsWith(e.href.split("?")[0]));

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isScrolled
            ? "bg-[#07080A]/92 backdrop-blur-xl border-b border-white/[0.08] shadow-[0_10px_32px_rgba(0,0,0,0.45)]"
            : "bg-[#07080A]/45 backdrop-blur-md border-b border-transparent"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
          {/* LEFT: CINNOIR Brand Wordmark */}
          <Link href="/" className="group flex items-center shrink-0" aria-label="CINNOIR Home">
            <CinnoirWordmark size="md" />
          </Link>

          {/* CENTRE: Primary Desktop Navigation (Clean, borderless, animated indicator) */}
          <nav
            className="hidden lg:flex items-center gap-1 xl:gap-2 min-w-0"
            aria-label="Main Navigation"
          >
            {primaryNavLinks.map((link) => {
              const isActive =
                link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  prefetch={true}
                  className={`relative px-3.5 py-2 text-[13.5px] tracking-[-0.01em] whitespace-nowrap transition-colors duration-150 ${
                    isActive
                      ? "text-[#F2EFE9] font-semibold"
                      : "text-[#969BA3] hover:text-[#F2EFE9]"
                  }`}
                >
                  <span>{link.label}</span>
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-3.5 -bottom-[1px] h-[2px] rounded-full bg-[var(--accent)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isActive ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0"
                    }`}
                  />
                </Link>
              );
            })}

            {/* More Menu */}
            <div className="relative" ref={exploreMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setExploreDropdownOpen((prev) => !prev);
                  setAccountMenuOpen(false);
                }}
                aria-expanded={exploreDropdownOpen}
                aria-haspopup="menu"
                aria-label="More CINNOIR destinations"
                className={`relative px-3.5 py-2 text-[13.5px] tracking-[-0.01em] whitespace-nowrap inline-flex items-center gap-1 transition-colors duration-150 cursor-pointer ${
                  isMoreActive || exploreDropdownOpen
                    ? "text-[#F2EFE9] font-semibold"
                    : "text-[#969BA3] hover:text-[#F2EFE9]"
                }`}
              >
                <span>More</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    exploreDropdownOpen ? "rotate-180" : ""
                  }`}
                />
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-3.5 -bottom-[1px] h-[2px] rounded-full bg-[var(--accent)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isMoreActive ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0"
                  }`}
                />
              </button>

              {exploreDropdownOpen && (
                <div
                  role="menu"
                  className="cinnoir-menu-in absolute left-0 mt-2 w-56 rounded-2xl bg-[#101216]/95 backdrop-blur-xl ring-1 ring-white/[0.1] shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-1.5 z-50"
                >
                  {ecosystemLinks.map((item) => {
                    const Icon = item.icon;
                    const active = pathname.startsWith(item.href.split("?")[0]);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        role="menuitem"
                        onClick={() => setExploreDropdownOpen(false)}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] transition-colors duration-150 ${
                          active
                            ? "bg-white/[0.08] text-[#F2EFE9] font-medium"
                            : "text-[#969BA3] hover:text-[#F2EFE9] hover:bg-white/[0.06]"
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0 opacity-80" strokeWidth={1.75} />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          {/* RIGHT: Utility Controls (Borderless icons + Circular Avatar ONLY) */}
          <div className="hidden lg:flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={openSearch}
              className="w-9 h-9 rounded-full text-[#969BA3] hover:text-[#F2EFE9] hover:bg-white/[0.07] flex items-center justify-center transition-all duration-150 cursor-pointer"
              title="Search cinema (Ctrl+K)"
              aria-label="Search cinema"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </button>

            <Link
              href="/watchlist"
              prefetch={true}
              title={`Watchlist (${watchlistCount})`}
              aria-label={`Watchlist (${watchlistCount} titles)`}
              className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-all duration-150 ${
                pathname.startsWith("/watchlist")
                  ? "text-[#F2EFE9] bg-white/[0.1]"
                  : "text-[#969BA3] hover:text-[#F2EFE9] hover:bg-white/[0.07]"
              }`}
            >
              <Bookmark className="w-[18px] h-[18px]" strokeWidth={1.75} />
              {watchlistCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--accent)] text-white text-[9px] font-semibold flex items-center justify-center tabular-nums leading-none">
                  {watchlistCount > 99 ? "99+" : watchlistCount}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={openNotifications}
              className="relative w-9 h-9 rounded-full text-[#969BA3] hover:text-[#F2EFE9] hover:bg-white/[0.07] flex items-center justify-center transition-all duration-150 cursor-pointer"
              title="Notifications"
              aria-label={`Notifications${unreadNotificationsCount > 0 ? ` (${unreadNotificationsCount} unread)` : ""}`}
            >
              <Bell className="w-[18px] h-[18px]" strokeWidth={1.75} />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-1 right-1 min-w-[15px] h-[15px] px-1 rounded-full bg-[var(--accent)] text-white text-[9px] font-semibold flex items-center justify-center tabular-nums leading-none">
                  {unreadNotificationsCount > 99 ? "99+" : unreadNotificationsCount}
                </span>
              )}
            </button>

            <div className="w-px h-4 bg-white/[0.08] mx-1" aria-hidden="true" />

            {/* Profile Avatar ONLY (No username, display name, or standalone logout button) */}
            {isHydrated && currentUser ? (
              <div className="relative" ref={accountMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen((prev) => !prev);
                    setExploreDropdownOpen(false);
                  }}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  aria-label="Account menu"
                  title="Account menu"
                  className={`relative w-[34px] h-[34px] rounded-full overflow-hidden ring-1 transition-all duration-200 hover:scale-[1.04] cursor-pointer flex items-center justify-center bg-[#16191E] text-[#F2EFE9] text-xs font-semibold ${
                    accountMenuOpen || pathname.startsWith("/profile")
                      ? "ring-white/45"
                      : "ring-white/15 hover:ring-white/35"
                  }`}
                >
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={avatarUrl}
                      alt="Profile"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-cinzel text-[13px] font-bold">{initials}</span>
                  )}
                </button>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    className="cinnoir-menu-in absolute right-0 mt-2.5 w-64 rounded-2xl bg-[#101216]/95 backdrop-blur-xl ring-1 ring-white/[0.1] shadow-[0_24px_60px_rgba(0,0,0,0.85)] p-2 z-50 space-y-1.5"
                  >
                    {/* Account Identity Header inside Dropdown */}
                    <div className="flex items-center gap-3 px-2.5 py-2 border-b border-white/[0.07]">
                      <div className="w-9 h-9 rounded-full overflow-hidden ring-1 ring-white/15 bg-[#16191E] flex items-center justify-center text-xs font-cinzel font-bold text-[#F2EFE9] shrink-0">
                        {avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={avatarUrl}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          initials
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[#F2EFE9] truncate">
                          {userProfile?.displayName ||
                            currentUser.displayName ||
                            currentUser.username ||
                            "CINNOIR Member"}
                        </div>
                        {currentUser.username && (
                          <div className="text-[11px] text-[#969BA3] truncate">
                            @{currentUser.username}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-0.5">
                      <Link
                        href="/profile"
                        role="menuitem"
                        onClick={() => setAccountMenuOpen(false)}
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] text-[#F2EFE9]/90 hover:text-white hover:bg-white/[0.06] transition-colors"
                      >
                        <User className="w-4 h-4 text-[#969BA3]" strokeWidth={1.75} />
                        <span>View Profile</span>
                      </Link>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          openSettings();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] text-[#F2EFE9]/90 hover:text-white hover:bg-white/[0.06] transition-colors text-left cursor-pointer"
                      >
                        <Settings className="w-4 h-4 text-[#969BA3]" strokeWidth={1.75} />
                        <span>Account &amp; Privacy Settings</span>
                      </button>
                    </div>

                    {/* Inline Theme Selector */}
                    <div className="pt-1.5 border-t border-white/[0.07] px-2.5 py-1.5 space-y-1.5">
                      <div className="text-[11px] font-medium text-[#969BA3]">Appearance</div>
                      <div className="grid grid-cols-3 gap-1">
                        {THEMES.map((t) => {
                          const active = currentTheme === t.id;
                          return (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setTheme(t.id)}
                              className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                                active
                                  ? "bg-white/[0.12] text-[#F2EFE9]"
                                  : "text-[#969BA3] hover:text-[#F2EFE9] hover:bg-white/[0.05]"
                              }`}
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: t.dot }}
                              />
                              <span className="truncate">{t.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-1 border-t border-white/[0.07]">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          logout();
                        }}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[13px] text-[#E05260] hover:bg-[#A62633]/15 transition-colors text-left cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" strokeWidth={1.75} />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : isAuthLoading && !isHydrated ? (
              <div className="w-[34px] h-[34px] rounded-full bg-white/[0.08] animate-pulse" />
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={openSettings}
                  className="w-9 h-9 rounded-full text-[#969BA3] hover:text-[#F2EFE9] hover:bg-white/[0.07] flex items-center justify-center transition-all duration-150 cursor-pointer"
                  title="Appearance & Settings"
                  aria-label="Appearance & Settings"
                >
                  <Settings className="w-[18px] h-[18px]" strokeWidth={1.75} />
                </button>
                <button
                  type="button"
                  onClick={() => openAuth("signin")}
                  className="px-4 py-1.5 rounded-full bg-[#F2EFE9] hover:bg-white text-[#07080A] text-[13px] font-semibold transition-all duration-150 cursor-pointer"
                >
                  Sign In
                </button>
              </div>
            )}
          </div>

          {/* MOBILE RIGHT CONTROLS (<1024px): Search, Notifications, Avatar-only / Sign In, Menu */}
          <div className="flex lg:hidden items-center gap-1">
            <button
              type="button"
              onClick={openSearch}
              className="w-10 h-10 rounded-full text-[#969BA3] hover:text-[#F2EFE9] flex items-center justify-center cursor-pointer active:scale-95 transition-all"
              aria-label="Search cinema"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={openNotifications}
              className="relative w-10 h-10 rounded-full text-[#969BA3] hover:text-[#F2EFE9] flex items-center justify-center cursor-pointer active:scale-95 transition-all"
              aria-label="Notifications"
            >
              <Bell className="w-[18px] h-[18px]" strokeWidth={1.75} />
              {unreadNotificationsCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[var(--accent)]" />
              )}
            </button>

            {isHydrated && currentUser && (
              <Link
                href="/profile"
                aria-label="Profile"
                className="w-8 h-8 rounded-full overflow-hidden ring-1 ring-white/20 bg-[#16191E] flex items-center justify-center text-xs font-cinzel font-bold text-[#F2EFE9] mx-0.5"
              >
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  initials
                )}
              </Link>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="w-10 h-10 rounded-full text-[#F2EFE9] flex items-center justify-center cursor-pointer active:scale-95 transition-all"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" strokeWidth={1.75} />
              ) : (
                <Menu className="w-5 h-5" strokeWidth={1.75} />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* MOBILE FULL-SCREEN GROUPED NAVIGATION SHEET */}
      {mobileMenuOpen && (
        <div
          className="cinnoir-menu-in lg:hidden fixed inset-x-0 top-14 sm:top-16 bottom-0 bg-[#07080A]/98 backdrop-blur-xl px-5 pt-4 pb-28 overflow-y-auto z-[45] space-y-6"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation Menu"
          >
            {/* Group 1: Discover */}
            <div className="space-y-1.5">
              <div className="px-2 text-[11px] font-medium uppercase tracking-wider text-[#969BA3]">
                Discover
              </div>
              <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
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
                      className={`flex items-center justify-between py-3.5 px-2 text-sm transition-colors ${
                        active ? "text-[#F2EFE9] font-semibold" : "text-[#969BA3] hover:text-[#F2EFE9]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon
                          className={`w-4 h-4 ${active ? "text-[var(--accent)]" : "text-[#969BA3]"}`}
                          strokeWidth={1.75}
                        />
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
              <div className="px-2 text-[11px] font-medium uppercase tracking-wider text-[#969BA3]">
                Your Cinema
              </div>
              <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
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
                      className={`flex items-center justify-between py-3.5 px-2 text-sm transition-colors ${
                        active ? "text-[#F2EFE9] font-semibold" : "text-[#969BA3] hover:text-[#F2EFE9]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon
                          className={`w-4 h-4 ${active ? "text-[var(--accent)]" : "text-[#969BA3]"}`}
                          strokeWidth={1.75}
                        />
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
              <div className="px-2 text-[11px] font-medium uppercase tracking-wider text-[#969BA3]">
                Community
              </div>
              <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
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
                      className={`flex items-center justify-between py-3.5 px-2 text-sm transition-colors ${
                        active ? "text-[#F2EFE9] font-semibold" : "text-[#969BA3] hover:text-[#F2EFE9]"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon
                          className={`w-4 h-4 ${active ? "text-[var(--accent)]" : "text-[#969BA3]"}`}
                          strokeWidth={1.75}
                        />
                        <span>{item.label}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 opacity-40" />
                    </Link>
                  );
                })}
              </div>
            </div>

            {/* Group 4: Account & Theme */}
            <div className="space-y-2">
              <div className="px-2 text-[11px] font-medium uppercase tracking-wider text-[#969BA3]">
                Account &amp; Preferences
              </div>
              <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openSettings();
                  }}
                  className="w-full flex items-center justify-between py-3.5 px-2 text-sm text-[#F2EFE9] cursor-pointer"
                >
                  <span className="flex items-center gap-3">
                    <Settings className="w-4 h-4 text-[#969BA3]" strokeWidth={1.75} />
                    <span>Account, Privacy &amp; Settings</span>
                  </span>
                  <ChevronRight className="w-4 h-4 opacity-40" />
                </button>

                <div className="py-3 px-2 flex items-center justify-between gap-2">
                  <span className="text-xs text-[#969BA3]">Appearance</span>
                  <div className="flex items-center gap-1.5">
                    {THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTheme(t.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] transition-colors cursor-pointer ${
                          currentTheme === t.id
                            ? "bg-white/[0.14] text-[#F2EFE9] font-medium"
                            : "text-[#969BA3] hover:text-[#F2EFE9]"
                        }`}
                      >
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: t.dot }}
                        />
                        <span>{t.label}</span>
                        {currentTheme === t.id && <Check className="w-3 h-3" />}
                      </button>
                    ))}
                  </div>
                </div>

                {currentUser ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-3 py-3.5 px-2 text-sm text-[#E05260] cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" strokeWidth={1.75} />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      openAuth("signin");
                    }}
                    className="w-full flex items-center gap-3 py-3.5 px-2 text-sm text-[#F2EFE9] font-medium cursor-pointer"
                  >
                    <User className="w-4 h-4 text-[var(--accent)]" strokeWidth={1.75} />
                    <span>Sign In / Create Account</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

      {/* STICKY MOBILE BOTTOM NAVIGATION BAR (<1024px) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#07080A]/90 backdrop-blur-xl border-t border-white/[0.07] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-14 max-w-lg mx-auto">
          {[
            { href: "/", label: "Home", icon: Home, exact: true },
            { href: "/discover", label: "Discover", icon: Compass, exact: false },
            { href: "/find-my-type", label: "For You", icon: Sparkles, exact: false },
            { href: "/noirtracker", label: "Tracker", icon: Tv, exact: false },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = tab.exact ? pathname === tab.href : pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors duration-150 ${
                  active ? "text-[#F2EFE9]" : "text-[#969BA3] hover:text-[#F2EFE9]"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 inset-x-4 h-[2px] rounded-full bg-[var(--accent)] transition-all duration-200 ${
                    active ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0"
                  }`}
                />
                <Icon className="w-[18px] h-[18px]" strokeWidth={1.75} />
                <span>{tab.label}</span>
              </Link>
            );
          })}

          {isHydrated && currentUser ? (
            <Link
              href="/profile"
              className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-medium transition-colors duration-150 ${
                pathname.startsWith("/profile")
                  ? "text-[#F2EFE9]"
                  : "text-[#969BA3] hover:text-[#F2EFE9]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute top-0 inset-x-4 h-[2px] rounded-full bg-[var(--accent)] transition-all duration-200 ${
                  pathname.startsWith("/profile") ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0"
                }`}
              />
              <div className="w-5 h-5 rounded-full overflow-hidden ring-1 ring-white/25 bg-[#16191E] flex items-center justify-center text-[10px] font-cinzel font-bold">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  initials
                )}
              </div>
              <span>Profile</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openAuth("signin")}
              className="flex flex-col items-center justify-center gap-1 text-[10px] font-medium text-[#969BA3] hover:text-[#F2EFE9] transition-colors cursor-pointer"
            >
              <User className="w-[18px] h-[18px]" strokeWidth={1.75} />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </nav>
    </>
  );
}
