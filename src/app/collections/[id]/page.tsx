"use client";

import { useState, useEffect, useCallback, use } from "react";
import Link from "next/link";
import {
  FolderKanban,
  Search,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Share2,
  Lock,
  Globe,
  AlertCircle,
  ArrowLeft,
  Check,
  Loader2,
} from "lucide-react";
import { mediaMatchKey, resolveCanonicalMediaIdentity } from "@/lib/mediaIdentity";
import MediaImage from "@/components/media/MediaImage";

interface CollectionItem {
  id: string;
  mediaId: string;
  mediaType: "movie" | "tv";
  title: string;
  posterUrl: string;
  releaseYear: number;
  slug: string;
  displayOrder: number;
}

interface CollectionDetail {
  id: string;
  isOwner: boolean;
  ownerUsername: string;
  title: string;
  description: string;
  isPrivate: boolean;
  items: CollectionItem[];
}

interface SearchResultItem {
  id: string;
  tmdbId?: number;
  type: "movie" | "tv";
  title: string;
  releaseYear: number;
  posterUrl: string;
}

export default function CollectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [collection, setCollection] = useState<CollectionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchType, setSearchType] = useState<"all" | "movie" | "tv">("all");
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/collections/${encodeURIComponent(id)}`);
      const d = await res.json();
      if (!res.ok) throw new Error(d?.error || `Failed (${res.status})`);
      setCollection(d.collection);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load collection.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const idRaf = requestAnimationFrame(() => {
      void loadDetail();
    });
    return () => cancelAnimationFrame(idRaf);
  }, [loadDetail]);

  const runSearch = useCallback(
    async (q: string, filter: "all" | "movie" | "tv") => {
      const trimmed = q.trim();
      if (!trimmed || trimmed.length < 2) {
        setSearchResults([]);
        setHasSearched(false);
        setSearchError("");
        return;
      }

      setSearching(true);
      setSearchError("");
      try {
        const res = await fetch(
          `/api/media/search?query=${encodeURIComponent(trimmed)}&type=${filter}`
        );
        const d = await res.json();
        if (!res.ok) {
          throw new Error(d?.error || `Search failed (${res.status})`);
        }
        const raw: SearchResultItem[] = Array.isArray(d?.results) ? d.results : [];
        const filtered = raw.filter(
          (item) =>
            (item.type === "movie" || item.type === "tv") &&
            (filter === "all" || item.type === filter)
        );
        setSearchResults(filtered.slice(0, 9));
        setHasSearched(true);
      } catch (err) {
        setSearchError(err instanceof Error ? err.message : "Search failed.");
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    },
    []
  );

  // Debounced search while typing
  useEffect(() => {
    if (!collection?.isOwner) return;
    const timer = setTimeout(() => {
      void runSearch(searchQuery, searchType);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery, searchType, collection?.isOwner, runSearch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(searchQuery, searchType);
  };


  const existingMediaIds = new Set(
    (collection?.items || []).map((it) => mediaMatchKey(it.mediaId, it.mediaType))
  );

  const handleAddItem = async (item: SearchResultItem) => {
    const normalizedId = resolveCanonicalMediaIdentity(item.id, item.type, item.tmdbId).canonicalKey;
    if (existingMediaIds.has(mediaMatchKey(normalizedId, item.type))) {
      setActionFeedback({
        type: "error",
        text: `${item.title} is already in this collection.`,
      });
      return;
    }

    setAddingId(normalizedId);
    setActionFeedback(null);
    try {
      const res = await fetch(`/api/collections/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add_item", mediaId: normalizedId }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(d?.error || "Could not add title to collection.");
      }
      setActionFeedback({
        type: "success",
        text: `Added "${item.title}" to collection.`,
      });
      await loadDetail();
    } catch (err) {
      setActionFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to add item.",
      });
    } finally {
      setAddingId(null);
    }
  };

  const handleRemoveItem = async (mediaId: string) => {
    const res = await fetch(`/api/collections/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "remove_item", mediaId }),
    });
    if (res.ok) await loadDetail();
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    if (!collection) return;
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= collection.items.length) return;
    const next = [...collection.items];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    setCollection({ ...collection, items: next });

    await fetch(`/api/collections/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "reorder",
        orderedMediaIds: next.map((i) => i.mediaId),
      }),
    });
  };

  const handleToggleVisibility = async () => {
    if (!collection) return;
    const nextPriv = !collection.isPrivate;
    const res = await fetch(`/api/collections/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_meta", isPrivate: nextPriv }),
    });
    if (res.ok) {
      setCollection({ ...collection, isPrivate: nextPriv });
    }
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/collections"
        className="inline-flex items-center gap-1.5 text-xs text-[#C5A46D] hover:underline"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Collections</span>
      </Link>

      {loading ? (
        <div className="h-64 rounded-3xl bg-[#17171B]/60 border border-white/8 animate-pulse" />
      ) : error || !collection ? (
        <div className="p-8 rounded-2xl bg-[#17171B] border border-red-500/30 text-center space-y-3 max-w-lg mx-auto">
          <AlertCircle className="w-7 h-7 text-red-400 mx-auto" />
          <p className="text-sm text-[#EDEAE3]">{error || "Collection unavailable."}</p>
        </div>
      ) : (
        <>
          <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/8">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-mono uppercase tracking-widest">
                <FolderKanban className="w-3.5 h-3.5" />
                <span>Curated by @{collection.ownerUsername}</span>
              </div>
              <h1 className="font-cinzel text-3xl sm:text-4xl font-bold text-[#EDEAE3]">
                {collection.title}
              </h1>
              {collection.description && (
                <p className="text-sm text-[#77777F] max-w-2xl">{collection.description}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {collection.isOwner && (
                <button
                  type="button"
                  onClick={handleToggleVisibility}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] cursor-pointer"
                >
                  {collection.isPrivate ? (
                    <>
                      <Lock className="w-3.5 h-3.5 text-[#C5A46D]" />
                      <span>Private</span>
                    </>
                  ) : (
                    <>
                      <Globe className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Public</span>
                    </>
                  )}
                </button>
              )}
              {!collection.isPrivate && (
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>{copied ? "Link Copied" : "Share Link"}</span>
                </button>
              )}
            </div>
          </header>

          {/* Add Titles (Owner Only) */}
          {collection.isOwner && (
            <section className="p-5 rounded-2xl bg-[#17171B]/90 border border-white/10 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs font-mono uppercase tracking-wider text-[#C5A46D]">
                  Add Movies or TV Shows
                </span>
                <div className="flex items-center p-1 rounded-xl bg-[#09090B] border border-white/10 self-start sm:self-auto">
                  {[
                    { id: "all", label: "All" },
                    { id: "movie", label: "Movies" },
                    { id: "tv", label: "TV Shows" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSearchType(tab.id as "all" | "movie" | "tv")}
                      className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                        searchType === tab.id
                          ? "bg-[#C5A46D] text-[#09090B]"
                          : "text-[#77777F] hover:text-[#EDEAE3]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSearchSubmit} className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#77777F]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Type a movie or TV show title (e.g. Oldboy, Severance)..."
                    className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching}
                  className="px-4 py-2 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-bold uppercase cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
                >
                  {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>{searching ? "Searching..." : "Search"}</span>
                </button>
              </form>

              {actionFeedback && (
                <div
                  className={`p-3 rounded-xl text-xs border ${
                    actionFeedback.type === "success"
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                      : "bg-red-500/10 border-red-500/30 text-red-300"
                  }`}
                >
                  {actionFeedback.text}
                </div>
              )}

              {searchError && (
                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
                  {searchError}
                </div>
              )}

              {hasSearched && !searching && searchResults.length === 0 && !searchError && (
                <p className="text-xs text-[#77777F]">
                  No movies or TV shows matched &ldquo;{searchQuery}&rdquo;.
                </p>
              )}

              {searchResults.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {searchResults.map((resItem) => {
                    const normalizedId = resolveCanonicalMediaIdentity(resItem.id, resItem.type, resItem.tmdbId).canonicalKey;
                    const alreadyAdded = existingMediaIds.has(mediaMatchKey(normalizedId, resItem.type));
                    const isAdding = addingId === normalizedId;
                    return (
                      <div
                        key={`${resItem.type}-${resItem.id}`}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-[#09090B] border border-white/8 text-xs"
                      >
                        <div className="relative w-10 h-14 rounded-lg overflow-hidden bg-[#17171B] shrink-0">
                          <MediaImage
                            src={resItem.posterUrl}
                            alt={resItem.title}
                            title={resItem.title}
                            type={resItem.type}
                            aspectRatio="poster"
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold text-[#EDEAE3] truncate">
                            {resItem.title}
                          </div>
                          <div className="text-[10px] font-mono text-[#77777F]">
                            {resItem.type.toUpperCase()} • {resItem.releaseYear || "—"}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={alreadyAdded || isAdding}
                          onClick={() => void handleAddItem(resItem)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors ${
                            alreadyAdded
                              ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 cursor-default"
                              : "bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B]"
                          }`}
                          title={alreadyAdded ? "Already in collection" : "Add to collection"}
                        >
                          {isAdding ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : alreadyAdded ? (
                            <Check className="w-3 h-3" />
                          ) : (
                            <Plus className="w-3 h-3" />
                          )}
                          <span>{alreadyAdded ? "Added" : "Add"}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Collection Items */}
          {collection.items.length === 0 ? (
            <div className="p-12 rounded-2xl bg-[#17171B]/50 border border-white/8 text-center text-xs text-[#77777F]">
              This collection has no titles yet.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {collection.items.map((item, idx) => (
                <article
                  key={item.id}
                  className="rounded-2xl bg-[#17171B] border border-white/8 overflow-hidden flex flex-col justify-between"
                >
                  <Link
                    href={`/${item.mediaType}/${item.slug}`}
                    className="relative aspect-[2/3] bg-[#09090B] block"
                  >
                    <MediaImage
                      src={item.posterUrl}
                      alt={item.title}
                      title={item.title}
                      type={item.mediaType}
                      aspectRatio="poster"
                      fill
                      sizes="200px"
                      className="object-cover"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 text-[10px] font-mono text-[#C5A46D]">
                      #{idx + 1}
                    </span>
                  </Link>

                  <div className="p-3 space-y-2">
                    <Link href={`/${item.mediaType}/${item.slug}`} className="block">
                      <h3 className="font-cinzel text-xs font-bold text-[#EDEAE3] line-clamp-1 hover:text-[#C5A46D]">
                        {item.title}
                      </h3>
                    </Link>
                    {collection.isOwner && (
                      <div className="flex items-center justify-between gap-1 pt-1 border-t border-white/5">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleMove(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 rounded bg-[#09090B] text-[#A1A1AA] hover:text-[#EDEAE3] disabled:opacity-30 cursor-pointer"
                            title="Move up"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMove(idx, 1)}
                            disabled={idx === collection.items.length - 1}
                            className="p-1 rounded bg-[#09090B] text-[#A1A1AA] hover:text-[#EDEAE3] disabled:opacity-30 cursor-pointer"
                            title="Move down"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.mediaId)}
                          className="p-1 rounded text-[#77777F] hover:text-red-400 cursor-pointer"
                          title="Remove from collection"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}
