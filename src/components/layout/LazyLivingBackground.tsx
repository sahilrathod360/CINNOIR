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
      {/* Top projector crimson-obsidian wash */}
      <div
        className="cinnoir-ambient-orb-a absolute -top-36 left-1/2 -translate-x-1/2 w-[105vw] max-w-[1320px] h-[540px] rounded-full opacity-90"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(166, 38, 51, 0.24) 0%, rgba(121, 27, 36, 0.12) 38%, transparent 72%)",
        }}
      />
      {/* Secondary cool steel ambient depth */}
      <div
        className="cinnoir-ambient-orb-b absolute top-[32vh] -right-24 w-[70vw] max-w-[840px] h-[560px] rounded-full opacity-80"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(146, 151, 158, 0.14) 0%, rgba(100, 108, 120, 0.06) 45%, transparent 72%)",
        }}
      />
      {/* Lower left subtle amber/crimson counterweight */}
      <div
        className="cinnoir-ambient-orb-a absolute bottom-[-18vh] -left-24 w-[65vw] max-w-[780px] h-[460px] rounded-full opacity-75"
        style={{
          background:
            "radial-gradient(ellipse at center, rgba(166, 38, 51, 0.14) 0%, rgba(197, 164, 109, 0.05) 45%, transparent 72%)",
          animationDelay: "-6s",
        }}
      />
    </div>
  );
}
