"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  CalendarDays,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Film,
  Tv,
  Globe,
  Filter,
  List,
  Columns,
  Grid,
  Bookmark,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import type { CalendarEventItem } from "@/app/api/media/calendar/route";

const REGIONS = [
  { code: "IN", label: "India (IN)" },
  { code: "US", label: "United States (US)" },
  { code: "GB", label: "United Kingdom (GB)" },
  { code: "KR", label: "South Korea (KR)" },
  { code: "JP", label: "Japan (JP)" },
  { code: "FR", label: "France (FR)" },
];

const EVENT_TYPE_FILTERS = [
  { id: "all", label: "All Events" },
  { id: "theatrical", label: "Theatrical" },
  { id: "ott", label: "OTT / Digital" },
  { id: "episode", label: "TV Episodes" },
  { id: "premiere_finale", label: "Premieres & Finales" },
  { id: "festival", label: "Festivals" },
  { id: "physical", label: "Physical Media" },
];

export default function ReleaseCalendarPage() {
  const { trackedMovies, trackedShows, userSettings } = useCinnoirStore();

  const [region, setRegion] = useState<string>(userSettings?.playback?.preferredCountry || "IN");
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<"month" | "week" | "agenda">("month");
  const [timeBucket, setTimeBucket] = useState<"all" | "today" | "upcoming" | "past">("all");
  const [mediaFilter, setMediaFilter] = useState<"all" | "movie" | "tv">("all");
  const [eventTypeFilter, setEventTypeFilter] = useState<string>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [languageFilter, setLanguageFilter] = useState<string>("all");
  const [genreFilter, setGenreFilter] = useState<string>("all");
  const [onlyTracked, setOnlyTracked] = useState(false);

  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth());

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);
    setErrorMsg(null);

    fetch(`/api/media/calendar?region=${encodeURIComponent(region)}`, { signal: controller.signal })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load calendar");
        setEvents(Array.isArray(data.events) ? data.events : []);
      })
      .catch((err) => {
        if ((err as Error)?.name !== "AbortError") {
          setErrorMsg("Unable to fetch regional release schedules right now.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [region]);

  const availablePlatforms = useMemo(() => {
    const set = new Set<string>();
    events.forEach((e) => e.platforms.forEach((p) => set.add(p)));
    return Array.from(set).sort();
  }, [events]);

  const availableLanguages = useMemo(() => {
    const set = new Set<string>();
    events.forEach((e) => {
      if (e.language) set.add(e.language);
    });
    return Array.from(set).sort();
  }, [events]);

  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    events.forEach((e) => e.genres.forEach((g) => set.add(g)));
    return Array.from(set).sort();
  }, [events]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (mediaFilter !== "all" && ev.mediaType !== mediaFilter) return false;
      if (timeBucket === "today" && ev.date !== todayStr) return false;
      if (timeBucket === "upcoming" && ev.date < todayStr) return false;
      if (timeBucket === "past" && ev.date >= todayStr) return false;

      if (eventTypeFilter === "theatrical" && ev.kind !== "theatrical") return false;
      if (eventTypeFilter === "ott" && ev.kind !== "ott" && ev.kind !== "digital" && ev.kind !== "streaming_series") {
        return false;
      }
      if (eventTypeFilter === "episode" && ev.kind !== "episode" && ev.kind !== "streaming_series" && ev.kind !== "broadcast") {
        return false;
      }
      if (eventTypeFilter === "premiere_finale" && ev.kind !== "season_premiere" && ev.kind !== "season_finale") {
        return false;
      }
      if (eventTypeFilter === "festival" && ev.kind !== "festival") return false;
      if (eventTypeFilter === "physical" && ev.kind !== "physical") return false;

      if (platformFilter !== "all" && !ev.platforms.includes(platformFilter)) return false;
      if (languageFilter !== "all" && ev.language !== languageFilter) return false;
      if (genreFilter !== "all" && !ev.genres.includes(genreFilter)) return false;

      if (onlyTracked) {
        const isTracked = Boolean(trackedMovies[ev.mediaId] || trackedShows[ev.mediaId]);
        if (!isTracked) return false;
      }

      return true;
    });
  }, [
    events,
    mediaFilter,
    timeBucket,
    todayStr,
    eventTypeFilter,
    platformFilter,
    languageFilter,
    genreFilter,
    onlyTracked,
    trackedMovies,
    trackedShows,
  ]);

  // Month grid helper
  const monthDays = useMemo(() => {
    const firstDay = new Date(selectedYear, selectedMonth, 1).getDay();
    const totalDays = new Date(selectedYear, selectedMonth + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) {
      cells.push(
        `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      );
    }
    return cells;
  }, [selectedYear, selectedMonth]);

  // Week view days (current 7-day window starting today)
  const weekDays = useMemo(() => {
    const list: string[] = [];
    const base = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(base.getTime() + i * 86400000);
      list.push(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
      );
    }
    return list;
  }, []);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of filteredEvents) {
      if (!map.has(ev.date)) map.set(ev.date, []);
      map.get(ev.date)!.push(ev);
    }
    return map;
  }, [filteredEvents]);

  const monthLabel = new Date(selectedYear, selectedMonth, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const shiftMonth = (delta: number) => {
    const next = new Date(selectedYear, selectedMonth + delta, 1);
    setSelectedYear(next.getFullYear());
    setSelectedMonth(next.getMonth());
  };

  return (
    <div className="min-h-screen w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-20 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-white/10">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/10 border border-[#C5A46D]/25 text-[#C5A46D] text-[10px] font-mono uppercase tracking-widest">
            <CalendarDays className="w-3.5 h-3.5" />
            <span>Movies &amp; TV Release Calendar</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl font-bold text-[#EDEAE3]">
            Cinema &amp; Television Schedule
          </h1>
          <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-2xl">
            Verified TMDB theatrical dates, digital/OTT availability, TV episode air dates, season premieres, and finales. Unannounced OTT dates are clearly marked rather than guessed.
          </p>
        </div>

        {/* View Mode + Region Switcher */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#17171B] border border-white/10">
            {[
              { id: "month", label: "Month", icon: Grid },
              { id: "week", label: "Week", icon: Columns },
              { id: "agenda", label: "Agenda", icon: List },
            ].map((v) => {
              const Icon = v.icon;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setViewMode(v.id as typeof viewMode)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
                    viewMode === v.id
                      ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                      : "text-[#A1A1AA] hover:text-[#EDEAE3]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{v.label}</span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#17171B] border border-white/10 text-xs">
            <Globe className="w-3.5 h-3.5 text-[#C5A46D]" />
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="bg-transparent text-[#EDEAE3] focus:outline-none cursor-pointer"
            >
              {REGIONS.map((r) => (
                <option key={r.code} value={r.code} className="bg-[#17171B]">
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="p-4 rounded-2xl bg-[#17171B] border border-white/10 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono text-[#77777F] flex items-center gap-1 mr-1">
            <Filter className="w-3 h-3 text-[#C5A46D]" /> Filters:
          </span>

          {(["all", "movie", "tv"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMediaFilter(m)}
              className={`px-3 py-1 rounded-full text-xs cursor-pointer ${
                mediaFilter === m
                  ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                  : "bg-[#09090B] text-[#A1A1AA] border border-white/10"
              }`}
            >
              {m === "all" ? "Movies & TV" : m === "movie" ? "Movies" : "TV Shows"}
            </button>
          ))}

          {(["all", "today", "upcoming", "past"] as const).map((tb) => (
            <button
              key={tb}
              type="button"
              onClick={() => setTimeBucket(tb)}
              className={`px-3 py-1 rounded-full text-xs capitalize cursor-pointer ${
                timeBucket === tb
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold"
                  : "bg-[#09090B] text-[#A1A1AA] border border-white/10"
              }`}
            >
              {tb === "all" ? "Any Date" : tb}
            </button>
          ))}

          <button
            type="button"
            onClick={() => setOnlyTracked((prev) => !prev)}
            className={`px-3 py-1 rounded-full text-xs flex items-center gap-1 cursor-pointer border ${
              onlyTracked
                ? "bg-[#C5A46D]/20 border-[#C5A46D]/40 text-[#C5A46D] font-semibold"
                : "bg-[#09090B] border-white/10 text-[#A1A1AA]"
            }`}
          >
            <Bookmark className="w-3 h-3" />
            <span>My Tracked Only</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <select
            value={eventTypeFilter}
            onChange={(e) => setEventTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3]"
          >
            {EVENT_TYPE_FILTERS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3]"
          >
            <option value="all">All Platforms &amp; Networks</option>
            {availablePlatforms.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3]"
          >
            <option value="all">All Languages</option>
            {availableLanguages.map((l) => (
              <option key={l} value={l}>
                Language: {l.toUpperCase()}
              </option>
            ))}
          </select>

          <select
            value={genreFilter}
            onChange={(e) => setGenreFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3]"
          >
            <option value="all">All Genres</option>
            {availableGenres.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {isLoading ? (
        <div className="py-20 flex items-center justify-center gap-2 text-xs text-[#C5A46D] font-mono">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Loading TMDB regional releases &amp; TV episode schedules...</span>
        </div>
      ) : viewMode === "month" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-cinzel text-xl font-bold text-[#EDEAE3]">{monthLabel}</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="p-2 rounded-xl bg-[#17171B] border border-white/10 text-[#EDEAE3] hover:border-[#C5A46D] cursor-pointer"
                aria-label="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setSelectedYear(now.getFullYear());
                  setSelectedMonth(now.getMonth());
                }}
                className="px-3 py-1.5 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#C5A46D] cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="p-2 rounded-xl bg-[#17171B] border border-white/10 text-[#EDEAE3] hover:border-[#C5A46D] cursor-pointer"
                aria-label="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="hidden md:grid grid-cols-7 gap-1.5 sm:gap-2 text-center text-[10px] font-mono uppercase text-[#77777F]">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2">
            {monthDays.map((dateStr, idx) => {
              if (!dateStr) {
                return <div key={`empty-${idx}`} className="hidden md:block min-h-[110px] rounded-xl bg-[#09090B]/40 border border-white/5" />;
              }
              const dayEvents = eventsByDate.get(dateStr) || [];
              const isToday = dateStr === todayStr;
              return (
                <div
                  key={dateStr}
                  className={`min-h-[110px] rounded-xl p-2 border flex flex-col gap-1.5 ${
                    isToday
                      ? "bg-[#C5A46D]/10 border-[#C5A46D]/50"
                      : "bg-[#17171B] border-white/10"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className={isToday ? "text-[#C5A46D] font-bold" : "text-[#A1A1AA]"}>
                      {Number(dateStr.split("-")[2])}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="px-1.5 py-0.2 rounded bg-white/5 text-[9px] text-[#C5A46D]">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1 overflow-y-auto max-h-28">
                    {dayEvents.slice(0, 3).map((ev) => (
                      <Link
                        key={ev.id}
                        href={`/${ev.mediaType}/${ev.slug}`}
                        className="block px-1.5 py-1 rounded bg-[#09090B]/80 border border-white/5 hover:border-[#C5A46D]/40 text-[10px] leading-tight"
                      >
                        <span className="font-semibold text-[#EDEAE3] line-clamp-1">{ev.title}</span>
                        <span className="text-[9px] font-mono text-[#C5A46D] block truncate">
                          {ev.kindLabel}
                        </span>
                      </Link>
                    ))}
                    {dayEvents.length > 3 && (
                      <button
                        type="button"
                        onClick={() => setViewMode("agenda")}
                        className="text-[9px] font-mono text-[#C5A46D] hover:underline cursor-pointer"
                      >
                        +{dayEvents.length - 3} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : viewMode === "week" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3">
          {weekDays.map((dateStr) => {
            const dayEvents = eventsByDate.get(dateStr) || [];
            const isToday = dateStr === todayStr;
            const label = new Date(dateStr + "T00:00:00").toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
            });
            return (
              <div
                key={dateStr}
                className={`rounded-2xl p-3 border space-y-2.5 ${
                  isToday ? "bg-[#C5A46D]/10 border-[#C5A46D]/50" : "bg-[#17171B] border-white/10"
                }`}
              >
                <div className="text-xs font-mono font-semibold text-[#EDEAE3] border-b border-white/10 pb-2">
                  {label}
                </div>
                {dayEvents.length === 0 ? (
                  <p className="text-[11px] text-[#77777F]">No scheduled releases</p>
                ) : (
                  <div className="space-y-2">
                    {dayEvents.map((ev) => (
                      <Link
                        key={ev.id}
                        href={`/${ev.mediaType}/${ev.slug}`}
                        className="block p-2 rounded-xl bg-[#09090B]/80 border border-white/5 hover:border-[#C5A46D]/40 space-y-1"
                      >
                        <div className="text-xs font-semibold text-[#EDEAE3] line-clamp-2">{ev.title}</div>
                        <div className="text-[10px] font-mono text-[#C5A46D]">{ev.kindLabel}</div>
                        <div className="text-[10px] text-[#77777F]">{ev.networkOrDistributor}</div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Agenda / List View */
        filteredEvents.length === 0 ? (
          <div className="p-12 rounded-2xl bg-[#17171B]/60 border border-white/10 text-center text-xs text-[#77777F]">
            No calendar events match the selected filters in {region}.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredEvents.map((ev) => (
              <Link
                key={ev.id}
                href={`/${ev.mediaType}/${ev.slug}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[#17171B] border border-white/10 hover:border-[#C5A46D]/40 transition-all"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <div className="relative w-14 h-20 rounded-xl overflow-hidden bg-[#09090B] shrink-0 border border-white/10">
                    {ev.posterUrl ? (
                      <Image src={ev.posterUrl} alt={ev.title} fill sizes="56px" className="object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#77777F]">
                        {ev.mediaType === "tv" ? <Tv className="w-5 h-5" /> : <Film className="w-5 h-5" />}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-[#C5A46D]/15 text-[#C5A46D] uppercase font-semibold">
                        {ev.kindLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white/5 text-[#EDEAE3] uppercase">
                        {ev.mediaType}
                      </span>
                      <span className="text-[#77777F]">{ev.date}</span>
                      <span className="text-[#77777F]">• {ev.region}</span>
                    </div>
                    <h3 className="font-cinzel text-base font-bold text-[#EDEAE3] truncate">{ev.title}</h3>
                    <p className="text-xs text-[#A1A1AA]">
                      {ev.seasonNumber && ev.episodeNumber
                        ? `S${ev.seasonNumber}E${ev.episodeNumber}${ev.episodeTitle ? ` — ${ev.episodeTitle}` : ""} • `
                        : ""}
                      Platform: <strong className="text-[#EDEAE3]">{ev.networkOrDistributor}</strong>
                      {ev.mediaType === "movie" && ev.ottStatus === "not_announced"
                        ? " • OTT date: Not announced"
                        : ""}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-emerald-300 shrink-0">
                  {ev.confirmationStatus} ({ev.source})
                </span>
              </Link>
            ))}
          </div>
        )
      )}
    </div>
  );
}
