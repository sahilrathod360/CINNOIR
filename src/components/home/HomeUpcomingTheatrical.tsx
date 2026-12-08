"use client";

import Image from "next/image";
import Link from "next/link";
import { Calendar, Film, ArrowRight } from "lucide-react";
import { MediaItem } from "@/types";
import DynamicCountdown from "@/components/noirtracker/DynamicCountdown";
import { formatReleaseDate } from "@/lib/dateUtils";

interface HomeUpcomingTheatricalProps {
  items?: MediaItem[];
}

export default function HomeUpcomingTheatrical({ items }: HomeUpcomingTheatricalProps) {
  const upcomingMovies = items && items.length > 0 ? items : [];

  if (upcomingMovies.length === 0) {
    return null;
  }

  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
            <span className="text-xs uppercase font-medium tracking-[0.2em] text-[#C5A46D]">
              AWAITED PREMIERES
            </span>
          </div>
          <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3] tracking-tight">
            UPCOMING THEATRICAL RELEASES
          </h2>
        </div>

        <Link
          href="/noirtracker"
          className="text-xs text-[#C5A46D] hover:underline font-mono uppercase tracking-wider flex items-center gap-1.5"
        >
          <span>Track in NOIRTRACKER</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {upcomingMovies.slice(0, 3).map((movie) => (
          <div
            key={movie.id}
            className="group rounded-2xl overflow-hidden bg-[#17171B] border border-white/8 hover:border-[#C5A46D]/40 transition-all flex flex-col justify-between"
          >
            <div>
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#09090B]">
                <Image
                  src={
                    movie.backdropUrl.includes("image.tmdb.org/t/p/original/")
                      ? movie.backdropUrl.replace("/t/p/original/", "/t/p/w780/")
                      : movie.backdropUrl
                  }
                  alt={movie.title}
                  fill
                  loading="lazy"
                  unoptimized={movie.backdropUrl.includes("image.tmdb.org")}
                  className="object-cover group-hover:scale-105 transition-transform duration-500 opacity-80"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#17171B] via-transparent to-black/30" />
                <div className="absolute top-3 left-3 text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-black/80 text-[#C5A46D] border border-white/10">
                  {movie.releaseType || "Theatrical"}
                </div>
              </div>

              <div className="p-5 space-y-3">
                <h3 className="font-cinzel text-xl font-bold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors">
                  {movie.title}
                </h3>
                <div className="text-xs text-[#77777F]">
                  Release Date: {formatReleaseDate(movie.releaseDate)}
                </div>
                <p className="text-xs text-[#EDEAE3]/80 line-clamp-2 leading-relaxed">
                  {movie.synopsis}
                </p>
              </div>
            </div>

            <div className="p-5 pt-0">
              <div className="pt-3 border-t border-white/5">
                <DynamicCountdown targetDate={movie.releaseDate} compact={true} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
