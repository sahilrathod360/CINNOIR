"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  Globe,
  LayoutGrid,
  ListFilter,
  Loader2,
  Search,
  Tv,
  X,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { fetchPublicWithCache } from "@/lib/publicCatalogCache";
import MediaImage from "@/components/media/MediaImage";
import type { CalendarEventItem } from "@/app/api/media/calendar/route";

type ViewMode = "monthly" | "timeline" | "upcoming";
type ReleaseChannel = "all" | "theatrical" | "ott";

const REGIONS = [
  { code: "IN", label: "India (IN)" },
  { code: "US", label: "United States (US)" },
  { code: "GB", label: "United Kingdom (GB)" },
  { code: "KR", label: "South Korea (KR)" },
  { code: "JP", label: "Japan (JP)" },
  { code: "FR", label: "France (FR)" },
];

const LANGUAGES = [
  { code: "all", label: "All Languages" },
  { code: "hi", label: "Hindi" },
  { code: "en", label: "English" },
  { code: "ta", label: "Tamil" },
  { code: "te", label: "Telugu" },
  { code: "ml", label: "Malayalam" },
  { code: "kn", label: "Kannada" },
  { code: "ko", label: "Korean" },
  { code: "ja", label: "Japanese" },
  { code: "fr", label: "French" },
];

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function formatDateReadable(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function getTodayStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function CalendarEventCard({ ev }: { ev: CalendarEventItem }) {
  const href = `/${ev.mediaType}/${ev.slug}`;
  const isTheatrical = ev.kind === "theatrical";

  return (
    <Link
      href={href}
      className="group flex items-start gap-3 p-2.5 rounded-lg bg-[#111214] border border-white/[0.06] hover:border-white/20 hover:bg-[#17191C] transition-colors"
    >
      <div className="relative w-14 aspect-[2/3] shrink-0 overflow-hidden rounded bg-[#181A1E] border border-white/[0.06]">
        <MediaImage
          src={ev.posterUrl}
          alt={ev.title}
          fill
          sizes="56px"
          className="object-cover transition-transform duration-300 group-hover:scale-105"
        />
      </div>

      <div className="min-w-0 flex-1 space-y-1.5 py-0.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-sm font-medium text-[#E4E5E7] group-hover:text-white leading-snug line-clamp-2">
            {ev.title}
          </h3>
          <span
            className={`shrink-0 px-1.5 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider border ${
              isTheatrical
                ? "bg-[#791B24]/25 text-[#E4E5E7] border-[#A62633]/40"
                : "bg-[#24272B] text-[#92979E] border-white/10"
            }`}
          >
            {isTheatrical ? "Theatre" : ev.mediaType === "tv" ? "Series" : "OTT"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#92979E]">
          <span className="inline-flex items-center gap-1 font-mono text-[#E4E5E7]/85">
            {ev.mediaType === "movie" ? (
              <Film className="w-3 h-3 text-[#92979E]" />
            ) : (
              <Tv className="w-3 h-3 text-[#92979E]" />
            )}
            {formatDateReadable(ev.date)}
          </span>
          <span className="uppercase font-mono text-[10px] text-[#92979E]/80">
            {ev.language}
          </span>
          {ev.platforms.length > 0 && (
            <span className="truncate text-[#92979E]">
              • {ev.platforms.slice(0, 2).join(", ")}
            </span>
          )}
        </div>

        {ev.genres.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {ev.genres.slice(0, 3).map((g) => (
              <span
                key={g}
                className="px-1.5 py-0.5 rounded bg-[#08090A] text-[10px] text-[#92979E] border border-white/[0.05]"
              >
                {g}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  );
}

const COUNTRY_NAME_TO_CODE: Record<string, string> = {
  india: "IN",
  in: "IN",
  "united states": "US",
  usa: "US",
  us: "US",
  "united kingdom": "GB",
  uk: "GB",
  gb: "GB",
  "south korea": "KR",
  kr: "KR",
  japan: "JP",
  jp: "JP",
  france: "FR",
  fr: "FR",
};

function normalizeRegionCode(raw?: string): string {
  if (!raw) return "IN";
  const mapped = COUNTRY_NAME_TO_CODE[raw.trim().toLowerCase()];
  if (mapped) return mapped;
  const upper = raw.trim().toUpperCase();
  return REGIONS.some((r) => r.code === upper) ? upper : "IN";
}

const EMPTY_CALENDAR_EVENTS: CalendarEventItem[] = [];

export default function ReleaseCalendarPage() {
  const { userSettings } = useCinnoirStore();
  const preferredCountry = userSettings?.playback?.preferredCountry;

  const [regionOverride, setRegionOverride] = useState<{ preference?: string; region: string }>();
  const region = regionOverride && regionOverride.preference === preferredCountry
    ? regionOverride.region
    : normalizeRegionCode(preferredCountry);
  const setRegion = (nextRegion: string) => setRegionOverride({ preference: preferredCountry, region: nextRegion });
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [viewMode, setViewMode] = useState<ViewMode>("monthly");
  const [channel, setChannel] = useState<ReleaseChannel>("all");
  const [languageFilter, setLanguageFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [requestedDate, setSelectedDate] = useState<string | null>(null);
  const [monthResponse, setMonthResponse] = useState<{
    key: string;
    events: CalendarEventItem[];
    error: string | null;
  } | null>(null);
  const requestKey = `calendar:${region}:${selectedMonth}`;
  const currentMonth = monthResponse?.key === requestKey ? monthResponse : null;
  const events = currentMonth?.events ?? EMPTY_CALENDAR_EVENTS;
  const isLoading = currentMonth === null;
  const errorMsg = currentMonth?.error ?? null;

  const shiftMonth = (delta: number) => {
    const [y, m] = selectedMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setSelectedMonth(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    );
    setSelectedDate(null);
  };

  const resetToCurrentMonth = () => {
    const now = new Date();
    setSelectedMonth(
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
    );
    setSelectedDate(getTodayStr());
  };

  const monthLabel = useMemo(() => {
    const [y, m] = selectedMonth.split("-").map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(undefined, {
      month: "long",
      year: "numeric",
    });
  }, [selectedMonth]);

  useEffect(() => {
    const controller = new AbortController();

    const url = `/api/media/calendar?region=${encodeURIComponent(region)}&month=${encodeURIComponent(
      selectedMonth
    )}`;

    fetchPublicWithCache<{ events?: CalendarEventItem[] }>(
      requestKey,
      url,
      "calendar",
      controller.signal
    )
      .then(({ data }) => {
        if (!controller.signal.aborted) {
          setMonthResponse({ key: requestKey, events: Array.isArray(data.events) ? data.events : [], error: null });
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted && (err as Error)?.name !== "AbortError") {
          setMonthResponse({ key: requestKey, events: EMPTY_CALENDAR_EVENTS, error: "Unable to fetch regional release schedules right now." });
        }
      });

    return () => controller.abort();
  }, [region, selectedMonth, requestKey]);

  const isTheatrical = (ev: CalendarEventItem) => ev.kind === "theatrical";
  const isOtt = (ev: CalendarEventItem) =>
    ev.kind === "ott" || ev.kind === "digital" || ev.kind === "streaming_series";

  const baseFiltered = useMemo(() => {
    return events.filter((ev) => {
      if (languageFilter !== "all" && ev.language.toLowerCase() !== languageFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matches =
          ev.title.toLowerCase().includes(q) ||
          ev.platforms.some((p) => p.toLowerCase().includes(q)) ||
          ev.genres.some((g) => g.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [events, languageFilter, searchQuery]);

  const theatricalCount = useMemo(
    () => baseFiltered.filter((e) => isTheatrical(e)).length,
    [baseFiltered]
  );
  const ottCount = useMemo(
    () => baseFiltered.filter((e) => isOtt(e)).length,
    [baseFiltered]
  );

  const filteredEvents = useMemo(() => {
    return baseFiltered
      .filter((ev) => {
        if (channel === "theatrical") return isTheatrical(ev);
        if (channel === "ott") return isOtt(ev);
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [baseFiltered, channel]);

  // Group events by YYYY-MM-DD
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEventItem[]>();
    for (const ev of filteredEvents) {
      const list = map.get(ev.date) || [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [filteredEvents]);

  const [today] = useState(getTodayStr);
  const selectedDate = requestedDate && eventsByDate.has(requestedDate)
    ? requestedDate
    : today.startsWith(selectedMonth) && eventsByDate.has(today)
      ? today
      : filteredEvents[0]?.date ?? null;

  // Build calendar grid cells (Monday-first)
  const calendarCells = useMemo(() => {
    const [year, month] = selectedMonth.split("-").map(Number);
    const firstDay = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    // Monday = 0, Sunday = 6
    const startOffset = (firstDay.getDay() + 6) % 7;
    const cells: Array<{ date: string | null; day: number | null }> = [];

    for (let i = 0; i < startOffset; i++) {
      cells.push({ date: null, day: null });
    }
    const mm = String(month).padStart(2, "0");
    for (let d = 1; d <= daysInMonth; d++) {
      const dd = String(d).padStart(2, "0");
      cells.push({ date: `${year}-${mm}-${dd}`, day: d });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ date: null, day: null });
    }
    return cells;
  }, [selectedMonth]);

  const timelineGroups = useMemo(() => {
    return Array.from(eventsByDate.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [eventsByDate]);

  const upcomingEvents = useMemo(() => {
    const today = getTodayStr();
    const upcoming = filteredEvents.filter((ev) => ev.date >= today);
    return upcoming.length > 0 ? upcoming : filteredEvents;
  }, [filteredEvents]);

  const selectedDayEvents = selectedDate ? eventsByDate.get(selectedDate) || [] : [];
  const todayStr = getTodayStr();

  return (
    <div className="min-h-screen bg-[#08090A] text-[#E4E5E7]">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Header */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-white/[0.08]">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-[0.22em] text-[#92979E] mb-1.5">
              Regional Release Schedule
            </p>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#E4E5E7]">
              Release Calendar
            </h1>
            <p className="text-sm text-[#92979E] mt-1 max-w-xl">
              Theatrical premieres and OTT / streaming drops indexed by release date and region.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Month Switcher */}
            <div className="flex items-center rounded-lg bg-[#111214] border border-white/[0.08] p-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous Month"
                className="p-1.5 rounded text-[#92979E] hover:text-[#E4E5E7] hover:bg-[#24272B] cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 text-xs font-medium text-[#E4E5E7] min-w-[126px] text-center">
                {monthLabel}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next Month"
                className="p-1.5 rounded text-[#92979E] hover:text-[#E4E5E7] hover:bg-[#24272B] cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={resetToCurrentMonth}
              className="px-3 py-2 rounded-lg bg-[#111214] border border-white/[0.08] text-xs font-medium text-[#92979E] hover:text-[#E4E5E7] hover:border-white/20 cursor-pointer transition-colors"
            >
              Today
            </button>

            {/* Region Selector */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#111214] border border-white/[0.08]">
              <Globe className="w-3.5 h-3.5 text-[#92979E] shrink-0" />
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                aria-label="Select release region"
                className="bg-transparent text-xs text-[#E4E5E7] focus:outline-none cursor-pointer"
              >
                {REGIONS.map((r) => (
                  <option key={r.code} value={r.code} className="bg-[#111214] text-[#E4E5E7]">
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </header>

        {/* Controls Bar: View Modes + Theatrical/OTT + Language + Search */}
        <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 p-3 rounded-xl bg-[#111214] border border-white/[0.08]">
          <div className="flex flex-wrap items-center gap-2">
            {/* 3 View Modes */}
            <div className="inline-flex items-center p-1 rounded-lg bg-[#08090A] border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setViewMode("monthly")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                  viewMode === "monthly"
                    ? "bg-[#24272B] text-[#E4E5E7]"
                    : "text-[#92979E] hover:text-[#E4E5E7]"
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Monthly Calendar</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("timeline")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                  viewMode === "timeline"
                    ? "bg-[#24272B] text-[#E4E5E7]"
                    : "text-[#92979E] hover:text-[#E4E5E7]"
                }`}
              >
                <ListFilter className="w-3.5 h-3.5" />
                <span>Release Timeline</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("upcoming")}
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors ${
                  viewMode === "upcoming"
                    ? "bg-[#24272B] text-[#E4E5E7]"
                    : "text-[#92979E] hover:text-[#E4E5E7]"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Upcoming Releases</span>
              </button>
            </div>

            {/* Channel Separation */}
            <div className="inline-flex items-center p-1 rounded-lg bg-[#08090A] border border-white/[0.06]">
              <button
                type="button"
                onClick={() => setChannel("all")}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  channel === "all"
                    ? "bg-[#791B24] text-white"
                    : "text-[#92979E] hover:text-[#E4E5E7]"
                }`}
              >
                All ({baseFiltered.length})
              </button>
              <button
                type="button"
                onClick={() => setChannel("theatrical")}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  channel === "theatrical"
                    ? "bg-[#791B24] text-white"
                    : "text-[#92979E] hover:text-[#E4E5E7]"
                }`}
              >
                Theatrical ({theatricalCount})
              </button>
              <button
                type="button"
                onClick={() => setChannel("ott")}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
                  channel === "ott"
                    ? "bg-[#791B24] text-white"
                    : "text-[#92979E] hover:text-[#E4E5E7]"
                }`}
              >
                OTT ({ottCount})
              </button>
            </div>
          </div>

          {/* Language + Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <select
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
              aria-label="Filter by language"
              className="px-3 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7] focus:outline-none focus:border-white/25 cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="bg-[#111214] text-[#E4E5E7]">
                  {l.label}
                </option>
              ))}
            </select>

            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#92979E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search title, OTT, genre..."
                className="w-full pl-8 pr-8 py-2 rounded-lg bg-[#08090A] border border-white/[0.08] text-xs text-[#E4E5E7] placeholder:text-[#92979E]/60 focus:outline-none focus:border-white/25"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Main Content */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3 rounded-xl bg-[#111214] border border-white/[0.06]">
            <Loader2 className="w-6 h-6 animate-spin text-[#A62633]" />
            <p className="text-xs font-mono uppercase tracking-widest text-[#92979E]">
              Loading {region} release schedule...
            </p>
          </div>
        ) : errorMsg ? (
          <div className="py-16 text-center rounded-xl bg-[#111214] border border-white/[0.06] space-y-2">
            <p className="text-sm font-medium text-[#E4E5E7]">{errorMsg}</p>
            <p className="text-xs text-[#92979E]">
              Try switching region or refreshing the schedule.
            </p>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="py-16 text-center rounded-xl bg-[#111214] border border-white/[0.06] space-y-2">
            <CalendarDays className="w-8 h-8 text-[#92979E]/40 mx-auto" />
            <p className="text-sm font-medium text-[#E4E5E7]">
              No releases found for this filter in {monthLabel} ({region}).
            </p>
            <p className="text-xs text-[#92979E]">
              Try selecting All Languages, clearing search, or checking another month.
            </p>
          </div>
        ) : viewMode === "monthly" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Monthly Calendar Grid */}
            <div className="lg:col-span-8 rounded-xl bg-[#111214] border border-white/[0.08] overflow-hidden">
              <div className="grid grid-cols-7 border-b border-white/[0.08] bg-[#08090A]">
                {WEEKDAYS.map((day) => (
                  <div
                    key={day}
                    className="py-2.5 text-center text-[10px] font-mono uppercase tracking-widest text-[#92979E]"
                  >
                    {day}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7">
                {calendarCells.map((cell, idx) => {
                  if (!cell.date || !cell.day) {
                    return (
                      <div
                        key={`empty-${idx}`}
                        className="min-h-[68px] sm:min-h-[92px] border-b border-r border-white/[0.04] bg-[#08090A]/40"
                      />
                    );
                  }
                  const dayEvents = eventsByDate.get(cell.date) || [];
                  const isSelected = selectedDate === cell.date;
                  const isToday = cell.date === todayStr;
                  const hasTheatrical = dayEvents.some((e) => isTheatrical(e));
                  const hasOtt = dayEvents.some((e) => isOtt(e));

                  return (
                    <button
                      key={cell.date}
                      type="button"
                      onClick={() => setSelectedDate(cell.date)}
                      className={`min-h-[68px] sm:min-h-[92px] p-1.5 sm:p-2 border-b border-r border-white/[0.05] text-left flex flex-col justify-between transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#791B24]/20 ring-1 ring-inset ring-[#A62633]/60"
                          : dayEvents.length > 0
                          ? "bg-[#111214] hover:bg-[#191B1F]"
                          : "bg-[#08090A]/70 hover:bg-[#111214]"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <span
                          className={`text-xs font-mono ${
                            isToday
                              ? "px-1.5 py-0.5 rounded bg-[#791B24] text-white font-semibold"
                              : isSelected
                              ? "text-white font-semibold"
                              : dayEvents.length > 0
                              ? "text-[#E4E5E7]"
                              : "text-[#92979E]/50"
                          }`}
                        >
                          {cell.day}
                        </span>
                        {dayEvents.length > 0 && (
                          <span className="text-[10px] font-mono text-[#92979E]">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>

                      {dayEvents.length > 0 && (
                        <div className="space-y-1 w-full">
                          <div className="hidden sm:block space-y-0.5">
                            {dayEvents.slice(0, 2).map((ev) => (
                              <div
                                key={ev.id}
                                className={`truncate px-1 py-0.5 rounded text-[10px] leading-tight ${
                                  isTheatrical(ev)
                                    ? "bg-[#791B24]/30 text-[#E4E5E7]"
                                    : "bg-[#24272B] text-[#E4E5E7]/90"
                                }`}
                              >
                                {ev.title}
                              </div>
                            ))}
                            {dayEvents.length > 2 && (
                              <div className="text-[9px] font-mono text-[#92979E] pl-0.5">
                                +{dayEvents.length - 2} more
                              </div>
                            )}
                          </div>
                          <div className="flex sm:hidden items-center gap-1 pt-1">
                            {hasTheatrical && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#A62633]" />
                            )}
                            {hasOtt && (
                              <span className="w-1.5 h-1.5 rounded-full bg-[#92979E]" />
                            )}
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Day Releases Sidebar */}
            <aside className="lg:col-span-4 rounded-xl bg-[#111214] border border-white/[0.08] p-4 space-y-4 lg:sticky lg:top-20">
              <div className="flex items-center justify-between pb-3 border-b border-white/[0.06]">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-widest text-[#92979E]">
                    Selected Date
                  </p>
                  <h2 className="text-base font-semibold text-[#E4E5E7]">
                    {selectedDate ? formatDateReadable(selectedDate) : "Select a date"}
                  </h2>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#24272B] text-[11px] font-mono text-[#E4E5E7]">
                  {selectedDayEvents.length}{" "}
                  {selectedDayEvents.length === 1 ? "release" : "releases"}
                </span>
              </div>

              {selectedDayEvents.length === 0 ? (
                <p className="text-xs text-[#92979E] py-6 text-center">
                  No scheduled releases on this date. Click a highlighted day on the calendar.
                </p>
              ) : (
                <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                  {selectedDayEvents.map((ev) => (
                    <CalendarEventCard key={ev.id} ev={ev} />
                  ))}
                </div>
              )}
            </aside>
          </div>
        ) : viewMode === "timeline" ? (
          <div className="space-y-6">
            {timelineGroups.map(([dateKey, items]) => (
              <div key={dateKey} className="space-y-3">
                <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2 h-2 rounded-full bg-[#A62633]" />
                    <h2 className="text-sm font-semibold text-[#E4E5E7]">
                      {formatDateReadable(dateKey)}
                    </h2>
                    <span className="text-xs font-mono text-[#92979E]">{dateKey}</span>
                  </div>
                  <span className="text-xs font-mono text-[#92979E]">
                    {items.length} {items.length === 1 ? "title" : "titles"}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {items.map((ev) => (
                    <CalendarEventCard key={ev.id} ev={ev} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {upcomingEvents.map((ev) => (
              <CalendarEventCard key={ev.id} ev={ev} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
