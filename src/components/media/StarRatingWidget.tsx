"use client";

import { useState } from "react";
import { Star, X } from "lucide-react";
import { StarRatingValue } from "@/types";
import { useCinnoirStore } from "@/store/useCinnoirStore";

interface StarRatingWidgetProps {
  mediaId: string;
  communityRating?: number;
  communityVotesCount?: number;
  size?: "sm" | "md" | "lg";
  showFeedbackText?: boolean;
}

const RATING_DESCRIPTIONS: Record<StarRatingValue, string> = {
  1: "Not for me",
  2: "Disappointing",
  3: "Average",
  4: "Really good",
  5: "Exceptional",
};

export default function StarRatingWidget({
  mediaId,
  communityRating,
  communityVotesCount,
  size = "md",
  showFeedbackText = true,
}: StarRatingWidgetProps) {
  const { userRatings, setRating, removeRating } = useCinnoirStore();
  const currentRating = userRatings[mediaId]?.rating as StarRatingValue | undefined;

  const [hoverRating, setHoverRating] = useState<number | null>(null);

  const starSizes = {
    sm: "w-3.5 h-3.5",
    md: "w-5 h-5",
    lg: "w-7 h-7",
  };

  const activeValue = hoverRating || currentRating || 0;

  const handleRate = async (starVal: StarRatingValue) => {
    setRating(mediaId, starVal);
    try {
      await fetch("/api/user/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mediaId, rating: starVal }),
      });
    } catch {
      // Offline or guest mode, optimistic store update persists locally
    }
  };

  const handleRemove = async () => {
    removeRating(mediaId);
    try {
      await fetch(`/api/user/ratings?mediaId=${encodeURIComponent(mediaId)}`, {
        method: "DELETE",
      });
    } catch {
      // Offline or guest mode
    }
  };

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-3">
        {/* Five Interactive Stars */}
        <div
          className="flex items-center gap-1"
          onMouseLeave={() => setHoverRating(null)}
        >
          {([1, 2, 3, 4, 5] as StarRatingValue[]).map((starVal) => {
            const isFilled = starVal <= activeValue;
            return (
              <button
                key={starVal}
                type="button"
                onClick={() => handleRate(starVal)}
                onMouseEnter={() => setHoverRating(starVal)}
                className="p-0.5 rounded transition-transform hover:scale-125 focus:outline-none focus:ring-1 focus:ring-[#C5A46D] cursor-pointer"
                aria-label={`Rate ${starVal} stars - ${RATING_DESCRIPTIONS[starVal]}`}
              >
                <Star
                  className={`${starSizes[size]} transition-all duration-150 ${
                    isFilled
                      ? "fill-[#C5A46D] text-[#C5A46D] drop-shadow-[0_0_8px_rgba(197,164,109,0.5)]"
                      : "text-white/20 hover:text-[#C5A46D]/60"
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Clear rating button if rated */}
        {currentRating && (
          <button
            onClick={handleRemove}
            className="text-[11px] text-[#77777F] hover:text-[#EDEAE3] hover:underline flex items-center gap-1 transition-colors"
            title="Remove your rating"
          >
            <X className="w-3 h-3" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        )}
      </div>

      {/* Dynamic Descriptor or User Status */}
      {showFeedbackText && (
        <div className="flex items-center gap-2 text-xs">
          {hoverRating ? (
            <span className="text-[#C5A46D] font-medium animate-fade-in">
              {hoverRating} ★ — {RATING_DESCRIPTIONS[hoverRating as StarRatingValue]}
            </span>
          ) : currentRating ? (
            <span className="text-[#EDEAE3] font-medium flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
              You rated: <span className="text-[#C5A46D] font-semibold">{currentRating} ★</span> (
              {RATING_DESCRIPTIONS[currentRating]})
            </span>
          ) : (
            <span className="text-[#77777F]">Click to rate this title</span>
          )}

          {communityRating !== undefined && (
            <span className="text-[#77777F] ml-auto text-[11px] font-mono">
              TMDB: <strong className="text-[#EDEAE3]">{communityRating.toFixed(1)}</strong>/5.0
              {communityVotesCount ? ` (${communityVotesCount > 1000 ? (communityVotesCount / 1000).toFixed(0) + 'k' : communityVotesCount} votes)` : ""}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
