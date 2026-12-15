"use client";

import Image from "next/image";
import Link from "next/link";
import { Calendar, Tv, ArrowRight } from "lucide-react";
import DynamicCountdown from "@/components/noirtracker/DynamicCountdown";

interface UpcomingEpisodeLineupItem {
  id: string;
  showTitle: string;
  showId: string;
  showPoster: string;
  seasonNumber: number;
  episodeNumber: number;
  episodeTitle: string;
  airDate: string;
  synopsis: string;
  network: string;
  stillUrl: string;
}

interface HomeUpcomingTVEpisodesProps {
  items?: UpcomingEpisodeLineupItem[];
}

export default function HomeUpcomingTVEpisodes({ items }: HomeUpcomingTVEpisodesProps) {
  const lineup = items && items.length > 0 ? items : [];

  if (lineup.length === 0) {
    return null;
  }

  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
            <span className="text-xs uppercase font-medium tracking-[0.2em] text-[#C5A46D]">
              BROADCAST LINEUP
            </span>
          </div>
          <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3] tracking-tight">
            UPCOMING TV EPISODES
          </h2>
        </div>

        <Link
          href="/noirtracker"
          className="text-xs text-[#C5A46D] hover:underline font-mono uppercase tracking-wider flex items-center gap-1.5"
        >
          <span>Full Episode Calendar</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {lineup.map((item) => (
          <div
            key={item.id}
            className="p-5 rounded-2xl bg-[#17171B] border border-white/8 space-y-4 flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-[#09090B]">
                <Image
                  src={item.stillUrl || item.showPoster}
                  alt={item.episodeTitle}
                  fill
                  loading="lazy"
                  unoptimized={(item.stillUrl || item.showPoster).includes("image.tmdb.org")}
                  className="object-cover"
                />
                <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/80 backdrop-blur-md text-[10px] font-mono text-[#C5A46D]">
                  {item.network || "TV"}
                </div>
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase text-[#77777F] block">
                  {item.showTitle} • S{item.seasonNumber} E{item.episodeNumber}
                </span>
                <h4 className="font-cinzel text-base font-bold text-[#EDEAE3]">
                  &quot;{item.episodeTitle}&quot;
                </h4>
                <p className="text-xs text-[#77777F] line-clamp-2 mt-1">
                  {item.synopsis}
                </p>
              </div>
            </div>

            <div className="pt-3 border-t border-white/5 space-y-1.5">
              <span className="text-[10px] uppercase font-mono tracking-wider text-[#77777F] block">
                Air Countdown:
              </span>
              <DynamicCountdown targetDate={item.airDate} compact={true} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
