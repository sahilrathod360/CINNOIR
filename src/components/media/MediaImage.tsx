"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { Film, Tv } from "lucide-react";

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

const BLUR_DATA_URL =
  "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNjAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+PHJlY3Qgd2lkdGg9IjQwIiBoZWlnaHQ9IjYwIiBmaWxsPSIjMTMxMzE3Ii8+PC9zdmc+";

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
  const activeType = mediaType || type;

  // Normalize relative TMDB image paths and select appropriate resolution for the slot
  const rawSrc = typeof src === "string" ? src.trim() : "";
  const targetSize =
    aspectRatio === "backdrop"
      ? priority
        ? "w1280"
        : "w780"
      : aspectRatio === "square" || (width && width <= 160)
      ? "w185"
      : "w342";

  let resolvedSrc =
    rawSrc.startsWith("/") &&
    !rawSrc.startsWith("/icons") &&
    !rawSrc.startsWith("/images")
      ? `https://image.tmdb.org/t/p/${targetSize}${rawSrc}`
      : rawSrc;

  if (resolvedSrc.includes("image.tmdb.org/t/p/") && !priority) {
    resolvedSrc = resolvedSrc.replace(
      /\/t\/p\/(original|w1280|w780|w500)\//,
      `/t/p/${targetSize}/`
    );
  }

  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    setFailedSrc(null);
  }, [resolvedSrc]);

  const isValidSrc =
    resolvedSrc !== "" &&
    !resolvedSrc.includes("undefined") &&
    !resolvedSrc.includes("null") &&
    !resolvedSrc.includes("placeholder.jpg");

  const hasError = failedSrc === resolvedSrc;
  const bypassNextProxy =
    resolvedSrc.includes("image.tmdb.org") || resolvedSrc.startsWith("data:");

  if (!isValidSrc || hasError) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center p-3 text-center bg-[#131317] border border-white/8 select-none ${
          aspectRatio === "poster" ? "aspect-[2/3]" : aspectRatio === "backdrop" ? "aspect-video" : "aspect-square"
        } ${className}`}
      >
        <div className="w-8 h-8 rounded-md bg-[#0B0B0E] border border-white/10 flex items-center justify-center mb-2">
          {activeType === "tv" ? (
            <Tv className="w-4 h-4 text-[#8E8E98]" />
          ) : (
            <Film className="w-4 h-4 text-[#8E8E98]" />
          )}
        </div>
        <span className="text-xs font-medium text-[#D4D4D8] line-clamp-2 px-1">
          {title || alt}
        </span>
        <span className="text-[10px] text-[#77777F] mt-1">
          Poster unavailable
        </span>
      </div>
    );
  }

  if (fill) {
    return (
      <Image
        key={resolvedSrc}
        src={resolvedSrc}
        alt={alt}
        fill
        unoptimized={bypassNextProxy}
        placeholder="blur"
        blurDataURL={BLUR_DATA_URL}
        sizes={sizes || "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"}
        priority={priority}
        onError={() => setFailedSrc(resolvedSrc)}
        className={className}
      />
    );
  }

  return (
    <Image
      key={resolvedSrc}
      src={resolvedSrc}
      alt={alt}
      width={width || 500}
      height={height || 750}
      unoptimized={bypassNextProxy}
      placeholder="blur"
      blurDataURL={BLUR_DATA_URL}
      priority={priority}
      onError={() => setFailedSrc(resolvedSrc)}
      className={className}
    />
  );
}
