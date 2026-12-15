"use client";

import { useEffect, useState } from "react";

/**
 * Lightweight GPU-composited ambient cinema backdrop.
 * Uses CSS transform/opacity only (zero WebGL/JS animation loops),
 * pauses automatically when the browser tab is hidden, and respects
 * prefers-reduced-motion.
 */
export default function LazyLivingBackground() {
  const [isHidden, setIsHidden] = useState(false);

  useEffect(() => {
    const onVisibilityChange = () => {
      setIsHidden(document.hidden);
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-0 overflow-hidden select-none ${
        isHidden ? "cinnoir-ambient-paused" : ""
      }`}
    >
      {/* Top atmospheric cinema glow */}
      <div
        className="cinnoir-ambient-orb-a absolute -top-40 left-1/2 -translate-x-1/2 w-[90vw] max-w-[1100px] h-[460px] rounded-full opacity-55"
        style={{
          background:
            "radial-gradient(ellipse at center, color-mix(in srgb, var(--accent-deep) 24%, transparent) 0%, transparent 68%)",
        }}
      />
      {/* Secondary cool steel ambient depth */}
      <div
        className="cinnoir-ambient-orb-b absolute top-[38vh] -right-32 w-[65vw] max-w-[760px] h-[520px] rounded-full opacity-35"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(146, 151, 158, 0.08) 0%, transparent 70%)",
        }}
      />
    </div>
  );
}
