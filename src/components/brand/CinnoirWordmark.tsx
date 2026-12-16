"use client";

import CinnoirMonogram, { MonogramVariant } from "./CinnoirMonogram";

interface CinnoirWordmarkProps {
  size?: "sm" | "md" | "lg";
  variant?: MonogramVariant;
  showMonogram?: boolean;
  className?: string;
}

const LETTERS = ["C", "I", "N", "N", "O", "I", "R"] as const;

export default function CinnoirWordmark({
  size = "md",
  variant = "primary",
  showMonogram = true,
  className = "",
}: CinnoirWordmarkProps) {
  const sizeClass =
    size === "sm"
      ? "text-base tracking-[0.22em]"
      : size === "lg"
      ? "text-xl sm:text-2xl tracking-[0.26em]"
      : "text-base sm:text-lg tracking-[0.24em]";

  const iconSize = size === "sm" ? 20 : size === "lg" ? 28 : 24;

  return (
    <span
      className={`cinnoir-wordmark group/wm relative inline-flex items-center gap-2.5 font-sans font-extrabold uppercase select-none leading-none ${sizeClass} ${className}`}
      aria-label="CINNOIR"
    >
      {showMonogram && (
        <CinnoirMonogram
          size={iconSize}
          variant={variant}
          className="shrink-0 transition-transform duration-200 group-hover/wm:scale-[1.04]"
        />
      )}
      <span className="inline-flex overflow-hidden py-0.5" aria-hidden="true">
        {LETTERS.map((char, idx) => (
          <span
            key={`${char}-${idx}`}
            className="cinnoir-wm-letter inline-block"
            style={{ animationDelay: `${idx * 45}ms` }}
          >
            {char}
          </span>
        ))}
      </span>
    </span>
  );
}
