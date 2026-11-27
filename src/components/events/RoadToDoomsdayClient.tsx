"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  CheckSquare,
  Square,
  Search,
  Film,
  Tv,
  Clock,
  ArrowRight,
  RotateCcw,
  Sparkles,
  Calendar,
  AlertTriangle,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import {
  INDIA_RELEASE_ISO,
  type EnrichedDoomsdayItem,
  type DoomsdayPriority,
} from "@/lib/roadToDoomsday";
import type { DoomsdayProgressEntry } from "@/app/api/events/road-to-doomsday/route";

const GUEST_STORAGE_KEY = "cinnoir_road_to_doomsday_guest_v1";

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  released: boolean;
}

function computeCountdown(targetMs: number, nowMs: number): CountdownParts {
  const diff = targetMs - nowMs;
  if (diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, released: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, released: false };
}

export default function RoadToDoomsdayClient({
  initialItems,
  initialBackdrops,
}: {
  initialItems: EnrichedDoomsdayItem[];
  initialBackdrops: string[];
}) {
  const { currentUser, openAuth, showToast } = useCinnoirStore();

  const [items, setItems] = useState<EnrichedDoomsdayItem[]>(initialItems);
  const [backdrops, setBackdrops] = useState<string[]>(initialBackdrops);
  const [backdropIdx, setBackdropIdx] = useState(0);
  const [progress, setProgress] = useState<Record<string, DoomsdayProgressEntry>>({});
  const [isLoadingProgress, setIsLoadingProgress] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  // Ordering & Combined Filters
  const [orderMode, setOrderMode] = useState<"mcu_story" | "release">("mcu_story");
  const [priorityFilter, setPriorityFilter] = useState<"all" | DoomsdayPriority>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "watched" | "unwatched">("all");
  const [hideWatched, setHideWatched] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Hydration-safe real-time countdown (India Release: 17 Dec 2026 00:00 IST)
  const [countdown, setCountdown] = useState<CountdownParts | null>(null);

  useEffect(() => {
    const targetMs = new Date(INDIA_RELEASE_ISO).getTime();
    setCountdown(computeCountdown(targetMs, Date.now()));
    const timer = setInterval(() => {
      setCountdown(computeCountdown(targetMs, Date.now()));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Backdrop slideshow
  useEffect(() => {
    if (backdrops.length <= 1) return;
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const timer = setInterval(() => {
      setBackdropIdx((prev) => (prev + 1) % backdrops.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [backdrops.length]);

  // Load user-specific reconciled progress from API (or localStorage for guests)
  useEffect(() => {
    let active = true;
    setIsLoadingProgress(true);
    fetch("/api/events/road-to-doomsday")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.items) && data.items.length > 0) setItems(data.items);
        if (Array.isArray(data.backdrops) && data.backdrops.length > 0) setBackdrops(data.backdrops);

        if (data.authenticated && data.progress) {
          setProgress(data.progress);
        } else {
          // Guest mode: merge default map with localStorage guest overrides
          let guestMap: Record<string, DoomsdayProgressEntry> = data.progress || {};
          try {
            const raw = localStorage.getItem(GUEST_STORAGE_KEY);
            if (raw) {
              const parsed = JSON.parse(raw) as Record<string, DoomsdayProgressEntry>;
              guestMap = { ...guestMap, ...parsed };
            }
          } catch {
            // Ignore malformed localStorage
          }
          setProgress(guestMap);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLoadingProgress(false);
      });

    return () => {
      active = false;
    };
  }, [currentUser]);

  const toggleItemProgress = async (
    item: EnrichedDoomsdayItem,
    nextWatched: boolean,
    nextRecap?: boolean
  ) => {
    const prevEntry = progress[item.itemKey] || {
      isWatched: false,
      needsRecap: Boolean(item.defaultRecapNote),
      source: "default" as const,
    };
    const updatedEntry: DoomsdayProgressEntry = {
      isWatched: nextWatched,
      needsRecap: nextRecap !== undefined ? nextRecap : prevEntry.needsRecap,
      source: "manual",
    };

    setProgress((prev) => ({ ...prev, [item.itemKey]: updatedEntry }));

    if (!currentUser) {
      try {
        const nextGuest = { ...progress, [item.itemKey]: updatedEntry };
        localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(nextGuest));
      } catch {
        // Ignore
      }
      return;
    }

    setSavingKey(item.itemKey);
    try {
      const res = await fetch("/api/events/road-to-doomsday", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemKey: item.itemKey,
          isWatched: updatedEntry.isWatched,
          needsRecap: updatedEntry.needsRecap,
        }),
      });
      if (!res.ok) {
        setProgress((prev) => ({ ...prev, [item.itemKey]: prevEntry }));
        showToast("Save Failed", "Could not save checklist status.", "crimson");
      }
    } catch {
      setProgress((prev) => ({ ...prev, [item.itemKey]: prevEntry }));
    } finally {
      setSavingKey(null);
    }
  };

  // Real dynamic progress metrics calculated strictly from active checklist
  const stats = useMemo(() => {
    const total = items.length || 1;
    const isWatched = (k: string) => Boolean(progress[k]?.isWatched);

    const completed = items.filter((i) => isWatched(i.itemKey)).length;
    const remaining = items.length - completed;
    const pctCompleted = Math.round((completed / total) * 100);
    const pctLeft = 100 - pctCompleted;

    const calcTier = (tier: DoomsdayPriority) => {
      const tierItems = items.filter((i) => i.priority === tier);
      const done = tierItems.filter((i) => isWatched(i.itemKey)).length;
      const pct = tierItems.length > 0 ? Math.round((done / tierItems.length) * 100) : 0;
      return { total: tierItems.length, done, pct };
    };

    return {
      total: items.length,
      completed,
      remaining,
      pctCompleted,
      pctLeft,
      mandatory: calcTier("mandatory"),
      recommended: calcTier("recommended"),
      optional: calcTier("optional"),
    };
  }, [items, progress]);

  // Combined filtering & sorting
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = items.filter((item) => {
      if (priorityFilter !== "all" && item.priority !== priorityFilter) return false;
      const watched = Boolean(progress[item.itemKey]?.isWatched);
      if (statusFilter === "watched" && !watched) return false;
      if (statusFilter === "unwatched" && watched) return false;
      if (hideWatched && watched) return false;
      if (q) {
        const hay = `${item.title} ${item.whyItMatters} ${item.genres.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (orderMode === "release") {
      return [...list].sort((a, b) => a.releaseDate.localeCompare(b.releaseDate));
    }
    return [...list].sort((a, b) => a.mcuStoryOrder - b.mcuStoryOrder);
  }, [items, progress, priorityFilter, statusFilter, hideWatched, searchQuery, orderMode]);

  const mcuItems = useMemo(
    () => filteredItems.filter((i) => i.universeGroup === "mcu"),
    [filteredItems]
  );
  const legacyItems = useMemo(
    () => filteredItems.filter((i) => i.universeGroup === "multiverse_legacy"),
    [filteredItems]
  );

  const renderCard = (item: EnrichedDoomsdayItem) => {
    const entry = progress[item.itemKey] || {
      isWatched: false,
      needsRecap: Boolean(item.defaultRecapNote),
      source: "default" as const,
    };
    const isWatched = entry.isWatched;
    const needsRecap = entry.needsRecap;

    const priorityStyle =
      item.priority === "mandatory"
        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
        : item.priority === "recommended"
        ? "bg-[#C5A46D]/15 text-[#C5A46D] border-[#C5A46D]/30"
        : "bg-white/5 text-[#A1A1AA] border-white/10";

    return (
      <div
        key={item.itemKey}
        className={`rounded-2xl border p-4 transition-all flex flex-col sm:flex-row gap-4 ${
          isWatched
            ? "bg-[#121614]/90 border-emerald-500/25"
            : "bg-[#17171B] border-white/10 hover:border-[#C5A46D]/40"
        }`}
      >
        {/* Poster */}
        <Link
          href={`/${item.mediaType}/${item.slug}`}
          className="relative w-20 sm:w-24 aspect-[2/3] rounded-xl overflow-hidden bg-[#09090B] border border-white/10 shrink-0 self-start"
        >
          {item.posterUrl ? (
            <Image src={item.posterUrl} alt={item.title} fill sizes="96px" className="object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-[#77777F]">
              {item.mediaType === "tv" ? <Tv className="w-6 h-6" /> : <Film className="w-6 h-6" />}
            </div>
          )}
        </Link>

        {/* Metadata & Controls */}
        <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
              <span className={`px-2 py-0.5 rounded border uppercase font-semibold ${priorityStyle}`}>
                {item.priority}
              </span>
              <span className="px-2 py-0.5 rounded bg-white/5 text-[#EDEAE3] uppercase">
                {item.mediaType === "tv" ? `TV • S${item.seasonNumber || 1}` : "Movie"}
              </span>
              <span className="text-[#77777F]">{item.releaseDate}</span>
              {item.runtimeMinutes ? (
                <span className="text-[#77777F]">• {item.runtimeMinutes}m</span>
              ) : item.episodeCount ? (
                <span className="text-[#77777F]">• {item.episodeCount} eps</span>
              ) : null}
              {item.isSpecialEdition && (
                <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  Encore Edition
                </span>
              )}
            </div>

            <Link
              href={`/${item.mediaType}/${item.slug}`}
              className="block font-cinzel text-base sm:text-lg font-bold text-[#EDEAE3] hover:text-[#C5A46D] transition-colors"
            >
              {item.title}
            </Link>

            <p className="text-xs text-[#C5A46D]/90 leading-relaxed">
              {item.editionNote || item.whyItMatters}
            </p>
            <p className="text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">{item.overview}</p>

            {needsRecap && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 text-[11px]">
                <RotateCcw className="w-3 h-3 text-amber-400" />
                <span>Recap Recommended before Doomsday</span>
              </div>
            )}
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingKey === item.itemKey}
                onClick={() => void toggleItemProgress(item, !isWatched)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                  isWatched
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] border border-white/10"
                }`}
              >
                {isWatched ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                <span>{isWatched ? "Watched" : "Mark Watched"}</span>
              </button>

              {isWatched && (
                <button
                  type="button"
                  disabled={savingKey === item.itemKey}
                  onClick={() => void toggleItemProgress(item, isWatched, !needsRecap)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] cursor-pointer border transition-colors ${
                    needsRecap
                      ? "bg-amber-500/15 border-amber-500/35 text-amber-300"
                      : "bg-[#09090B] border-white/10 text-[#77777F] hover:text-[#EDEAE3]"
                  }`}
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{needsRecap ? "Recap Flagged" : "Need Recap?"}</span>
                </button>
              )}
            </div>

            <Link
              href={`/${item.mediaType}/${item.slug}`}
              className="text-xs text-[#C5A46D] hover:underline inline-flex items-center gap-1"
            >
              <span>TMDB Details</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen w-full min-w-0 bg-[#09090B] pb-20 overflow-x-clip">
      {/* Cinematic Event Hero & Countdown */}
      <section className="relative pt-24 pb-12 px-4 sm:px-6 lg:px-8 border-b border-white/10 overflow-hidden">
        {/* Slideshow Backdrop */}
        {backdrops.length > 0 && (
          <div className="absolute inset-0 z-0 pointer-events-none">
            <Image
              src={backdrops[backdropIdx % backdrops.length]}
              alt="Avengers: Doomsday Event Backdrop"
              fill
              priority
              className="object-cover opacity-25 transition-opacity duration-1000 motion-reduce:transition-none"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/70 via-[#09090B]/85 to-[#09090B]" />
          </div>
        )}

        <div className="max-w-7xl mx-auto relative z-10 space-y-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono uppercase tracking-[0.2em]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>CINNOIR Temporary Event</span>
              </div>
              <h1 className="font-cinzel text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#EDEAE3]">
                ROAD TO DOOMSDAY
              </h1>
              <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
                Your personal Marvel preparation dossier for <strong className="text-[#EDEAE3]">Avengers: Doomsday</strong> — separating confirmed mandatory prerequisites from recommended history and optional continuity.
              </p>
            </div>

            {/* India Theatrical Release Countdown */}
            <div className="rounded-2xl bg-[#111412]/90 backdrop-blur border border-emerald-500/35 p-4 sm:p-5 shrink-0 space-y-2">
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                <Calendar className="w-3.5 h-3.5" />
                <span>Countdown to Indian Theatrical Release Day (17 Dec 2026 IST)</span>
              </div>

              {countdown?.released ? (
                <div className="font-cinzel text-xl sm:text-2xl font-bold text-emerald-300 py-1">
                  Now In Theatres Across India
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2 sm:gap-3 text-center">
                  {[
                    { label: "Days", value: countdown ? String(countdown.days).padStart(2, "0") : "--" },
                    { label: "Hours", value: countdown ? String(countdown.hours).padStart(2, "0") : "--" },
                    { label: "Mins", value: countdown ? String(countdown.minutes).padStart(2, "0") : "--" },
                    { label: "Secs", value: countdown ? String(countdown.seconds).padStart(2, "0") : "--" },
                  ].map((box) => (
                    <div
                      key={box.label}
                      className="px-2.5 py-2 rounded-xl bg-[#09090B]/90 border border-white/10 min-w-[58px]"
                    >
                      <div className="font-mono text-xl sm:text-2xl font-bold text-[#EDEAE3] tabular-nums">
                        {box.value}
                      </div>
                      <div className="text-[9px] font-mono uppercase text-[#77777F]">{box.label}</div>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[10px] text-[#77777F] font-mono">
                Asia/Kolkata (IST) • Not a guaranteed local showtime
              </p>
            </div>
          </div>

          {/* Progress Dashboard */}
          <div className="rounded-3xl bg-[#17171B]/95 border border-white/10 p-5 sm:p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-baseline gap-3">
                  <span className="font-cinzel text-2xl sm:text-3xl font-bold text-emerald-400">
                    {stats.pctCompleted}% COMPLETED
                  </span>
                  <span className="font-mono text-xs sm:text-sm text-[#77777F]">
                    • {stats.pctLeft}% LEFT
                  </span>
                </div>
                <p className="text-xs text-[#A1A1AA]">
                  {stats.completed} of {stats.total} active checklist titles watched ({stats.remaining} remaining)
                </p>
              </div>

              {!currentUser && (
                <button
                  type="button"
                  onClick={() => openAuth("signin")}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] text-xs font-bold cursor-pointer self-start md:self-auto"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Sign in to sync progress across devices</span>
                </button>
              )}
            </div>

            {/* Overall Horizontal Progress Bar */}
            <div className="h-3 w-full rounded-full bg-[#09090B] border border-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-[#C5A46D] transition-all duration-500"
                style={{ width: `${stats.pctCompleted}%` }}
              />
            </div>

            {/* Separate Priority Tier Breakdowns */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              {[
                {
                  label: "Mandatory Core",
                  data: stats.mandatory,
                  barColor: "bg-emerald-400",
                  textColor: "text-emerald-300",
                },
                {
                  label: "Recommended Context",
                  data: stats.recommended,
                  barColor: "bg-[#C5A46D]",
                  textColor: "text-[#C5A46D]",
                },
                {
                  label: "Optional Continuity",
                  data: stats.optional,
                  barColor: "bg-zinc-400",
                  textColor: "text-[#A1A1AA]",
                },
              ].map((tier) => (
                <div key={tier.label} className="p-3.5 rounded-2xl bg-[#09090B]/70 border border-white/8 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className={`font-semibold ${tier.textColor}`}>{tier.label}</span>
                    <span className="font-mono text-[#EDEAE3]">
                      {tier.data.done}/{tier.data.total} ({tier.data.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/5 overflow-hidden">
                    <div
                      className={`h-full ${tier.barColor} transition-all duration-500`}
                      style={{ width: `${tier.data.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Ordering, Filters & Checklist */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-2xl bg-[#17171B] border border-white/10">
          {/* Ordering Switch */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-mono uppercase text-[#77777F] mr-1">Order:</span>
            <button
              type="button"
              onClick={() => setOrderMode("mcu_story")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                orderMode === "mcu_story"
                  ? "bg-[#C5A46D] text-[#09090B]"
                  : "bg-[#09090B] text-[#A1A1AA] border border-white/10"
              }`}
            >
              MCU Story Order
            </button>
            <button
              type="button"
              onClick={() => setOrderMode("release")}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                orderMode === "release"
                  ? "bg-[#C5A46D] text-[#09090B]"
                  : "bg-[#09090B] text-[#A1A1AA] border border-white/10"
              }`}
            >
              Release Order
            </button>
          </div>

          {/* Priority + Status + Hide Watched + Search */}
          <div className="flex flex-wrap items-center gap-2">
            {(["all", "mandatory", "recommended", "optional"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPriorityFilter(p)}
                className={`px-3 py-1.5 rounded-full text-xs capitalize cursor-pointer ${
                  priorityFilter === p
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold"
                    : "bg-[#09090B] text-[#A1A1AA] border border-white/10"
                }`}
              >
                {p}
              </button>
            ))}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="px-3 py-1.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3]"
            >
              <option value="all">All Status</option>
              <option value="watched">Watched Only</option>
              <option value="unwatched">Unwatched Only</option>
            </select>

            <button
              type="button"
              onClick={() => setHideWatched((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs border cursor-pointer ${
                hideWatched
                  ? "bg-[#C5A46D]/15 border-[#C5A46D]/40 text-[#C5A46D]"
                  : "bg-[#09090B] border-white/10 text-[#A1A1AA]"
              }`}
            >
              {hideWatched ? "Show Watched" : "Hide Watched"}
            </button>

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-[#77777F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search checklist..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
              />
            </div>
          </div>
        </div>

        {isLoadingProgress ? (
          <div className="space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-36 rounded-2xl bg-[#17171B] border border-white/5 animate-pulse" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-12 rounded-2xl bg-[#17171B]/60 border border-white/10 text-center text-xs text-[#77777F]">
            No titles match your active filters. Try resetting status or search filters.
          </div>
        ) : orderMode === "mcu_story" ? (
          <div className="space-y-10">
            {mcuItems.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <h2 className="font-cinzel text-lg sm:text-xl font-bold text-[#EDEAE3]">
                    Main MCU Story Chain ({mcuItems.length})
                  </h2>
                  <span className="text-[11px] font-mono text-[#C5A46D]">
                    Includes WandaVision → Agatha All Along → VisionQuest
                  </span>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {mcuItems.map(renderCard)}
                </div>
              </div>
            )}

            {legacyItems.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <h2 className="font-cinzel text-lg sm:text-xl font-bold text-[#EDEAE3]">
                    Multiverse / Legacy Universe — Fox X-Men ({legacyItems.length})
                  </h2>
                  <span className="text-[11px] font-mono text-[#77777F]">
                    Parallel Continuity
                  </span>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {legacyItems.map(renderCard)}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h2 className="font-cinzel text-lg sm:text-xl font-bold text-[#EDEAE3]">
                Chronological Release Order ({filteredItems.length})
              </h2>
              <span className="text-[11px] font-mono text-[#77777F] flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#C5A46D]" />
                2000 → 2026
              </span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredItems.map(renderCard)}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
