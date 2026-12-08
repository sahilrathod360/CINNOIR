"use client";

import { useState } from "react";
import Image from "next/image";
import { Play, X, Film } from "lucide-react";

interface VideoItem {
  key: string;
  name: string;
  type: string;
  site: string;
  official?: boolean;
}

interface VideosAndGallerySectionProps {
  title: string;
  videos?: VideoItem[];
  gallery?: {
    backdrops: string[];
    posters: string[];
  };
}

export default function VideosAndGallerySection({
  title,
  videos,
  gallery,
}: VideosAndGallerySectionProps) {
  const [activeVideoKey, setActiveVideoKey] = useState<string | null>(null);
  const [activeImage, setActiveImage] = useState<string | null>(null);

  const hasVideos = Boolean(videos && videos.length > 0);
  const backdrops = gallery?.backdrops || [];
  const hasGallery = backdrops.length > 0;

  if (!hasVideos && !hasGallery) return null;

  return (
    <section className="space-y-8">
      {hasVideos && videos && (
        <div className="space-y-4">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#E4E5E7]">
            Trailers &amp; Videos
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {videos.map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => setActiveVideoKey(v.key)}
                className="group text-left rounded-xl overflow-hidden bg-[#111214] border border-[#24272B] hover:border-[#791B24] transition-colors cursor-pointer"
              >
                <div className="relative aspect-video w-full bg-[#08090A]">
                  <Image
                    src={`https://img.youtube.com/vi/${v.key}/hqdefault.jpg`}
                    alt={v.name}
                    fill
                    unoptimized
                    loading="lazy"
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover opacity-85 group-hover:opacity-100 transition-opacity"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#08090A]/80 via-transparent to-transparent" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="w-11 h-11 rounded-full bg-[#08090A]/85 border border-[#24272B] group-hover:bg-[#791B24] group-hover:border-[#791B24] flex items-center justify-center text-[#E4E5E7] transition-colors">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </span>
                  </div>
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-[#08090A]/85 border border-[#24272B] text-[10px] font-mono uppercase text-[#E4E5E7]">
                    {v.official ? `Official ${v.type}` : v.type}
                  </span>
                </div>
                <div className="p-3">
                  <div className="text-xs font-semibold text-[#E4E5E7] truncate">{v.name}</div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {hasGallery && (
        <div className="space-y-4">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#E4E5E7]">
            Image Gallery
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            {backdrops.map((src, idx) => (
              <button
                key={`${src}-${idx}`}
                type="button"
                onClick={() => setActiveImage(src)}
                className="group relative aspect-video w-full rounded-lg overflow-hidden bg-[#111214] border border-[#24272B] hover:border-[#92979E]/60 transition-colors cursor-pointer"
              >
                <Image
                  src={src.replace("/t/p/original/", "/t/p/w780/").replace("/t/p/w1280/", "/t/p/w780/")}
                  alt={`${title} backdrop ${idx + 1}`}
                  fill
                  unoptimized={src.includes("image.tmdb.org")}
                  loading="lazy"
                  sizes="(max-width: 640px) 48vw, (max-width: 1024px) 32vw, 24vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Video Player Modal (loads only on explicit click, zero autoplay with sound on load) */}
      {activeVideoKey && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md">
          <div className="relative w-full max-w-4xl aspect-video rounded-xl overflow-hidden bg-[#08090A] border border-[#24272B]">
            <button
              type="button"
              onClick={() => setActiveVideoKey(null)}
              className="absolute top-3 right-3 z-20 p-2 rounded-lg bg-[#111214]/90 text-[#E4E5E7] hover:bg-[#791B24] transition-colors cursor-pointer"
              aria-label="Close video player"
            >
              <X className="w-4 h-4" />
            </button>
            <iframe
              src={`https://www.youtube.com/embed/${activeVideoKey}?rel=0`}
              title={`${title} Video`}
              className="w-full h-full"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* Lightbox Image Modal */}
      {activeImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md"
          onClick={() => setActiveImage(null)}
        >
          <div
            className="relative w-full max-w-5xl aspect-video rounded-xl overflow-hidden bg-[#08090A] border border-[#24272B]"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActiveImage(null)}
              className="absolute top-3 right-3 z-20 p-2 rounded-lg bg-[#111214]/90 text-[#E4E5E7] hover:bg-[#791B24] transition-colors cursor-pointer"
              aria-label="Close image preview"
            >
              <X className="w-4 h-4" />
            </button>
            <Image src={activeImage} alt={title} fill className="object-contain" />
            <div className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#08090A]/80 text-[11px] text-[#92979E]">
              <Film className="w-3 h-3" />
              <span>{title}</span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
