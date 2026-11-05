"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Loader2 } from "lucide-react";
import { requestJson } from "@/lib/api-client";
import { useCinnoirStore } from "@/store/useCinnoirStore";

interface CalendarItem { id: string; title: string; date: string; kind: string; network?: string }

export default function ReleaseCalendarPage() {
  const { trackedMovies, trackedShows, mediaCatalog } = useCinnoirStore();
  const [items, setItems] = useState<CalendarItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      requestJson<{ results?: Array<{ id: string; title: string; releaseDate: string; releaseType?: string }> }>("/api/media/category?category=upcoming&type=movie", { signal: controller.signal }),
      requestJson<{ results?: Array<{ id: string; showTitle: string; airDate: string; network?: string }> }>("/api/media/upcoming-episodes", { signal: controller.signal }),
    ]).then(([movies, episodes]) => {
      const movieItems = (movies.results || []).filter((item) => item.releaseDate).map((item) => ({ id: item.id, title: item.title, date: item.releaseDate, kind: item.releaseType || "theatrical" }));
      const episodeItems = (episodes.results || []).filter((item) => item.airDate).map((item) => ({ id: item.id, title: item.showTitle, date: item.airDate, kind: "episode", network: item.network }));
      setItems([...movieItems, ...episodeItems].sort((a, b) => a.date.localeCompare(b.date)));
    }).catch((error) => { if (!controller.signal.aborted) console.error("Calendar loading failed:", error); }).finally(() => { if (!controller.signal.aborted) setIsLoading(false); });
    return () => controller.abort();
  }, []);
  const trackedItems = useMemo(() => Object.keys(trackedMovies).map((id) => mediaCatalog[id]).filter(Boolean), [trackedMovies, mediaCatalog]);
  return (
    <main className="mx-auto min-h-screen w-full max-w-5xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <header className="border-b border-white/8 pb-8"><div className="mb-3 inline-flex items-center gap-2 text-[10px] uppercase tracking-widest text-[#C5A46D]"><CalendarDays className="h-4 w-4" /> Verified schedule</div><h1 className="font-cinzel text-4xl font-bold text-[#EDEAE3]">Release calendar</h1><p className="mt-2 text-sm text-[#77777F]">Confirmed TMDB theatrical releases and broadcast episodes. Unannounced dates are omitted rather than guessed.</p></header>
      {trackedItems.length > 0 && <section className="rounded-2xl border border-[#C5A46D]/20 bg-[#17171B]/70 p-5"><h2 className="font-cinzel text-lg font-bold text-[#EDEAE3]">Your tracked releases</h2><div className="mt-3 flex flex-wrap gap-2">{trackedItems.map((item) => <span key={item.id} className="rounded-lg bg-[#09090B] px-3 py-2 text-xs text-[#C5A46D]">{item.title} · {item.releaseDate || "Date pending"}</span>)}</div></section>}
      {isLoading ? <Loader2 className="h-6 w-6 animate-spin text-[#C5A46D]" /> : <div className="space-y-3">{items.map((item) => <article key={`${item.kind}-${item.id}`} className="flex items-center justify-between rounded-xl border border-white/8 bg-[#17171B]/70 p-4"><div><h2 className="text-sm font-semibold text-[#EDEAE3]">{item.title}</h2><p className="mt-1 text-[10px] uppercase tracking-widest text-[#77777F]">{item.kind}{item.network ? ` · ${item.network}` : ""}</p></div><time className="font-mono text-xs text-[#C5A46D]">{item.date}</time></article>)}{items.length === 0 && <p className="rounded-2xl border border-white/8 p-8 text-center text-sm text-[#77777F]">No confirmed upcoming dates are available right now.</p>}</div>}
    </main>
  );
}
