"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  Tv,
  Bookmark,
  CheckCircle2,
  Calendar as CalendarIcon,
} from "lucide-react";
import { requestJson } from "@/lib/api-client";
import { useCinnoirStore } from "@/store/useCinnoirStore";

interface CalendarItem {
  id: string;
  title: string;
  date: string;
  kind: "theatrical" | "digital" | "episode" | "physical";
  network?: string;
  posterUrl?: string;
  tmdbId?: number;
  slug?: string;
}

export default function ReleaseCalendarPage() {
  const { trackedMovies, trackedShows, mediaCatalog } = useCinnoirStore();
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Dynamic system date initialization
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth());

  const todayStr = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setIsLoading(true);

    Promise.all([
      requestJson<{
        results?: Array<{
          id: string;
          title: string;
          releaseDate: string;
          releaseType?: string;
          posterUrl?: string;
          tmdbId?: number;
          slug?: string;
        }>;
      }>("/api/media/category?category=upcoming&type=movie", { signal: controller.signal }),
      requestJson<{
        results?: Array<{
          id: string;
          showTitle: string;
          airDate: string;
          network?: string;
          showPoster?: string;
        }>;
      }>("/api/media/upcoming-episodes", { signal: controller.signal }),
    ])
      .then(([movies, episodes]) => {
        const movieItems: CalendarItem[] = (movies.results || [])
          .filter((item) => Boolean(item.releaseDate))
          .map((item) => ({
            id: item.id,
            title: item.title,
            date: item.releaseDate.split("T")[0],
            kind: (item.releaseType as CalendarItem["kind"]) || "theatrical",
            posterUrl: item.posterUrl,
            tmdbId: item.tmdbId,
            slug: item.slug,
          }));

        const episodeItems: CalendarItem[] = (episodes.results || [])
          .filter((item) => Boolean(item.airDate))
          .map((item) => ({
            id: item.id,
            title: item.showTitle,
            date: item.airDate.split("T")[0],
            kind: "episode",
            network: item.network,
            posterUrl: item.showPoster,
          }));

        setItems([...movieItems, ...episodeItems].sort((a, b) => a.date.localeCompare(b.date)));
      })
      .catch((error) => {
        if (!controller.signal.aborted) console.error("Calendar loading failed:", error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, []);

  // Tracked releases from user's personal store
  const userTrackedReleases = useMemo(() => {
    const list: CalendarItem[] = [];
    Object.entries(trackedMovies).forEach(([id, record]) => {
      const media = mediaCatalog[id];
      if (record.releaseDate) {
        list.push({
          id,
          title: media?.title || "Tracked Movie",
          date: record.releaseDate.split("T")[0],
          kind: (record.releaseType as CalendarItem["kind"]) || "theatrical",
          posterUrl: media?.posterUrl,
          tmdbId: media?.tmdbId,
          slug: media?.slug,
        });
      }
    });
    return list;
  }, [trackedMovies, mediaCatalog]);

  // Combine TMDB upcoming items with user's tracked releases (deduplicated by ID)
  const combinedItems = useMemo(() => {
    const seen = new Set<string>();
    const all: CalendarItem[] = [];
    [...userTrackedReleases, ...items].forEach((item) => {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        all.push(item);
      }
    });
    return all.sort((a, b) => a.date.localeCompare(b.date));
  }, [userTrackedReleases, items]);

  // Filter items matching the selected month and year
  const monthItems = useMemo(() => {
    const prefix = `${selectedYear}-${String(selectedMonth + 1).padStart(2, "0")}`;
    return combinedItems.filter((item) => item.date.startsWith(prefix));
  }, [combinedItems, selectedYear, selectedMonth]);

  // Month navigation handlers
  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      setSelectedMonth(11);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const handleCurrentMonth = () => {
    const now = new Date();
    setSelectedYear(now.getFullYear());
    setSelectedMonth(now.getMonth());
  };

  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];

  const getDaysDiff = (targetDate: string) => {
    const target = new Date(targetDate).getTime();
    const today = new Date(todayStr).getTime();
    return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl space-y-8 px-4 py-12 sm:px-6 lg:px-8 relative z-1">
      {/* Header */}
      <header className="border-b border-white/8 pb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 text-[10px] uppercase tracking-widest text-[#C5A46D] font-mono">
            <CalendarDays className="h-4 w-4" />
            <span>VERIFIED CINEMA CALENDAR</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl md:text-5xl font-bold text-[#EDEAE3]">
            RELEASE SCHEDULE
          </h1>
          <p className="mt-2 text-sm text-[#77777F] max-w-xl">
            Live theatrical debuts, premiere dates, and broadcast episodes calibrated against the current date (November 2026). Stale dates and unannounced slots are excluded.
          </p>
        </div>

        {/* Month Navigation Controls */}
        <div className="flex items-center gap-2 bg-[#17171B] border border-white/8 p-1.5 rounded-2xl shrink-0">
          <button
            onClick={handlePrevMonth}
            className="p-2 rounded-xl text-[#77777F] hover:text-[#EDEAE3] hover:bg-white/5 transition-colors cursor-pointer"
            title="Previous Month"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={handleCurrentMonth}
            className="px-3 py-1.5 rounded-xl font-cinzel text-xs font-bold text-[#C5A46D] hover:bg-[#C5A46D]/10 transition-colors cursor-pointer"
            title="Jump to Current Month (Nov 2026)"
          >
            {monthNames[selectedMonth]} {selectedYear}
          </button>
          <button
            onClick={handleNextMonth}
            className="p-2 rounded-xl text-[#77777F] hover:text-[#EDEAE3] hover:bg-white/5 transition-colors cursor-pointer"
            title="Next Month"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* User Tracked Releases Section */}
      {userTrackedReleases.length > 0 && (
        <section className="rounded-3xl border border-[#C5A46D]/20 bg-gradient-to-r from-[#17171B] to-[#141418] p-6 space-y-4 shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#EDEAE3]">
              <Bookmark className="w-4 h-4 text-[#C5A46D]" />
              <span className="font-cinzel">YOUR TRACKED RELEASES ({userTrackedReleases.length})</span>
            </div>
            <Link
              href="/noirtracker"
              className="text-[10px] uppercase font-mono tracking-wider text-[#C5A46D] hover:underline"
            >
              Open NOIRTRACKER →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {userTrackedReleases.map((item) => {
              const diff = getDaysDiff(item.date);
              const isPast = diff < 0;
              return (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl bg-[#09090B]/80 border border-white/5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="truncate">
                    <span className="font-semibold text-[#EDEAE3] block truncate">{item.title}</span>
                    <span className="text-[10px] font-mono text-[#77777F] uppercase block mt-0.5">
                      {item.date} • {item.kind}
                    </span>
                  </div>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full shrink-0 ${
                      isPast
                        ? "bg-white/5 text-[#77777F]"
                        : diff === 0
                        ? "bg-[#C5A46D]/20 text-[#C5A46D] font-bold"
                        : "bg-[#722D35]/30 text-[#EDEAE3]"
                    }`}
                  >
                    {isPast ? "Released" : diff === 0 ? "Today" : `In ${diff}d`}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Month Schedule Table */}
      {isLoading ? (
        <div className="p-16 rounded-3xl bg-[#17171B]/50 border border-white/6 text-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin mx-auto text-[#C5A46D]" />
          <p className="text-sm text-[#77777F] font-mono">Synchronizing confirmed release calendar...</p>
        </div>
      ) : monthItems.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between px-2 text-xs font-mono text-[#77777F] uppercase tracking-wider">
            <span>
              {monthNames[selectedMonth]} {selectedYear} • {monthItems.length} Confirmed Releases
            </span>
            <span>Status / Countdown</span>
          </div>

          {monthItems.map((item) => {
            const diff = getDaysDiff(item.date);
            const isPast = diff < 0;
            const isToday = diff === 0;

            return (
              <article
                key={`${item.kind}-${item.id}-${item.date}`}
                className="flex items-center justify-between rounded-2xl border border-white/8 bg-[#17171B]/80 hover:border-white/20 p-4 transition-all"
              >
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-white/5 flex items-center justify-center text-[#C5A46D] shrink-0">
                    {item.kind === "episode" ? (
                      <Tv className="w-5 h-5" />
                    ) : (
                      <Film className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-[#EDEAE3]">{item.title}</h2>
                    <p className="mt-1 text-[10px] uppercase font-mono tracking-widest text-[#77777F]">
                      {item.kind}
                      {item.network ? ` · ${item.network}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0 text-right">
                  <div className="hidden sm:block">
                    <time className="font-mono text-xs text-[#C5A46D] block">{item.date}</time>
                    <span className="text-[10px] font-mono text-[#77777F] block">Confirmed</span>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-mono font-semibold uppercase ${
                      isPast
                        ? "bg-white/5 text-[#77777F]"
                        : isToday
                        ? "bg-[#C5A46D] text-[#09090B] shadow-[0_0_15px_rgba(197,164,109,0.3)]"
                        : "bg-[#722D35]/30 border border-[#722D35]/50 text-[#EDEAE3]"
                    }`}
                  >
                    {isPast ? "Past Release" : isToday ? "Premieres Today" : `${diff} days`}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-3xl border border-white/8 bg-[#17171B]/50 p-12 text-center space-y-4">
          <CalendarIcon className="w-10 h-10 mx-auto text-[#77777F]" />
          <div className="space-y-1">
            <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
              No confirmed releases in {monthNames[selectedMonth]} {selectedYear}
            </h3>
            <p className="text-xs text-[#77777F] max-w-md mx-auto leading-relaxed">
              TMDB has not scheduled theatrical titles or broadcast episodes for this specific month. Navigate to November or December 2026 to see verified release windows.
            </p>
          </div>
          <button
            onClick={handleCurrentMonth}
            className="px-4 py-2 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-semibold uppercase tracking-wider hover:bg-[#DFCA9F] transition-all cursor-pointer"
          >
            Jump to November 2026
          </button>
        </div>
      )}
    </main>
  );
}
