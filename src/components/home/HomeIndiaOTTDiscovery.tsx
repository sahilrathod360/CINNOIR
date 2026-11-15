"use client";

import { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import Link from "next/link";
import { Tv, Film, Star, Loader2, ArrowRight, Play, ExternalLink } from "lucide-react";
import { MediaItem } from "@/types";
import MediaPosterCard from "@/components/media/MediaPosterCard";

const PROVIDERS = [
  { id: "all", label: "All India OTT" },
  { id: "netflix", label: "Netflix India", color: "#E50914" },
  { id: "prime", label: "Prime Video", color: "#00A8E1" },
  { id: "jiohotstar", label: "JioHotstar", color: "#1259A8" },
  { id: "apple", label: "Apple TV+", color: "#EDEAE3" },
  { id: "sonyliv", label: "Sony LIV", color: "#008CD0" },
];

export default function HomeIndiaOTTDiscovery() {
  const [selectedProvider, setSelectedProvider] = useState("all");
  const [mediaType, setMediaType] = useState<"movie" | "tv">("movie");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOTT = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/media/india-ott?provider=${selectedProvider}&type=${mediaType}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } catch (err) {
      console.error("Failed to load India OTT titles:", err);
    } finally {
      setLoading(false);
    }
  }, [selectedProvider, mediaType]);

  useEffect(() => {
    fetchOTT();
  }, [fetchOTT]);

  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-4 border-b border-white/8">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
            <span className="text-xs uppercase font-medium tracking-[0.2em] text-[#C5A46D]">
              VERIFIED STREAMING AVAILABILITY • REGION IN
            </span>
          </div>
          <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3] tracking-tight">
            STREAMING NOW IN INDIA
          </h2>
          <p className="text-xs text-[#77777F] mt-1 max-w-2xl">
            Verified catalogues across Netflix, Prime Video, JioHotstar, Apple TV+, and Sony LIV with live region availability.
          </p>
        </div>

        {/* Media Type Toggle */}
        <div className="flex items-center gap-3">
          <div className="p-1 rounded-xl bg-[#17171B] border border-white/8 flex items-center">
            <button
              onClick={() => setMediaType("movie")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                mediaType === "movie" ? "bg-[#C5A46D] text-[#09090B]" : "text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              Feature Films
            </button>
            <button
              onClick={() => setMediaType("tv")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all cursor-pointer ${
                mediaType === "tv" ? "bg-[#C5A46D] text-[#09090B]" : "text-[#77777F] hover:text-[#EDEAE3]"
              }`}
            >
              TV Series
            </button>
          </div>

          <Link
            href={`/discover?type=${mediaType}&originCountry=India`}
            className="text-xs text-[#C5A46D] hover:underline font-mono uppercase tracking-wider hidden sm:flex items-center gap-1.5"
          >
            <span>View All</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Provider Selector Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {PROVIDERS.map((p) => {
          const isActive = selectedProvider === p.id;
          return (
            <button
              key={p.id}
              onClick={() => setSelectedProvider(p.id)}
              className={`px-4 py-2 rounded-xl text-xs font-medium tracking-wide transition-all whitespace-nowrap cursor-pointer flex items-center gap-2 ${
                isActive
                  ? "bg-[#C5A46D] text-[#09090B] font-bold shadow-[0_0_15px_rgba(197,164,109,0.3)]"
                  : "bg-[#17171B] text-[#77777F] border border-white/8 hover:text-[#EDEAE3] hover:border-white/20"
              }`}
            >
              {p.color && (
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
              )}
              <span>{p.label}</span>
            </button>
          );
        })}
      </div>

      {/* Content Grid */}
      {loading ? (
        <div className="p-16 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#C5A46D]" />
          <p className="text-xs font-mono text-[#77777F] uppercase tracking-widest">
            Scanning Indian OTT Catalogues...
          </p>
        </div>
      ) : items.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#17171B]/50 border border-white/8 text-center text-xs text-[#77777F]">
          No streaming titles were returned for this platform filter in region IN.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {items.slice(0, 12).map((item) => (
            <div key={item.id} className="space-y-1.5">
              <MediaPosterCard media={item} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
