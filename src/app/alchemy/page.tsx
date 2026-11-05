"use client";

import { useMemo, useState } from "react";
import { Beaker, Sparkles } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import MediaPosterCard from "@/components/media/MediaPosterCard";

export default function WatchlistAlchemyPage() {
  const { mediaCatalog } = useCinnoirStore();
  const items = Object.values(mediaCatalog);
  const [firstId, setFirstId] = useState(items[0]?.id || "");
  const [secondId, setSecondId] = useState(items[1]?.id || "");
  const first = mediaCatalog[firstId];
  const second = mediaCatalog[secondId];
  const result = useMemo(() => {
    if (!first || !second) return null;
    const sharedGenres = first.genres.filter((genre) => second.genres.includes(genre));
    const sharedThemes = first.themes.filter((theme) => second.themes.includes(theme));
    return items
      .filter((item) => item.id !== first.id && item.id !== second.id)
      .map((item) => ({
        item,
        score: item.genres.filter((genre) => sharedGenres.includes(genre)).length * 3 +
          item.themes.filter((theme) => sharedThemes.includes(theme)).length * 2 +
          (item.type === first.type || item.type === second.type ? 1 : 0),
      }))
      .sort((a, b) => b.score - a.score)[0];
  }, [first, second, items]);
  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <header className="border-b border-white/8 pb-8"><div className="mb-3 inline-flex items-center gap-2 text-[10px] uppercase tracking-widest text-[#C5A46D]"><Beaker className="h-4 w-4" /> Metadata alchemy</div><h1 className="font-cinzel text-4xl font-bold text-[#EDEAE3]">Watchlist Alchemy</h1><p className="mt-2 text-sm text-[#77777F]">Combine two real catalogue titles and discover a third through shared genres, themes, and format.</p></header>
      <div className="grid gap-4 md:grid-cols-2"><select value={firstId} onChange={(event) => setFirstId(event.target.value)} className="rounded-xl border border-white/10 bg-[#17171B] p-3 text-sm text-[#EDEAE3]">{items.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select><select value={secondId} onChange={(event) => setSecondId(event.target.value)} className="rounded-xl border border-white/10 bg-[#17171B] p-3 text-sm text-[#EDEAE3]">{items.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}</select></div>
      {result ? <section className="rounded-2xl border border-[#C5A46D]/30 bg-[#17171B]/80 p-6"><div className="mb-4 flex items-center gap-2 text-[#C5A46D]"><Sparkles className="h-4 w-4" /> The connection</div><p className="mb-5 text-sm text-[#77777F]">Shared signals: {[...first.genres.filter((genre) => second.genres.includes(genre)), ...first.themes.filter((theme) => second.themes.includes(theme))].join(", ") || "adjacent narrative metadata"}.</p><div className="max-w-[220px]"><MediaPosterCard media={result.item} /></div></section> : <p className="rounded-2xl border border-white/8 p-8 text-center text-sm text-[#77777F]">Add more catalogue titles to use Alchemy.</p>}
    </main>
  );
}
