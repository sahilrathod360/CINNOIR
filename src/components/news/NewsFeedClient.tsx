"use client";

import { useState, useMemo } from "react";
import { Newspaper, ExternalLink, Search, RefreshCw, Clock, ShieldCheck, AlertCircle } from "lucide-react";
import type { NewsArticleItem, NewsCategory } from "@/lib/news";

const CATEGORIES: NewsCategory[] = [
  "All",
  "Movies",
  "TV",
  "Casting",
  "Trailers",
  "Box Office",
  "Industry",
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

export default function NewsFeedClient({
  initialItems,
  initialSources,
  initialUpdatedAt,
}: {
  initialItems: NewsArticleItem[];
  initialSources: string[];
  initialUpdatedAt: string;
}) {
  const [items, setItems] = useState<NewsArticleItem[]>(initialItems);
  const [sourcesActive, setSourcesActive] = useState<string[]>(initialSources);
  const [updatedAt, setUpdatedAt] = useState<string>(initialUpdatedAt);
  const [activeCategory, setActiveCategory] = useState<NewsCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (activeCategory !== "All" && !item.categories.includes(activeCategory)) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.source.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, activeCategory, searchQuery]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/news?limit=60");
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.items) && data.items.length > 0) {
          setItems(data.items);
          setSourcesActive(data.sourcesActive || []);
          setUpdatedAt(data.updatedAt || new Date().toISOString());
        }
      }
    } finally {
      setIsRefreshing(false);
    }
  };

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
            Live cinema, television, casting, trailer, and box office dispatches syndicated from official trade feeds. Click any headline to read the full report at the original publisher.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-[#77777F]">
          {sourcesActive.length > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-[#17171B] border border-white/10 text-[#A1A1AA]">
              {sourcesActive.length} active feeds
            </span>
          )}
          <span className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-[#C5A46D]" />
            Updated {formatRelativeTime(updatedAt)}
          </span>
          <button
            onClick={handleRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#17171B] hover:bg-[#222228] border border-white/10 text-[#EDEAE3] transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#C5A46D] ${isRefreshing ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Controls: Category Pills + Search */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 py-5 min-w-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                activeCategory === cat
                  ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                  : "bg-[#17171B] text-[#A1A1AA] hover:text-[#EDEAE3] border border-white/10"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search className="w-4 h-4 text-[#77777F] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter headlines, actors, studios..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]/60"
          />
        </div>
      </div>

      {/* Articles Grid */}
      {filteredItems.length === 0 ? (
        <div className="text-center py-16 px-4 rounded-2xl bg-[#17171B]/60 border border-white/10 space-y-2">
          <Newspaper className="w-8 h-8 text-[#77777F] mx-auto" />
          <p className="text-sm font-medium text-[#EDEAE3]">No matching dispatches</p>
          <p className="text-xs text-[#77777F]">
            Try switching categories or clearing your headline filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredItems.map((article) => (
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
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-[#C5A46D]/15 text-[#C5A46D] font-semibold uppercase tracking-wider">
                        {article.primaryCategory}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium ${
                          article.statusBadge === "Confirmed"
                            ? "bg-emerald-500/10 text-emerald-300"
                            : "bg-amber-500/10 text-amber-300"
                        }`}
                      >
                        {article.statusBadge === "Confirmed" ? (
                          <ShieldCheck className="w-2.5 h-2.5" />
                        ) : (
                          <AlertCircle className="w-2.5 h-2.5" />
                        )}
                        {article.statusBadge}
                      </span>
                    </div>
                    <span className="text-[#77777F]">{formatRelativeTime(article.publishedAt)}</span>
                  </div>

                  <h2 className="text-base font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] transition-colors leading-snug line-clamp-3">
                    {article.title}
                  </h2>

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
      )}
    </div>
  );
}
