"use client";

import React from "react";

export type MonogramVariant = "primary" | "monochrome" | "light";

interface CinnoirMonogramProps {
  size?: number;
  variant?: MonogramVariant;
  className?: string;
  label?: string;
}

/**
 * Official CINNOIR CN Monogram — Variation 1 (Open Foot).
 * Preserves exact connected geometry: Ivory C with open bottom foot + Crimson N diagonal & right stem.
 */
export default function CinnoirMonogram({
  size = 32,
  variant = "primary",
  className = "",
  label,
}: CinnoirMonogramProps) {
  const cFill =
    variant === "light" ? "#0B0B0D" : variant === "monochrome" ? "currentColor" : "#F2EFE9";
  const nFill =
    variant === "monochrome" ? "currentColor" : "#A62633";

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {/* Ivory C — top hook, left stem with rounded outer corners, open bottom foot */}
      <path
        d="M156 96 H248 V156 H168 C161 156 158 160 158 168 V344 C158 352 161 356 168 356 H232 V416 H156 C118 416 96 394 96 356 V156 C96 118 118 96 156 96 Z"
        fill={cFill}
      />
      {/* Crimson N — diagonal growing from C stem + vertical right stem */}
      <path
        d="M156 96 H218 L354 352 V96 H416 V416 H354 L218 160 V96 Z"
        fill={nFill}
      />
    </svg>
  );
}
