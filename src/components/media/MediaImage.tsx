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

  // Filter out any broken or empty image sources
  const isValidSrc =
    src &&
    typeof src === "string" &&
    src.trim() !== "" &&
    !src.includes("undefined") &&
    !src.includes("null");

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

  if (fill) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes || "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"}
        priority={priority}
        onError={() => setHasError(true)}
        className={className}
      />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width || 500}
      height={height || 750}
      priority={priority}
      onError={() => setHasError(true)}
      className={className}
    />
  );
}
