"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Clapperboard,
  RefreshCw,
  ArrowRight,
  Star,
  AlertCircle,
  Sparkles,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { MediaItem } from "@/types";
import MediaImage from "@/components/media/MediaImage";

interface DoubleFeaturePairing {
  themeTitle: string;
  explanation: string;
  sharedThemes: string[];
  differences: string;
  whyMatchesTaste: string;
  viewingOrderNote: string;
  evidenceSummary: string;
  first: MediaItem;
  second: MediaItem;
}

export default function DoubleFeaturePage() {
  const [seed, setSeed] = useState(0);
  const [includeWatched, setIncludeWatched] = useState(false);
  const [pairing, setPairing] = useState<DoubleFeaturePairing | null>(null);
  const [emptyMessage, setEmptyMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const shownIdsRef = useRef<Set<string>>(new Set());

  const loadPairing = useCallback(async () => {
    setLoading(true);
    setError("");
    setEmptyMessage("");
    try {
      const qs = new URLSearchParams({
        seed: String(seed),
        includeWatched: String(includeWatched),
      });
      if (shownIdsRef.current.size > 0) {
        qs.set("excludeIds", Array.from(shownIdsRef.current).slice(-20).join(","));
      }
      const res = await fetch(`/api/media/double-feature?${qs.toString()}`);
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error || `Failed to generate Double Feature (${res.status})`);
      }
      const data = await res.json();
      const p: DoubleFeaturePairing | null = data.pairing || null;
      if (p) {
        shownIdsRef.current.add(p.first.id);
        shownIdsRef.current.add(p.second.id);
      }
      setPairing(p);
      if (!p && data.message) setEmptyMessage(data.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load Double Feature.");
    } finally {
      setLoading(false);
    }
  }, [seed, includeWatched]);

  useEffect(() => {
    loadPairing();
  }, [loadPairing]);

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-mono uppercase tracking-widest mb-3">
            <Clapperboard className="w-3.5 h-3.5" />
            <span>PERSONALIZED TWO-FILM PROGRAMMING</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl md:text-5xl font-bold text-[#EDEAE3]">
            DOUBLE FEATURE
          </h1>
          <p className="text-sm text-[#77777F] mt-1.5 max-w-2xl">
            Two complementary movies paired from your Taste DNA, excluding watched films by default and rotating cleanly without repetition.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#A1A1AA] cursor-pointer">
            <input
              type="checkbox"
              checked={includeWatched}
              onChange={(e) => setIncludeWatched(e.target.checked)}
              className="accent-[#C5A46D]"
            />
            <RotateCcw className="w-3.5 h-3.5 text-[#C5A46D]" />
            <span>Include Watched</span>
          </label>

          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            disabled={loading}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] text-xs font-bold uppercase tracking-wider cursor-pointer transition-all disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>New Pairing</span>
          </button>
        </div>
      </header>

      {loading ? (
        <div className="h-96 rounded-3xl bg-[#17171B]/60 border border-white/8 animate-pulse" />
      ) : error ? (
        <div className="p-8 rounded-2xl bg-[#17171B] border border-red-500/30 text-center space-y-3 max-w-lg mx-auto">
          <AlertCircle className="w-7 h-7 text-red-400 mx-auto" />
          <p className="text-sm text-[#EDEAE3]">{error}</p>
          <button
            type="button"
            onClick={loadPairing}
            className="px-4 py-2 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : !pairing ? (
        <div className="p-10 rounded-2xl bg-[#17171B]/60 border border-white/8 text-center space-y-4 max-w-lg mx-auto">
          <Sparkles className="w-7 h-7 text-[#C5A46D] mx-auto" />
          <p className="text-sm text-[#EDEAE3]">{emptyMessage || "No pairing available."}</p>
          <button
            type="button"
            onClick={() => {
              shownIdsRef.current.clear();
              setSeed((s) => s + 1);
            }}
            className="px-4 py-2 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-semibold cursor-pointer"
          >
            Reset Session History &amp; Retry
          </button>
        </div>
      ) : (
        <section className="space-y-6">
          {/* Pairing Rationale */}
          <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#17171B] via-[#141418] to-[#09090B] border border-[#C5A46D]/30 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#C5A46D]">
                Shared Theme
              </span>
              {pairing.sharedThemes.map((t) => (
                <span key={t} className="px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[10px] text-[#EDEAE3]">
                  {t}
                </span>
              ))}
            </div>
            <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3]">
              {pairing.themeTitle}
            </h2>
            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
              {pairing.explanation}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-white/8 text-xs">
              <div className="p-4 rounded-xl bg-[#09090B]/60 border border-white/5 space-y-1">
                <span className="text-[10px] font-mono uppercase text-[#C5A46D] block">
                  Why This Matches Your Taste
                </span>
                <p className="text-[#EDEAE3]/85 leading-relaxed">{pairing.whyMatchesTaste}</p>
              </div>
              <div className="p-4 rounded-xl bg-[#09090B]/60 border border-white/5 space-y-1">
                <span className="text-[10px] font-mono uppercase text-[#C5A46D] block">
                  Meaningful Difference
                </span>
                <p className="text-[#EDEAE3]/85 leading-relaxed">{pairing.differences}</p>
              </div>
              <div className="p-4 rounded-xl bg-[#09090B]/60 border border-white/5 space-y-1">
                <span className="text-[10px] font-mono uppercase text-[#C5A46D] block">
                  Recommended Viewing Order
                </span>
                <p className="text-[#EDEAE3]/85 leading-relaxed">{pairing.viewingOrderNote}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] font-mono text-[#77777F] pt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#C5A46D] shrink-0" />
              <span>Evidence: {pairing.evidenceSummary}</span>
            </div>
          </div>

          {/* Two Films Side-by-Side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              { order: "1st Screening — Opener", film: pairing.first },
              { order: "2nd Screening — Closer", film: pairing.second },
            ].map(({ order, film }) => {
              const href = `/movie/${film.slug || film.id}`;
              return (
                <article
                  key={film.id}
                  className="flex flex-col sm:flex-row gap-5 p-5 rounded-3xl bg-[#17171B]/90 border border-white/10 hover:border-[#C5A46D]/40 transition-all"
                >
                  <Link
                    href={href}
                    className="relative w-32 sm:w-36 aspect-[2/3] shrink-0 rounded-2xl overflow-hidden bg-[#09090B] border border-white/10 mx-auto sm:mx-0"
                  >
                    <MediaImage
                      src={film.posterUrl}
                      alt={film.title}
                      title={film.title}
                      type="movie"
                      aspectRatio="poster"
                      fill
                      sizes="160px"
                      className="object-cover"
                    />
                  </Link>

                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[10px] font-mono uppercase text-[#C5A46D]">
                          {order}
                        </span>
                        {film.communityRating > 0 && (
                          <span className="inline-flex items-center gap-1 text-xs font-mono text-[#C5A46D]">
                            <Star className="w-3.5 h-3.5 fill-[#C5A46D]" />
                            <span>{(film.communityRating * 2).toFixed(1)}</span>
                          </span>
                        )}
                      </div>

                      <h3 className="font-cinzel text-xl font-bold text-[#EDEAE3]">
                        {film.title}
                      </h3>
                      <p className="text-xs font-mono text-[#77777F]">
                        {film.releaseYear || "—"} • {film.language?.toUpperCase()}
                        {film.director ? ` • Dir. ${film.director}` : ""}
                      </p>
                      <p className="text-xs text-[#A1A1AA] line-clamp-3 leading-relaxed">
                        {film.synopsis}
                      </p>
                    </div>

                    <Link
                      href={href}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#09090B] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] border border-white/10 text-xs font-semibold transition-all"
                    >
                      <span>Open Film Page</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
