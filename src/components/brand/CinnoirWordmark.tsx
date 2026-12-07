"use client";

interface CinnoirWordmarkProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const LETTERS = ["C", "I", "N", "N", "O", "I", "R"] as const;

export default function CinnoirWordmark({ size = "md", className = "" }: CinnoirWordmarkProps) {
  const sizeClass =
    size === "sm"
      ? "text-base tracking-[0.22em]"
      : size === "lg"
      ? "text-xl sm:text-2xl tracking-[0.26em]"
      : "text-base sm:text-lg tracking-[0.24em]";

  return (
    <span
      className={`cinnoir-wordmark group/wm relative inline-flex items-center font-sans font-extrabold uppercase select-none leading-none ${sizeClass} ${className}`}
      aria-label="CINNOIR"
    >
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
