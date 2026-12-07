"use client";

import Link from "next/link";
import Image from "next/image";
import { Check, Star, Layers } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";

interface CollectionPart {
  id: string;
  tmdbId: number;
  slug: string;
  title: string;
  releaseYear: number;
  releaseDate: string;
  posterUrl: string;
}

interface FranchiseCollectionSectionProps {
  currentTmdbId: number;
  collection?: {
    id: number;
    name: string;
    posterUrl?: string;
    backdropUrl?: string;
    parts: CollectionPart[];
  };
}

export default function FranchiseCollectionSection({
  currentTmdbId,
  collection,
}: FranchiseCollectionSectionProps) {
  const isHydrated = useHydrated();
  const { watchedMediaIds, userRatings, trackedMovies } = useCinnoirStore();

  if (!collection || !collection.parts || collection.parts.length < 2) {
    return null;
  }

  const isPartWatched = (part: CollectionPart) => {
    if (!isHydrated) return false;
    return Boolean(
      watchedMediaIds[part.id] ||
        userRatings[part.id]?.rating ||
        userRatings[String(part.tmdbId)]?.rating ||
        trackedMovies[part.id]?.isWatched
    );
  };

  const getPartRating = (part: CollectionPart) => {
    if (!isHydrated) return undefined;
    return (
      userRatings[part.id]?.rating ??
      userRatings[String(part.tmdbId)]?.rating ??
      undefined
    );
  };

  const watchedCount = isHydrated
    ? collection.parts.filter((p) => isPartWatched(p)).length
    : 0;
  const pct = Math.round((watchedCount / collection.parts.length) * 100);

  return (
    <section className="pt-8 border-t border-[#24272B] space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#92979E]">
            <Layers className="w-3.5 h-3.5 text-[#A62633]" />
            <span>Franchise Collection · Release Order</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#E4E5E7]">
            {collection.name}
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-[#92979E]">
            {watchedCount}/{collection.parts.length} watched ({pct}%)
          </span>
          <div className="w-24 h-1.5 rounded-full bg-[#111214] border border-[#24272B] overflow-hidden">
            <div
              className="h-full bg-[#791B24] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
        {collection.parts.map((part, idx) => {
          const isCurrent = part.tmdbId === currentTmdbId;
          const watched = isPartWatched(part);
          const rating = getPartRating(part);

          return (
            <Link
              key={part.id}
              href={`/movie/${part.slug}`}
              className={`group space-y-2 ${isCurrent ? "opacity-100" : "opacity-90 hover:opacity-100"}`}
            >
              <div
                className={`relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-[#111214] border transition-colors ${
                  isCurrent
                    ? "border-[#A62633]"
                    : "border-[#24272B] group-hover:border-[#92979E]/60"
                }`}
              >
                <Image
                  src={part.posterUrl}
                  alt={part.title}
                  fill
                  loading="lazy"
                  sizes="(max-width: 640px) 46vw, (max-width: 1024px) 24vw, 16vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono text-[#E4E5E7]">
                  #{idx + 1}
                </span>
                {watched && (
                  <span
                    className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#791B24] text-[#E4E5E7] flex items-center justify-center"
                    title="Watched"
                  >
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#E4E5E7] truncate group-hover:text-white">
                  {part.title}
                </div>
                <div className="flex items-center justify-between text-[11px] text-[#92979E]">
                  <span>{part.releaseYear || "TBA"}</span>
                  {rating && (
                    <span className="inline-flex items-center gap-0.5 text-[#E4E5E7] font-mono">
                      <Star className="w-2.5 h-2.5 fill-[#E4E5E7]" />
                      {rating}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
