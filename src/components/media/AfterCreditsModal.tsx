"use client";

import { useState, useEffect } from "react";
import { Sparkles, X, Lock, Check } from "lucide-react";

interface AfterCreditsModalProps {
  isOpen: boolean;
  onClose: () => void;
  mediaId: string;
  mediaType: "movie" | "tv";
  title: string;
}

export default function AfterCreditsModal({
  isOpen,
  onClose,
  mediaId,
  mediaType,
  title,
}: AfterCreditsModalProps) {
  const [favouriteCharacter, setFavouriteCharacter] = useState("");
  const [favouritePerformance, setFavouritePerformance] = useState("");
  const [favouriteScene, setFavouriteScene] = useState("");
  const [emotionalImpact, setEmotionalImpact] = useState("");
  const [personalThoughts, setPersonalThoughts] = useState("");
  const [rewatchIntention, setRewatchIntention] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetch(`/api/user/after-credits?mediaId=${encodeURIComponent(mediaId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        setSavedNotice("");
        setError("");
        const ref = d?.reflection;
        if (ref) {
          setFavouriteCharacter(ref.favourite_character || "");
          setFavouritePerformance(ref.favourite_performance || "");
          setFavouriteScene(ref.favourite_scene || "");
          setEmotionalImpact(ref.emotional_impact || "");
          setPersonalThoughts(ref.personal_thoughts || "");
          setRewatchIntention(ref.rewatch_intention || "");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen, mediaId]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/user/after-credits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mediaId,
          mediaType,
          title,
          favouriteCharacter,
          favouritePerformance,
          favouriteScene,
          emotionalImpact,
          personalThoughts,
          rewatchIntention,
        }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(d?.error || "Could not save reflection.");
      }
      setSavedNotice("Saved privately to After Credits.");
      setTimeout(onClose, 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save reflection.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`After Credits Reflection for ${title}`}
        className="relative z-10 w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#17171B] border border-white/15 p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-[#C5A46D]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>After Credits • Optional Private Reflection</span>
            </div>
            <h2 className="font-cinzel text-xl font-bold text-[#EDEAE3] mt-1">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#77777F] hover:text-[#EDEAE3] cursor-pointer"
            aria-label="Skip and close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#77777F] flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5 text-[#C5A46D] shrink-0" />
          <span>
            Private by default. Saving a reflection never publishes a review or changes your ratings or journal.
          </span>
        </p>

        <form onSubmit={handleSave} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={favouriteCharacter}
              onChange={(e) => setFavouriteCharacter(e.target.value)}
              placeholder="Favourite character (optional)"
              className="px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
            />
            <input
              type="text"
              value={favouritePerformance}
              onChange={(e) => setFavouritePerformance(e.target.value)}
              placeholder="Favourite performance (optional)"
              className="px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
            />
          </div>

          <input
            type="text"
            value={favouriteScene}
            onChange={(e) => setFavouriteScene(e.target.value)}
            placeholder="Standout scene or moment (optional)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={emotionalImpact}
              onChange={(e) => setEmotionalImpact(e.target.value)}
              placeholder="Emotional impact (e.g. Haunting, Cathartic)"
              className="px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
            />
            <select
              value={rewatchIntention}
              onChange={(e) => setRewatchIntention(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
            >
              <option value="">Rewatch intention (optional)</option>
              <option value="definitely">Definitely will rewatch</option>
              <option value="maybe">Maybe someday</option>
              <option value="one_time">Powerful one-time experience</option>
            </select>
          </div>

          <textarea
            rows={3}
            value={personalThoughts}
            onChange={(e) => setPersonalThoughts(e.target.value)}
            placeholder="Private thoughts after the credits roll..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
          />

          {error && <p className="text-red-400 text-xs">{error}</p>}
          {savedNotice && (
            <p className="text-emerald-400 text-xs flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              <span>{savedNotice}</span>
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#09090B] border border-white/10 text-[#A1A1AA] hover:text-[#EDEAE3] cursor-pointer"
            >
              Skip
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Privately"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
