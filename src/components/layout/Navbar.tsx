"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Search,
  Bell,
  Settings,
  Bookmark,
  Sparkles,
  Film,
  Tv,
  User,
  Menu,
  X,
  Compass,
  Calendar,
  Flame,
  ChevronRight,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";

export default function Navbar() {
  const pathname = usePathname();
  const {
    openSearch,
    openSettings,
    openNotifications,
    watchlist,
    notifications,
    userProfile,
  } = useCinnoirStore();

  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const watchlistCount = Object.keys(watchlist).length;
  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 15);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/discover", label: "Discover" },
    { href: "/noirtracker", label: "NOIRTRACKER", isLive: true },
    { href: "/taste-analysis", label: "Taste Analysis" },
    { href: "/this-or-that", label: "This or That" },
    { href: "/watchlist", label: "Watchlist", count: watchlistCount },
  ];

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-all duration-300 ${
          isScrolled
            ? "bg-[#09090B]/92 backdrop-blur-xl border-b border-white/8 shadow-[0_4px_30px_rgba(0,0,0,0.6)]"
            : "bg-[#09090B]/60 backdrop-blur-md border-b border-white/5"
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-18 sm:h-20 flex items-center justify-between gap-3 sm:gap-4">
          {/* Logo & Brand Wordmark */}
          <Link href="/" className="group flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="w-8.5 h-8.5 sm:w-9 sm:h-9 rounded-lg bg-gradient-to-br from-[#17171B] to-[#09090B] border border-[#C5A46D]/40 flex items-center justify-center shadow-[0_0_15px_rgba(197,164,109,0.15)] group-hover:border-[#C5A46D] transition-colors">
              <span className="font-cinzel text-base sm:text-lg font-bold text-[#C5A46D]">C</span>
            </div>
            <div className="flex flex-col">
              <span className="font-cinzel text-xl sm:text-2xl font-bold tracking-[0.2em] text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors">
                CINNOIR
              </span>
              <span className="text-[8px] uppercase tracking-[0.3em] text-[#77777F] -mt-1 font-medium hidden sm:block">
                Cinema Noir
              </span>
            </div>
          </Link>

          {/* Desktop Navigation (Proportioned, no overlapping or wrapping) */}
          <nav className="hidden lg:flex items-center gap-1 xl:gap-1.5">
            {navLinks.map((link) => {
              const isActive =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative px-3 py-1.5 xl:px-3.5 xl:py-2 rounded-lg text-[12.5px] xl:text-[13px] tracking-wide transition-all duration-200 flex items-center gap-1.5 ${
                    isActive
                      ? "text-[#C5A46D] font-semibold bg-[#17171B]/90 border border-[#C5A46D]/30 shadow-[0_0_15px_rgba(197,164,109,0.1)]"
                      : "text-[#EDEAE3]/75 hover:text-[#EDEAE3] hover:bg-white/[0.04]"
                  }`}
                >
                  <span>{link.label}</span>
                  {link.isLive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D] animate-pulse" />
                  )}
                  {typeof link.count === "number" && link.count > 0 && (
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#C5A46D]/20 text-[#C5A46D] border border-[#C5A46D]/30 font-mono font-semibold">
                      {link.count}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Global Search Trigger */}
            <button
              onClick={openSearch}
              className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-lg border border-white/10 bg-[#17171B]/70 hover:bg-[#17171B] hover:border-[#C5A46D]/40 text-[#77777F] hover:text-[#EDEAE3] transition-all duration-200 text-xs cursor-pointer"
              title="Search films, series, actors (Ctrl + K)"
            >
              <Search className="w-3.5 h-3.5 text-[#C5A46D]" />
              <span className="hidden md:inline font-sans text-xs">Search...</span>
              <kbd className="hidden xl:inline-flex items-center px-1.5 py-0.5 text-[9px] uppercase font-mono bg-[#09090B] border border-white/10 rounded text-[#77777F]">
                ⌘K
              </kbd>
            </button>

            {/* Notifications Center Trigger */}
            <button
              onClick={openNotifications}
              className="w-8.5 h-8.5 sm:w-9 sm:h-9 rounded-lg border border-white/8 bg-[#17171B]/70 hover:bg-[#17171B] hover:border-[#C5A46D]/40 text-[#77777F] hover:text-[#EDEAE3] flex items-center justify-center transition-colors relative cursor-pointer"
              aria-label="Open notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#C5A46D] text-[#09090B] font-mono text-[9px] font-bold flex items-center justify-center shadow-md animate-pulse">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            {/* Settings Drawer Trigger */}
            <button
              onClick={openSettings}
              className="w-8.5 h-8.5 sm:w-9 sm:h-9 rounded-lg border border-white/8 bg-[#17171B]/70 hover:bg-[#17171B] hover:border-[#C5A46D]/40 text-[#77777F] hover:text-[#EDEAE3] flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Platform preferences"
            >
              <Settings className="w-4 h-4" />
            </button>

            {/* Profile Avatar Link */}
            <Link
              href="/profile"
              className={`hidden sm:flex items-center gap-2 pl-2 pr-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                pathname.startsWith("/profile")
                  ? "bg-[#C5A46D]/20 border-[#C5A46D] text-[#EDEAE3]"
                  : "bg-[#17171B]/60 border-white/8 hover:border-[#C5A46D]/40 text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              <div className="w-6 h-6 rounded-full bg-[#C5A46D]/20 border border-[#C5A46D]/50 flex items-center justify-center text-[10px] font-cinzel font-bold text-[#C5A46D]">
                {userProfile.displayName ? userProfile.displayName.charAt(0) : "S"}
              </div>
              <span className="text-xs font-medium max-w-[90px] truncate hidden lg:inline">
                {userProfile.displayName || "Profile"}
              </span>
            </Link>

            {/* Mobile Hamburger Drawer Toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden w-8.5 h-8.5 rounded-lg border border-white/8 bg-[#17171B] text-[#EDEAE3] flex items-center justify-center cursor-pointer"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Slide-Out Drawer Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-white/10 bg-[#09090B]/98 backdrop-blur-2xl animate-fade-in px-4 py-6 space-y-4 max-h-[85vh] overflow-y-auto">
            {/* User Quick Card in Mobile Drawer */}
            <Link
              href="/profile"
              className="p-3.5 rounded-xl bg-[#17171B] border border-white/10 flex items-center justify-between"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#C5A46D]/20 border border-[#C5A46D] flex items-center justify-center font-cinzel text-base font-bold text-[#C5A46D]">
                  {userProfile.displayName ? userProfile.displayName.charAt(0) : "S"}
                </div>
                <div>
                  <span className="font-semibold text-sm text-[#EDEAE3] block">
                    {userProfile.displayName || "Sahil Rathod"}
                  </span>
                  <span className="text-xs text-[#77777F]">
                    @{userProfile.username || "sahilrathod"}
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-[#77777F]" />
            </Link>

            {/* Mobile Navigation Links */}
            <div className="space-y-1">
              {navLinks.map((link) => {
                const isActive =
                  link.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(link.href);

                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`flex items-center justify-between p-3 rounded-xl text-sm transition-all ${
                      isActive
                        ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                        : "text-[#EDEAE3]/80 hover:bg-white/5 hover:text-[#EDEAE3]"
                    }`}
                  >
                    <span>{link.label}</span>
                    {typeof link.count === "number" && link.count > 0 && (
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-mono ${
                          isActive
                            ? "bg-[#09090B] text-[#C5A46D]"
                            : "bg-[#17171B] text-[#C5A46D] border border-[#C5A46D]/30"
                        }`}
                      >
                        {link.count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>

            {/* Preferences & Quick Actions in Mobile Drawer */}
            <div className="pt-3 border-t border-white/8 grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  openSettings();
                }}
                className="p-3 rounded-xl bg-[#17171B] border border-white/8 text-xs text-[#EDEAE3] flex items-center justify-center gap-2"
              >
                <Settings className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Preferences</span>
              </button>

              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  openNotifications();
                }}
                className="p-3 rounded-xl bg-[#17171B] border border-white/8 text-xs text-[#EDEAE3] flex items-center justify-center gap-2"
              >
                <Bell className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Alerts ({unreadNotificationsCount})</span>
              </button>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
