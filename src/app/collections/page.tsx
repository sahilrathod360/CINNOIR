"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  FolderKanban,
  Plus,
  Lock,
  Globe,
  ArrowRight,
  Trash2,
  AlertCircle,
} from "lucide-react";

interface CollectionSummary {
  id: string;
  userId: string;
  isOwner: boolean;
  title: string;
  description: string;
  isPrivate: boolean;
  itemCount: number;
  updatedAt: string;
}

export default function CollectionsPage() {
  const [collections, setCollections] = useState<CollectionSummary[]>([]);
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [creating, setCreating] = useState(false);

  const loadCollections = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/collections");
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        throw new Error(d?.error || "Failed to load collections");
      }
      const data = await res.json();
      setCollections(data.collections || []);
      setAuthenticated(Boolean(data.authenticated));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load collections.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCollections();
  }, [loadCollections]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    setError("");
    try {
      const res = await fetch("/api/collections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          isPrivate,
        }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d?.error || "Could not create collection");
      setTitle("");
      setDescription("");
      setIsPrivate(false);
      await loadCollections();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create collection.");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/collections/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setCollections((prev) => prev.filter((c) => c.id !== id));
      }
    } catch {
      // Ignore
    }
  };

  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="pb-6 border-b border-white/8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-mono uppercase tracking-widest mb-3">
          <FolderKanban className="w-3.5 h-3.5" />
          <span>PERSONAL CINEMA COLLECTIONS</span>
        </div>
        <h1 className="font-cinzel text-3xl sm:text-4xl md:text-5xl font-bold text-[#EDEAE3]">
          CURATED COLLECTIONS
        </h1>
        <p className="text-sm text-[#77777F] mt-1.5 max-w-2xl">
          Build custom thematic shelves like &ldquo;Films That Messed With My Head&rdquo; or &ldquo;Essential Korean Cinema&rdquo; — completely separate from your Watchlist and watched history.
        </p>
      </header>

      {/* Create Collection Form (authenticated) */}
      {authenticated && (
        <form
          onSubmit={handleCreate}
          className="p-6 rounded-3xl bg-[#17171B]/90 border border-white/10 space-y-4"
        >
          <h2 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
            Create New Collection
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Collection title (e.g. Perfect Revenge Stories)"
              maxLength={100}
              required
              className="px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description (optional)"
              maxLength={500}
              className="px-4 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] cursor-pointer">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="accent-[#C5A46D]"
              />
              <Lock className="w-3.5 h-3.5 text-[#C5A46D]" />
              <span>Private collection (only visible to you)</span>
            </label>

            <button
              type="submit"
              disabled={creating || !title.trim()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>{creating ? "Creating..." : "Create Collection"}</span>
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-36 rounded-2xl bg-[#17171B]/60 border border-white/5 animate-pulse" />
          ))}
        </div>
      ) : collections.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#17171B]/50 border border-white/8 text-center space-y-2 max-w-lg mx-auto">
          <FolderKanban className="w-8 h-8 text-[#C5A46D] mx-auto" />
          <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
            No Collections Yet
          </h3>
          <p className="text-xs text-[#77777F]">
            {authenticated
              ? "Create your first thematic collection above to group films and shows."
              : "Sign in to create personal collections or browse public curator shelves when shared."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {collections.map((c) => (
            <article
              key={c.id}
              className="p-5 rounded-2xl bg-[#17171B]/90 border border-white/8 hover:border-[#C5A46D]/40 transition-all flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#09090B] border border-white/10 text-[#C5A46D]">
                    {c.isPrivate ? (
                      <>
                        <Lock className="w-2.5 h-2.5" />
                        <span>Private</span>
                      </>
                    ) : (
                      <>
                        <Globe className="w-2.5 h-2.5" />
                        <span>Public</span>
                      </>
                    )}
                  </span>
                  <span className="text-[#77777F]">{c.itemCount} titles</span>
                </div>

                <h3 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
                  {c.title}
                </h3>
                {c.description && (
                  <p className="text-xs text-[#A1A1AA] line-clamp-2">{c.description}</p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/5">
                <Link
                  href={`/collections/${c.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C5A46D] hover:underline"
                >
                  <span>{c.isOwner ? "Open & Edit" : "View Collection"}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                {c.isOwner && (
                  <button
                    type="button"
                    onClick={() => handleDelete(c.id)}
                    className="p-1.5 rounded-lg text-[#77777F] hover:text-red-400 hover:bg-white/5 cursor-pointer"
                    title="Delete collection"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
}
