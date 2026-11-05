"use client";

import Link from "next/link";
import Image from "next/image";
import { Bookmark, CheckCircle2, ArrowRight, Layers, Clock } from "lucide-react";
import { useCinnoirStore, INITIAL_WATCHLIST } from "@/store/useCinnoirStore";
import { MOCK_MEDIA } from "@/data/mockData";
import { useHydrated } from "@/hooks/useHydrated";

export default function HomeWatchlistShowcase() {
  const isHydrated = useHydrated();
  const { watchlist } = useCinnoirStore();
  const activeWatchlist = isHydrated ? watchlist : INITIAL_WATCHLIST;
  const watchlistEntries = Object.entries(activeWatchlist).slice(0, 4);

  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      <div className="p-8 sm:p-10 rounded-3xl bg-gradient-to-br from-[#17171B] via-[#141418] to-[#09090B] border border-white/8 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
        <div className="space-y-4 max-w-xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[#C5A46D] text-[10px] font-semibold tracking-widest uppercase">
            <Bookmark className="w-3.5 h-3.5" />
            <span>FOUR-SHELF CELLULOID VAULT</span>
          </div>

          <h2 className="font-cinzel text-2xl sm:text-3xl lg:text-4xl font-bold text-[#EDEAE3]">
            ORGANIZE YOUR VIEWING VOYAGE
          </h2>

          <p className="text-xs sm:text-sm text-[#77777F] leading-relaxed">
            Separate what you intend to watch from active series and finished masterworks. Our four-tier structure (*Want to Watch*, *Watching*, *Watched*, *Dropped*) keeps your library immaculate with local persistence.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/watchlist"
              className="px-6 py-3 rounded-xl bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] font-semibold text-xs uppercase tracking-wider transition-all flex items-center gap-2 border border-white/10"
            >
              <span>View Your Library ({Object.keys(activeWatchlist).length})</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Visual Mini Shelves Collage */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
          {watchlistEntries.map(([id, item]) => {
            const media = MOCK_MEDIA.find((m) => m.id === id);
            if (!media) return null;
            return (
              <div
                key={id}
                className="relative aspect-[2/3] w-28 sm:w-32 rounded-xl overflow-hidden bg-[#09090B] border border-white/10 shadow-lg group"
              >
                <Image src={media.posterUrl} alt={media.title} fill className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-2">
                  <span className="text-[9px] uppercase font-mono text-[#C5A46D] truncate">
                    {item.status.replace("_", " ")}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
