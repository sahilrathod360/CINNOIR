"use client";

import { useMemo, useState } from "react";
import useSWR from "swr";
import Link from "next/link";
import Image from "next/image";
import { Sparkles, ArrowUpRight, Star, SlidersHorizontal, RefreshCw } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { useHydrated } from "@/hooks/useHydrated";
import { MediaItem } from "@/types";
import { WatchedExclusionEngine } from "@/services/watchedExclusion";

interface DailyPickItem {
  media: MediaItem;
  whyItMatches: string;
}

interface StoredDailyPicks {
  dateKey: string;
  evidenceCount: number;
  items: DailyPickItem[];
  previousIds: string[];
}

const EMPTY_PICKS: DailyPickItem[] = [];

function getLocalDateKey(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function getDailyPageSeed(dateKey: string, extraNonce = 0): number {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash + extraNonce) % 4) + 1;
}

export default function HomePersonalizedSection() {
  const isHydrated = useHydrated();
  const {
    currentUser,
    userProfile,
    userRatings,
    watchedMediaIds,
    thisOrThatVotes,
    recommendationFeedback,
  } = useCinnoirStore();
  const [refreshNonce, setRefreshNonce] = useState(0);

  const evidenceCount = isHydrated
    ? Object.keys(userRatings).length +
      Object.keys(watchedMediaIds).length +
      thisOrThatVotes.length
    : 0;
  const hasRealEvidence = Boolean(isHydrated && currentUser && evidenceCount > 0);
  const dateKey = isHydrated ? getLocalDateKey() : "ssr";
  const favSig = isHydrated
    ? `${(userProfile.favoriteMovieIds || []).join(",")}|${(userProfile.favoriteTVIds || []).join(",")}`
    : "";
  const storageKey = currentUser?.id ? `cinnoir_todays_picks_v2:${currentUser.id}` : null;

  const swrKey =
    hasRealEvidence && currentUser?.id
      ? `todays-picks:${currentUser.id}:${dateKey}:${evidenceCount}:${favSig}:${refreshNonce}`
      : null;

  const { data: picks = EMPTY_PICKS, isLoading, isValidating } = useSWR<DailyPickItem[]>(
    swrKey,
    async () => {
      let prevIds: string[] = [];
      if (storageKey && typeof window !== "undefined") {
        try {
          const raw = localStorage.getItem(storageKey);
          if (raw) {
            const cached = JSON.parse(raw) as StoredDailyPicks;
            if (
              refreshNonce === 0 &&
              cached.dateKey === dateKey &&
              cached.evidenceCount === evidenceCount &&
              Array.isArray(cached.items) &&
              cached.items.length > 0
            ) {
              return cached.items;
            }
            prevIds = [
              ...(cached.items?.map((i) => i.media.id) || []),
              ...(cached.previousIds || []),
            ].slice(0, 24);
          }
        } catch {
          // Ignore malformed local cache
        }
      }

      const rejectedIds = Object.entries(recommendationFeedback || {})
        .filter(([, fb]) => fb === "not_for_me" || fb === "watched")
        .map(([id]) => id);
      const excludeIds = Array.from(new Set([...prevIds, ...rejectedIds]));
      const pageSeed = getDailyPageSeed(dateKey, refreshNonce);

      const [movieRes, tvRes] = await Promise.all([
        fetch("/api/media/find-my-type", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mediaType: "movie",
            accountId: currentUser?.id,
            excludeIds,
            page: pageSeed,
          }),
        }),
        fetch("/api/media/find-my-type", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mediaType: "tv",
            accountId: currentUser?.id,
            excludeIds,
            page: pageSeed,
          }),
        }),
      ]);

      const movieData = movieRes.ok ? await movieRes.json() : null;
      const tvData = tvRes.ok ? await tvRes.json() : null;

      const moviePicks: DailyPickItem[] = Array.isArray(movieData?.results)
        ? movieData.results.slice(0, 4).map((r: { media: MediaItem; whyItMatches?: string }) => ({
            media: r.media,
            whyItMatches: r.whyItMatches || "Matches your rated films",
          }))
        : [];
      const tvPicks: DailyPickItem[] = Array.isArray(tvData?.results)
        ? tvData.results.slice(0, 2).map((r: { media: MediaItem; whyItMatches?: string }) => ({
            media: r.media,
            whyItMatches: r.whyItMatches || "Matches your series taste",
          }))
        : [];

      const combined = [...moviePicks, ...tvPicks];
      if (combined.length < 6 && Array.isArray(movieData?.results)) {
        for (const r of movieData.results.slice(4)) {
          if (combined.length >= 6) break;
          combined.push({
            media: r.media,
            whyItMatches: r.whyItMatches || "Matches your taste profile",
          });
        }
      }

      if (storageKey && typeof window !== "undefined" && combined.length > 0) {
        try {
          const payload: StoredDailyPicks = {
            dateKey,
            evidenceCount,
            items: combined,
            previousIds: prevIds,
          };
          localStorage.setItem(storageKey, JSON.stringify(payload));
        } catch {
          // Ignore storage quota errors
        }
      }

      return combined;
    },
    { dedupingInterval: 600_000, revalidateOnFocus: false }
  );

  const personalizedItems = useMemo(() => {
    const watched = new WatchedExclusionEngine({
      watchedMediaIds: Object.keys(watchedMediaIds).filter((id) => watchedMediaIds[id]),
    });
    const mediaList = watched.filterCandidates(picks.map((p) => p.media));
    const allowedIds = new Set(mediaList.map((m) => m.id));
    return picks.filter((p) => allowedIds.has(p.media.id)).slice(0, 6);
  }, [picks, watchedMediaIds]);

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 border-t border-white/[0.06]">
      <div className="flex items-end justify-between gap-4 mb-5">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F2EFE9]">
            {hasRealEvidence
              ? "Today\u2019s Picks for Your Taste"
              : "Personalised cinema intelligence"}
          </h2>
          {hasRealEvidence && (
            <p className="text-xs text-[#92979E] mt-1">
              Curated daily for {dateKey} from your ratings, favourites &amp; reviews — unwatched titles only.
            </p>
          )}
        </div>
        <div className="flex items-center gap-3 shrink-0">
          {hasRealEvidence && (
            <button
              type="button"
              onClick={() => setRefreshNonce((n) => n + 1)}
              disabled={isLoading || isValidating}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#E4E5E7] transition-colors cursor-pointer disabled:opacity-50"
              title="Generate fresh daily picks"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isValidating ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          )}
          <Link
            href="/find-my-type"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#E4E5E7] hover:text-white transition-colors shrink-0"
          >
            <span>Open Find My Type</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {hasRealEvidence && personalizedItems.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {personalizedItems.map(({ media: item, whyItMatches }) => (
            <Link
              key={item.id}
              href={item.type === "tv" ? `/tv/${item.slug}` : `/movie/${item.slug}`}
              prefetch={false}
              title={whyItMatches}
              className="group space-y-2"
            >
              <div className="relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#111214] border border-[#24272B] group-hover:border-[#791B24]/60 transition-all duration-300">
                <Image
                  src={
                    item.posterUrl.includes("image.tmdb.org/t/p/w500/")
                      ? item.posterUrl.replace("/t/p/w500/", "/t/p/w342/")
                      : item.posterUrl.includes("image.tmdb.org/t/p/original/")
                        ? item.posterUrl.replace("/t/p/original/", "/t/p/w342/")
                        : item.posterUrl
                  }
                  alt={item.title}
                  fill
                  loading="lazy"
                  unoptimized={item.posterUrl.includes("image.tmdb.org")}
                  sizes="(max-width: 640px) 46vw, (max-width: 1024px) 24vw, 16vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/75 text-[9px] uppercase tracking-wider font-mono text-[#EDEAE3]">
                  {item.type === "tv" ? "TV" : "Film"}
                </span>
                {item.communityRating > 0 && (
                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-[#E4E5E7]">
                    <Star className="w-2.5 h-2.5 fill-[#E4E5E7]" />
                    {item.communityRating.toFixed(1)}
                  </span>
                )}
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#E4E5E7] group-hover:text-white transition-colors truncate">
                  {item.title}
                </h3>
                <p className="text-[11px] text-[#92979E] line-clamp-2 leading-snug mt-0.5">
                  {whyItMatches}
                </p>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-xl bg-[#111214] border border-[#24272B] flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E4E5E7]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Today&apos;s Picks for Your Taste</span>
              </div>
              <p className="text-xs sm:text-sm text-[#92979E] leading-relaxed">
                {isLoading
                  ? "Generating today\u2019s personalised film & series picks..."
                  : "Sign in and rate a few films or import your Letterboxd diary to unlock daily personalised picks with watched-title exclusion."}
              </p>
            </div>
            <div>
              <Link
                href="/find-my-type"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#791B24] hover:bg-[#96232E] text-white text-xs font-semibold transition-colors"
              >
                <span>Launch Find My Type</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-[#111214] border border-[#24272B] flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E4E5E7]">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>This or That Calibration</span>
              </div>
              <p className="text-xs sm:text-sm text-[#92979E] leading-relaxed">
                Pick between curated movie-vs-movie and series-vs-series matchups to sharpen your Taste DNA signals immediately.
              </p>
            </div>
            <div>
              <Link
                href="/this-or-that"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1C1C22] hover:bg-[#25252D] border border-white/10 text-[#E4E5E7] text-xs font-semibold transition-colors"
              >
                <span>Play This or That</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
