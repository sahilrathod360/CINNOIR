"use client";

import { useState } from "react";
import Image from "next/image";
import { Film, Tv, ImageOff } from "lucide-react";

interface MediaImageProps {
  src?: string | null;
  alt: string;
  fill?: boolean;
  width?: number;
  height?: number;
  className?: string;
  priority?: boolean;
  sizes?: string;
  title?: string;
  type?: "movie" | "tv";
  mediaType?: "movie" | "tv" | string;
  aspectRatio?: "poster" | "backdrop" | "square";
}

export default function MediaImage({
  src,
  alt,
  fill = true,
  width,
  height,
  className = "",
  priority = false,
  sizes,
  title,
  type = "movie",
  mediaType,
  aspectRatio = "poster",
}: MediaImageProps) {
  const [hasError, setHasError] = useState(false);
  const activeType = mediaType || type;

  // Normalize relative TMDB image paths and filter out invalid sources
  const rawSrc = typeof src === "string" ? src.trim() : "";
  const resolvedSrc =
    rawSrc.startsWith("/") &&
    !rawSrc.startsWith("/icons") &&
    !rawSrc.startsWith("/images")
      ? `https://image.tmdb.org/t/p/${aspectRatio === "backdrop" ? "w1280" : "w500"}${rawSrc}`
      : rawSrc;

  const isValidSrc =
    resolvedSrc !== "" &&
    !resolvedSrc.includes("undefined") &&
    !resolvedSrc.includes("null");

  const bypassNextProxy =
    resolvedSrc.includes("image.tmdb.org") || resolvedSrc.startsWith("data:");

  if (!isValidSrc || hasError) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center p-3 text-center bg-gradient-to-br from-[#17171B] via-[#121215] to-[#09090B] border border-white/5 select-none ${
          aspectRatio === "poster" ? "aspect-[2/3]" : aspectRatio === "backdrop" ? "aspect-video" : "aspect-square"
        } ${className}`}
      >
        <div className="w-9 h-9 rounded-xl bg-[#09090B] border border-[#C5A46D]/20 flex items-center justify-center mb-2 shadow-inner">
          {activeType === "tv" ? (
            <Tv className="w-4 h-4 text-[#C5A46D]/80" />
          ) : (
            <Film className="w-4 h-4 text-[#C5A46D]/80" />
          )}
        </div>
        <span className="font-cinzel text-xs font-semibold text-[#EDEAE3] line-clamp-2 px-1 tracking-tight">
          {title || alt}
        </span>
        <span className="text-[9px] uppercase tracking-[0.2em] text-[#77777F] mt-1 font-mono">
          CINNOIR ARCHIVE
        </span>
      </div>
    );
  }

const BLUR_DATA_URL =
  "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjYwIiBmaWxsPSIjMTcxNzFCIi8+PC9zdmc+";

  if (fill) {
    return (
      <Image
        src={resolvedSrc}
        alt={alt}
        fill
        unoptimized={bypassNextProxy}
        placeholder="blur"
        blurDataURL={BLUR_DATA_URL}
        sizes={sizes || "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"}
        priority={priority}
        onError={() => setHasError(true)}
        className={className}
      />
    );
  }

  return (
    <Image
      src={resolvedSrc}
      alt={alt}
      width={width || 500}
      height={height || 750}
      unoptimized={bypassNextProxy}
      placeholder="blur"
      blurDataURL={BLUR_DATA_URL}
      priority={priority}
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
