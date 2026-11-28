"use client";

import { useRef } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { MediaItem } from "@/types";
import MediaPosterCard from "./MediaPosterCard";

interface MediaHorizontalRowProps {
  title: string;
  subtitle?: string;
  items: MediaItem[];
  viewAllLink?: string;
  badge?: string;
}

export default function MediaHorizontalRow({
  title,
  subtitle,
  items,
  viewAllLink,
  badge,
}: MediaHorizontalRowProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (!scrollContainerRef.current) return;
    const { scrollLeft, clientWidth } = scrollContainerRef.current;
    const offset = direction === "left" ? -clientWidth * 0.75 : clientWidth * 0.75;
    scrollContainerRef.current.scrollTo({
      left: scrollLeft + offset,
      behavior: "smooth",
    });
  };

  return (
    <section
      className="relative w-full min-w-0 max-w-full overflow-hidden py-5 sm:py-8"
      style={{ contentVisibility: "auto", containIntrinsicSize: "400px" }}
    >
      {/* Section Header */}
      <div className="flex items-end justify-between gap-3 mb-4 sm:mb-5 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-cinzel text-lg sm:text-2xl font-bold tracking-tight text-[#EDEAE3] break-words">
              {title}
            </h2>
            {badge && (
              <span className="text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full bg-[#722D35]/60 text-[#EDEAE3] border border-[#722D35]">
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs sm:text-sm text-[#77777F] mt-1">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2">
          {viewAllLink && (
            <Link
              href={viewAllLink}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#C5A46D] hover:text-[#DFCA9F] font-medium mr-2 transition-colors"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}

          {/* Scroll Arrows */}
          <button
            onClick={() => scroll("left")}
            className="w-8 h-8 rounded-full border border-white/10 bg-[#17171B]/80 hover:bg-[#222228] hover:border-[#C5A46D]/40 text-[#EDEAE3] flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Scroll left"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => scroll("right")}
            className="w-8 h-8 rounded-full border border-white/10 bg-[#17171B]/80 hover:bg-[#222228] hover:border-[#C5A46D]/40 text-[#EDEAE3] flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Scroll right"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Horizontal Carousel */}
      <div
        ref={scrollContainerRef}
        className="flex items-stretch gap-3 sm:gap-5 w-full max-w-7xl mx-auto overflow-x-auto no-scrollbar px-4 sm:px-6 lg:px-8 scroll-smooth py-2"
      >
        {items.map((item) => (
          <div
            key={item.id}
            className="w-[136px] sm:w-[185px] md:w-[210px] shrink-0"
          >
            <MediaPosterCard media={item} />
          </div>
        ))}
      </div>
    </section>
  );
}
