"use client";

import { useState, useEffect, useRef } from "react";
import {
  Newspaper,
  ExternalLink,
  Search,
  RefreshCw,
  Clock,
  ShieldCheck,
  AlertCircle,
  Flame,
  Loader2,
  Tag,
} from "lucide-react";
import type { NewsArticleItem, NewsCategory, NewsStatusBadge } from "@/lib/news";

const CATEGORIES: NewsCategory[] = [
  "All News",
  "Trending",
  "Movies",
  "Television",
  "Casting",
  "Trailers",
  "Box Office",
  "Streaming",
  "Industry",
  "Awards",
];

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function getStatusBadgeStyle(status: NewsStatusBadge): string {
  switch (status) {
    case "Confirmed":
      return "bg-emerald-500/10 text-emerald-300 border-emerald-500/20";
    case "Reported":
      return "bg-sky-500/10 text-sky-300 border-sky-500/20";
    case "Speculation":
      return "bg-amber-500/10 text-amber-300 border-amber-500/20";
    case "Rumour":
      return "bg-rose-500/10 text-rose-300 border-rose-500/20";
  }
}

export default function NewsFeedClient({
  initialItems,
  initialSources,
  initialUpdatedAt,
  initialHasMore,
  initialTotal,
}: {
  initialItems: NewsArticleItem[];
  initialSources: string[];
  initialUpdatedAt: string;
  initialHasMore: boolean;
  initialTotal: number;
}) {
  const [items, setItems] = useState<NewsArticleItem[]>(initialItems);
  const [sourcesActive, setSourcesActive] = useState<string[]>(initialSources);
  const [updatedAt, setUpdatedAt] = useState<string>(initialUpdatedAt);
  const [hasMore, setHasMore] = useState<boolean>(initialHasMore);
  const [total, setTotal] = useState<number>(initialTotal);

  const [activeCategory, setActiveCategory] = useState<NewsCategory>("All News");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isFirstRender = useRef(true);
  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);

  const fetchNews = async (category: NewsCategory, query: string, offset = 0, append = false) => {
    if (!append && abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    if (!append) abortRef.current = controller;
    const seq = ++reqSeqRef.current;

    if (append) setIsLoadingMore(true);
    else setIsLoading(true);
    setErrorMsg(null);

    try {
      const params = new URLSearchParams({
        category,
        limit: "24",
        offset: String(offset),
      });
      if (query.trim().length >= 2) {
        params.set("q", query.trim());
      }

      const res = await fetch(`/api/news?${params.toString()}`, { signal: controller.signal });
      const data = await res.json();
      if (seq !== reqSeqRef.current) return;

      if (!res.ok || data.allSourcesFailed) {
        setErrorMsg(data.error || "News feeds are temporarily unavailable. Please try again.");
        if (!append) setItems([]);
        return;
      }

      const fetched: NewsArticleItem[] = Array.isArray(data.items) ? data.items : [];
      setItems((prev) => (append ? [...prev, ...fetched] : fetched));
      setHasMore(Boolean(data.hasMore));
      setTotal(typeof data.total === "number" ? data.total : fetched.length);
      if (Array.isArray(data.sourcesActive) && data.sourcesActive.length > 0) {
        setSourcesActive(data.sourcesActive);
      }
      if (data.updatedAt) setUpdatedAt(data.updatedAt);
    } catch (err) {
      if ((err as Error)?.name === "AbortError") return;
      if (seq === reqSeqRef.current) {
        setErrorMsg("Network error while fetching cinema news feeds.");
      }
    } finally {
      if (seq === reqSeqRef.current) {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    }
  };

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const timer = setTimeout(() => {
      void fetchNews(activeCategory, searchQuery, 0, false);
    }, searchQuery.trim().length >= 2 ? 320 : 0);

    return () => clearTimeout(timer);
  }, [activeCategory, searchQuery]);

  return (
    <div className="min-h-screen w-full min-w-0 max-w-7xl mx-auto bg-[#09090B] pt-24 pb-20 px-4 sm:px-6 lg:px-8 overflow-x-clip">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/10 min-w-0">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/10 border border-[#C5A46D]/25 text-[#C5A46D] text-[11px] font-semibold uppercase tracking-widest">
            <Newspaper className="w-3.5 h-3.5" />
            <span>CINNOIR Wire</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-tight text-[#EDEAE3]">
            CINNOIR News
          </h1>
          <p className="text-sm text-[#A1A1AA] max-w-2xl">
            Live cinema, television, casting, trailer, streaming, awards, and box office dispatches syndicated from official trade feeds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#77777F]">
          {sourcesActive.length > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-[#17171B] border border-white/10 text-[#A1A1AA]">
              {sourcesActive.length} active feeds
            </span>
          )}
          <span className="flex items-center gap-1" suppressHydrationWarning>
            <Clock className="w-3.5 h-3.5 text-[#C5A46D]" />
            Updated {formatRelativeTime(updatedAt)}
          </span>
          <button
            type="button"
            onClick={() => void fetchNews(activeCategory, searchQuery, 0, false)}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#17171B] hover:bg-[#222228] border border-white/10 text-[#EDEAE3] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C5A46D] ${isLoading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Controls: 10 Category Pills + Live Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 py-5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                activeCategory === cat
                  ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                  : "bg-[#17171B] text-[#A1A1AA] hover:text-[#EDEAE3] border border-white/10"
              }`}
            >
              {cat === "Trending" && <Flame className="w-3 h-3" />}
              <span>{cat}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-80 shrink-0">
          <Search className="w-4 h-4 text-[#77777F] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search actors, movies, studios, rumours..."
            className="w-full pl-9 pr-8 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]/60"
          />
          {isLoading && (
            <Loader2 className="w-3.5 h-3.5 text-[#C5A46D] animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="mb-5 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Result count bar */}
      <div className="flex items-center justify-between text-[11px] font-mono text-[#77777F] mb-4">
        <span>
          Showing {items.length} of {total} {activeCategory} dispatches
          {searchQuery.trim().length >= 2 ? ` matching "${searchQuery.trim()}"` : ""}
        </span>
        {activeCategory === "Trending" && (
          <span className="text-[#C5A46D]">Ranked by recency, outlet credibility &amp; multi-outlet coverage</span>
        )}
      </div>

      {/* Articles Grid */}
      {isLoading && items.length === 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-72 rounded-2xl bg-[#17171B] border border-white/5 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 px-4 rounded-2xl bg-[#17171B]/60 border border-white/10 space-y-2">
          <Newspaper className="w-8 h-8 text-[#77777F] mx-auto" />
          <p className="text-sm font-medium text-[#EDEAE3]">No matching dispatches found</p>
          <p className="text-xs text-[#77777F] max-w-md mx-auto">
            Try switching categories or searching for another actor, director, title, or topic.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {items.map((article) => (
              <a
                key={article.id}
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex flex-col rounded-2xl bg-[#17171B] border border-white/10 hover:border-[#C5A46D]/40 overflow-hidden transition-all duration-200 hover:-translate-y-0.5"
              >
                {article.imageUrl ? (
                  <div className="relative h-44 w-full bg-[#09090B] overflow-hidden shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={article.imageUrl}
                      alt={article.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = "none";
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#17171B] via-transparent to-transparent" />
                  </div>
                ) : null}

                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded bg-[#C5A46D]/15 text-[#C5A46D] font-semibold uppercase tracking-wider">
                          {article.primaryCategory}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-medium ${getStatusBadgeStyle(
                            article.statusBadge
                          )}`}
                        >
                          {article.statusBadge === "Confirmed" ? (
                            <ShieldCheck className="w-2.5 h-2.5" />
                          ) : (
                            <AlertCircle className="w-2.5 h-2.5" />
                          )}
                          {article.statusBadge}
                        </span>
                      </div>
                      <span className="text-[#77777F]" suppressHydrationWarning>
                        {formatRelativeTime(article.publishedAt)}
                      </span>
                    </div>

                    <h2 className="text-base font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors leading-snug line-clamp-3">
                      {article.title}
                    </h2>

                    {article.subjectTag && (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/5 text-[10px] font-mono text-[#A1A1AA]">
                        <Tag className="w-2.5 h-2.5 text-[#C5A46D]" />
                        <span className="truncate max-w-[200px]">{article.subjectTag}</span>
                      </div>
                    )}

                    {article.summary && (
                      <p className="text-xs text-[#A1A1AA] leading-relaxed line-clamp-3">
                        {article.summary}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-white/5 flex items-center justify-between text-xs">
                    <span className="font-medium text-[#C5A46D]">{article.source}</span>
                    <span className="inline-flex items-center gap-1 text-[#77777F] group-hover:text-[#EDEAE3] transition-colors">
                      Read original <ExternalLink className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </a>
            ))}
          </div>

          {hasMore && (
            <div className="flex justify-center">
              <button
                type="button"
                disabled={isLoadingMore}
                onClick={() => void fetchNews(activeCategory, searchQuery, items.length, true)}
                className="px-6 py-2.5 rounded-xl bg-[#17171B] hover:bg-[#222228] border border-white/10 text-xs font-semibold text-[#EDEAE3] hover:text-[#C5A46D] transition-colors cursor-pointer disabled:opacity-50"
              >
                {isLoadingMore ? "Loading more stories..." : "Load More Stories"}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
