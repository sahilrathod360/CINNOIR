"use client";

import Link from "next/link";
import { Star, CheckCircle, Bookmark, Clock, Film } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";

export default function HomeRecentActivity() {
  const isHydrated = useHydrated();
  const { userRatings, watchlist, trackedShows, mediaCatalog } = useCinnoirStore();

  const ratedItems = Object.values(userRatings);
  const watchlistItems = Object.values(watchlist);

  const activities = [
    ...ratedItems.map((r) => ({
      id: `rate-${r.mediaId}`,
      action: "Rated",
      mediaId: r.mediaId,
      time: r.ratedAt,
      badge: `${r.rating}.0 ★`,
      icon: Star,
    })),
    ...watchlistItems.map((w) => ({
      id: `watch-${w.mediaId}`,
      action: w.status === "watched" ? "Marked as Watched" : "Added to Watchlist",
      mediaId: w.mediaId,
      time: w.addedAt,
      badge: w.status.replace(/_/g, " "),
      icon: Bookmark,
    })),
  ]
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, 4);

  if (!isHydrated || activities.length === 0) {
    return null;
  }

  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
            <span className="text-xs uppercase font-medium tracking-[0.2em] text-[#C5A46D]">
              PERSONAL JOURNAL STREAM
            </span>
          </div>
          <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3] tracking-tight">
            YOUR RECENT CURATION ACTIVITY
          </h2>
        </div>

        <span className="text-xs text-[#77777F] font-mono">Real-time Personal Pulses</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {activities.map((act) => {
          const media = mediaCatalog[act.mediaId];
          const title = media?.title || "Film Title";
          const href = media ? `/${media.type}/${media.slug}` : "/discover";

          return (
            <div
              key={act.id}
              className="p-4 rounded-xl bg-[#17171B] border border-white/6 hover:border-white/15 transition-all flex items-start gap-3"
            >
              <div className="w-9 h-9 rounded-full bg-[#222228] flex items-center justify-center shrink-0 border border-white/10 text-[#C5A46D]">
                <act.icon className="w-4 h-4" />
              </div>

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[#EDEAE3] truncate">{act.action}</span>
                  <span className="text-[10px] text-[#77777F]">
                    {new Date(act.time).toLocaleDateString("en-US")}
                  </span>
                </div>
                <div className="text-xs text-[#77777F] truncate">
                  <Link
                    href={href}
                    className="text-[#EDEAE3] hover:text-[#C5A46D] font-medium transition-colors"
                  >
                    {title}
                  </Link>
                </div>
                <div className="pt-1">
                  <span className="text-[9.5px] font-mono px-2 py-0.5 rounded bg-white/5 text-[#C5A46D] border border-white/5 capitalize">
                    {act.badge}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
