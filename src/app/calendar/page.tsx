"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Loader2,
  Film,
  Tv,
  Globe,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import MediaImage from "@/components/media/MediaImage";
import type { CalendarEventItem } from "@/app/api/media/calendar/route";

const REGIONS = [
  { code: "IN", label: "India (IN)" },
  { code: "US", label: "United States (US)" },
  { code: "GB", label: "United Kingdom (GB)" },
  { code: "KR", label: "South Korea (KR)" },
  { code: "JP", label: "Japan (JP)" },
  { code: "FR", label: "France (FR)" },
];

export default function ReleaseCalendarPage() {
  const { userSettings } = useCinnoirStore();

  const [region, setRegion] = useState<string>(
    userSettings?.playback?.preferredCountry || "IN"
  );
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [activeCategory, setActiveCategory] = useState<"theatrical" | "ott">("theatrical");
  const [searchQuery, setSearchQuery] = useState("");
  const [events, setEvents] = useState<CalendarEventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const shiftMonth = (delta: number) => {
    const [y, m] = selectedMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setSelectedMonth(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    );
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
    setIsLoading(true);
    setErrorMsg(null);

    fetch(
      `/api/media/calendar?region=${encodeURIComponent(region)}&month=${encodeURIComponent(selectedMonth)}`,
      { signal: controller.signal }
    )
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
  }, [region, selectedMonth]);

  const isTheatrical = (ev: CalendarEventItem) => ev.kind === "theatrical";
  const isOtt = (ev: CalendarEventItem) =>
    ev.kind === "ott" || ev.kind === "digital" || ev.kind === "streaming_series";

  const filteredEvents = useMemo(() => {
    return events
      .filter((ev) => {
        if (activeCategory === "theatrical") {
          return isTheatrical(ev);
        }
        return isOtt(ev);
      })
      .filter((ev) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase().trim();
        return (
          ev.title.toLowerCase().includes(q) ||
          ev.platforms.some((p) => p.toLowerCase().includes(q)) ||
          ev.genres.some((g) => g.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [events, activeCategory, searchQuery]);

  const theatricalCount = useMemo(
    () => events.filter((e) => isTheatrical(e)).length,
    [events]
  );
  const ottCount = useMemo(
    () => events.filter((e) => isOtt(e)).length,
    [events]
  );

  return (
    <div className="mx-auto min-h-screen w-full max-w-6xl space-y-8 px-4 py-8 sm:py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-mono uppercase tracking-widest mb-3">
            <CalendarDays className="w-3.5 h-3.5" />
            <span>RELEASE CALENDAR</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl md:text-5xl font-bold text-[#EDEAE3]">
            CINEMA &amp; OTT RELEASES
          </h1>
          <p className="text-sm text-[#77777F] mt-1.5 max-w-xl">
            Verified theatrical release dates and regional OTT / digital release schedules.
          </p>
        </div>

        {/* Month & Region Controls */}
        <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#17171B] border border-white/10">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous Month"
              className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#EDEAE3] hover:bg-white/5 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2.5 text-xs font-cinzel font-bold text-[#EDEAE3] min-w-[130px] text-center">
              {monthLabel}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next Month"
              className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#EDEAE3] hover:bg-white/5 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#C5A46D]" />
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              aria-label="Select release region"
              className="px-3.5 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D] cursor-pointer"
            >
              {REGIONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      {/* Two-Category Switcher + Search */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-[#17171B]/80 border border-white/8">
        <div className="flex items-center p-1 rounded-xl bg-[#09090B] border border-white/10 self-start sm:self-auto max-w-full overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setActiveCategory("theatrical")}
            className={`px-3 sm:px-4 py-2 rounded-lg text-[11px] sm:text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
              activeCategory === "theatrical"
                ? "bg-[#C5A46D] text-[#09090B]"
                : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span>Theatrical ({theatricalCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveCategory("ott")}
            className={`px-3 sm:px-4 py-2 rounded-lg text-[11px] sm:text-xs font-semibold uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
              activeCategory === "ott"
                ? "bg-[#C5A46D] text-[#09090B]"
                : "text-[#77777F] hover:text-[#EDEAE3]"
            }`}
          >
            <Tv className="w-3.5 h-3.5 shrink-0" />
            <span>OTT Releases ({ottCount})</span>
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by title, genre, or platform..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
          />
        </div>
      </section>

      {/* Release List */}
      {isLoading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-xs text-[#77777F]">
          <Loader2 className="w-6 h-6 animate-spin text-[#C5A46D]" />
          <span>Loading {region} release dates...</span>
        </div>
      ) : errorMsg ? (
        <div className="p-8 rounded-2xl bg-[#17171B] border border-red-500/30 text-center text-xs text-red-300">
          {errorMsg}
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#17171B]/50 border border-white/8 text-center space-y-2">
          <p className="font-cinzel text-lg font-bold text-[#EDEAE3]">
            No {activeCategory === "theatrical" ? "theatrical" : "OTT"} releases found
          </p>
          <p className="text-xs text-[#77777F]">
            Try switching regions or clearing your search filter.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredEvents.map((ev) => {
            const href = `/${ev.mediaType}/${ev.slug || ev.tmdbId}`;
            const formattedDate = new Date(`${ev.date}T00:00:00`).toLocaleDateString(
              undefined,
              { weekday: "short", month: "short", day: "numeric", year: "numeric" }
            );
            return (
              <Link
                key={ev.id}
                href={href}
                className="flex items-center gap-4 p-3.5 sm:p-4 rounded-2xl bg-[#17171B]/90 border border-white/8 hover:border-[#C5A46D]/45 transition-all group"
              >
                <div className="relative w-14 sm:w-16 aspect-[2/3] rounded-xl overflow-hidden bg-[#09090B] border border-white/10 shrink-0">
                  <MediaImage
                    src={ev.posterUrl}
                    alt={ev.title}
                    title={ev.title}
                    type={ev.mediaType}
                    aspectRatio="poster"
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[10px] font-mono text-[#C5A46D]">
                      {activeCategory === "theatrical"
                        ? `Theatre: ${formattedDate}`
                        : `OTT: ${formattedDate}`}
                    </span>
                    <span className="text-[10px] font-mono uppercase text-[#77777F]">
                      {ev.mediaType === "tv" ? "TV" : "Film"} • {ev.language.toUpperCase()}
                    </span>
                  </div>

                  <h2 className="font-cinzel text-base sm:text-lg font-bold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors truncate">
                    {ev.title}
                  </h2>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#A1A1AA]">
                    {ev.genres.slice(0, 3).map((g) => (
                      <span key={g} className="px-2 py-0.5 rounded bg-white/5 text-[10px]">
                        {g}
                      </span>
                    ))}
                    {activeCategory === "ott" && (
                      <span className="text-[11px] font-mono text-[#C5A46D]">
                        {ev.platforms.length > 0
                          ? ev.platforms.join(", ")
                          : "Not announced"}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
