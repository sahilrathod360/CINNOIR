"use client";

import { useState } from "react";
import { Star } from "lucide-react";

interface InteractiveStarRatingProps {
  value: number;
  onChange: (rating: number) => void;
  onClear?: () => void;
  size?: "md" | "lg";
  disabled?: boolean;
  label?: string;
}

export default function InteractiveStarRating({
  value,
  onChange,
  onClear,
  size = "lg",
  disabled = false,
  label = "Your Rating",
}: InteractiveStarRatingProps) {
  const [hoverValue, setHoverValue] = useState<number | null>(null);
  const displayValue = hoverValue !== null ? hoverValue : value;

  const starDimension = size === "lg" ? "w-8 h-8 sm:w-9 sm:h-9" : "w-5 h-5";

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      const next = Math.min(5, (value || 0) + 0.5);
      onChange(next);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      const prev = Math.max(0.5, (value || 0.5) - 0.5);
      onChange(prev);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
          {label}
        </span>
        <div className="flex items-center gap-2">
          <span className="text-sm font-mono font-bold text-[#C5A46D]">
            {displayValue > 0 ? `${displayValue.toFixed(1)} / 5.0` : "Unrated"}
          </span>
          {value > 0 && onClear && (
            <button
              type="button"
              onClick={onClear}
              disabled={disabled}
              className="text-[10px] font-mono uppercase text-[#77777F] hover:text-red-400 transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={0.5}
        aria-valuemax={5}
        aria-valuenow={value || 0}
        onKeyDown={handleKeyDown}
        onMouseLeave={() => setHoverValue(null)}
        className="inline-flex items-center gap-1.5 sm:gap-2 p-2.5 rounded-2xl bg-[#09090B]/70 border border-white/10 focus:outline-none focus:border-[#C5A46D] select-none"
      >
        {[1, 2, 3, 4, 5].map((starIndex) => {
          const halfVal = starIndex - 0.5;
          const fullVal = starIndex;
          const isFull = displayValue >= fullVal;
          const isHalf = !isFull && displayValue >= halfVal;

          return (
            <div
              key={starIndex}
              className={`relative ${starDimension} flex items-center justify-center transition-transform ${
                !disabled ? "hover:scale-110" : "opacity-60"
              }`}
            >
              {/* Base empty star */}
              <Star className={`${starDimension} text-[#77777F]/30 stroke-[1.5]`} />

              {/* Half-star fill */}
              {isHalf && (
                <div className="absolute inset-0 overflow-hidden w-1/2 pointer-events-none">
                  <Star className={`${starDimension} fill-[#C5A46D] text-[#C5A46D]`} />
                </div>
              )}

              {/* Full-star fill */}
              {isFull && (
                <Star className={`absolute inset-0 ${starDimension} fill-[#C5A46D] text-[#C5A46D] pointer-events-none`} />
              )}

              {/* Left half clickable zone (half-star) */}
              <button
                type="button"
                disabled={disabled}
                aria-label={`Rate ${halfVal} stars`}
                onMouseEnter={() => !disabled && setHoverValue(halfVal)}
                onClick={() => !disabled && onChange(halfVal)}
                className="absolute inset-y-0 left-0 w-1/2 cursor-pointer z-10 focus:outline-none"
              />

              {/* Right half clickable zone (full-star) */}
              <button
                type="button"
                disabled={disabled}
                aria-label={`Rate ${fullVal} stars`}
                onMouseEnter={() => !disabled && setHoverValue(fullVal)}
                onClick={() => !disabled && onChange(fullVal)}
                className="absolute inset-y-0 right-0 w-1/2 cursor-pointer z-10 focus:outline-none"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
