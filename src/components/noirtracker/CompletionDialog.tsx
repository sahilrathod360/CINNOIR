"use client";

import { useState } from "react";
import { Star, X, CheckCircle2, Sparkles, Tv, Film } from "lucide-react";
import { useSWRConfig } from "swr";
import { MediaItem, StarRatingValue } from "@/types";
import { useCinnoirStore } from "@/store/useCinnoirStore";

export type CompletionScope = "movie" | "season" | "series";

export interface CompletionPromptState {
  scope: CompletionScope;
  media: MediaItem;
  seasonNumber?: number;
  isOngoingSeries?: boolean;
}

interface CompletionDialogProps {
  prompt: CompletionPromptState | null;
  onClose: () => void;
}

const STAR_VALUES = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

export default function CompletionDialog({ prompt, onClose }: CompletionDialogProps) {
  const { mutate } = useSWRConfig();
  const { setRating, setShowStatus, currentUser, showToast } = useCinnoirStore();

  const [selectedRating, setSelectedRating] = useState<number>(0);
  const [reviewText, setReviewText] = useState("");
  const [containsSpoilers, setContainsSpoilers] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  if (!prompt) return null;

  const { scope, media, seasonNumber, isOngoingSeries } = prompt;

  const titleLabel =
    scope === "season"
      ? `${media.title} — Season ${seasonNumber ?? 1}`
      : media.title;

  const heading =
    scope === "movie"
      ? "Film Completed"
      : scope === "season"
        ? `Season ${seasonNumber ?? 1} Completed`
        : "Series Completed";

  const subtext =
    scope === "season" && isOngoingSeries
      ? "You're caught up on this season. Because this series is still ongoing, it will stay in your active tracker."
      : scope === "series"
        ? "Every episode is watched. Rate & review the series to sync your Library, Profile stats, and Taste DNA."
        : "Saved to your watched history. Add a rating or review, or skip to continue.";

  const revalidateUserViews = () => {
    void mutate((key) => typeof key === "string" && (
      key.startsWith("/api/user/season-ratings") ||
      key.startsWith("/api/user/season-reviews") ||
      key.startsWith("/api/user/tracker") ||
      key.startsWith("/api/media/find-my-type")
    ));
  };

  const handleConfirm = async (skipInputs: boolean) => {
    if (submitting) return;
    setSubmitting(true);
    setSaveError(null);
    try {
      if (scope === "series") {
        setShowStatus(media.id, "completed");
      }

      if (!skipInputs && currentUser) {
        const requests: Array<Promise<Response>> = [];
        if (scope === "season" && seasonNumber !== undefined) {
          if (selectedRating > 0) {
            requests.push(
              fetch("/api/user/season-ratings", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                signal: AbortSignal.timeout(10000),
                body: JSON.stringify({
                  show: media.tmdbId,
                  season: seasonNumber,
                  rating: selectedRating,
                  isWatched: true,
                }),
              })
            );
          }
          if (reviewText.trim().length >= 3) {
            requests.push(
              fetch("/api/user/season-reviews", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: AbortSignal.timeout(10000),
                body: JSON.stringify({
                  show: media.tmdbId,
                  season: seasonNumber,
                  rating: selectedRating > 0 ? selectedRating : null,
                  reviewText: reviewText.trim(),
                  containsSpoilers,
                }),
              })
            );
          }
        } else {
          if (selectedRating > 0) {
            setRating(media.id, selectedRating as StarRatingValue);
          }
          if (reviewText.trim().length >= 3) {
            requests.push(
              fetch("/api/reviews", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                signal: AbortSignal.timeout(10000),
                body: JSON.stringify({
                  mediaId: media.id,
                  rating: selectedRating > 0 ? selectedRating : 4,
                  reviewText: reviewText.trim(),
                  containsSpoilers,
                }),
              })
            );
          }
        }

        if (requests.length > 0) {
          const responses = await Promise.all(requests);
          const failed = responses.find((r) => !r.ok);
          if (failed) {
            throw new Error(`Save failed (${failed.status})`);
          }
        }
        if (scope === "season" && seasonNumber !== undefined) {
          showToast(`Season ${seasonNumber} feedback saved`, undefined, "gold");
        }
      } else if (!skipInputs && selectedRating > 0 && scope !== "season") {
        setRating(media.id, selectedRating as StarRatingValue);
      }

      revalidateUserViews();
      onClose();
    } catch {
      setSaveError("Could not save rating/review yet. Your text is preserved — please retry or skip.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="noirtracker-completion-title"
    >
      <div className="cinnoir-menu-in w-full max-w-md rounded-2xl bg-[#111318] border border-white/12 p-6 shadow-2xl space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--accent)]/15 border border-[var(--accent)]/30 flex items-center justify-center text-[var(--accent)]">
              {scope === "movie" ? <Film className="w-5 h-5" /> : <Tv className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#C5A46D] font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{heading}</span>
              </div>
              <h3 id="noirtracker-completion-title" className="text-base font-semibold text-[#F2EFE9] mt-0.5">
                {titleLabel}
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleConfirm(true)}
            aria-label="Close completion dialog"
            className="w-8 h-8 rounded-full flex items-center justify-center text-[#969BA3] hover:text-[#F2EFE9] hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs leading-relaxed text-[#969BA3]">{subtext}</p>

        {/* Half-star / Full-star rating selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#EDEAE3] font-medium">Your Rating (optional)</span>
            <span className="text-[#C5A46D] font-mono">
              {selectedRating > 0 ? `${selectedRating.toFixed(1)} / 5.0` : "Unrated"}
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {STAR_VALUES.map((val) => {
              const active = selectedRating === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setSelectedRating(active ? 0 : val)}
                  className={`py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1 border transition-colors cursor-pointer ${
                    active
                      ? "bg-[#C5A46D]/20 border-[#C5A46D] text-[#F2EFE9]"
                      : "bg-white/[0.03] border-white/[0.08] text-[#969BA3] hover:text-[#F2EFE9] hover:border-white/20"
                  }`}
                >
                  <Star className={`w-3 h-3 ${active ? "fill-[#C5A46D] text-[#C5A46D]" : ""}`} />
                  <span>{val}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional Review */}
        <div className="space-y-2">
          <label htmlFor="completion-review" className="block text-xs font-medium text-[#EDEAE3]">
            Quick Review (optional)
          </label>
          <textarea
            id="completion-review"
            rows={3}
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder="What stood out — pacing, ending, performances?"
            className="w-full rounded-xl bg-[#090B0E] border border-white/10 px-3 py-2 text-xs text-[#F2EFE9] placeholder:text-[#6B7280] focus:outline-none focus:border-white/30"
          />
          <label className="inline-flex items-center gap-2 text-[11px] text-[#969BA3] cursor-pointer">
            <input
              type="checkbox"
              checked={containsSpoilers}
              onChange={(e) => setContainsSpoilers(e.target.checked)}
              className="rounded border-white/20 bg-[#090B0E]"
            />
            <span>Contains spoilers</span>
          </label>
        </div>

        {/* Actions */}
        {saveError && (
          <p className="text-xs text-[#E05260] bg-[#791B24]/20 border border-[#791B24]/40 rounded-lg px-3 py-2">
            {saveError}
          </p>
        )}
        <div className="flex items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirm(true)}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[#969BA3] hover:text-[#F2EFE9] hover:bg-white/[0.05] transition-colors cursor-pointer"
          >
            Skip
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleConfirm(false)}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#F2EFE9] text-[#07080A] hover:bg-white transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{submitting ? "Saving..." : "Save & Sync"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
