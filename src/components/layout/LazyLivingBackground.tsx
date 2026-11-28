"use client";

/**
 * Ultra-lightweight CSS ambient cinema backdrop.
 * Replaces heavy Three.js WebGL particle rendering so every page loads and scrolls smoothly.
 */
export default function LazyLivingBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div className="absolute -top-40 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[#C5A46D]/[0.05] blur-[120px]" />
      <div className="absolute bottom-0 right-0 h-[340px] w-[480px] rounded-full bg-[#722D35]/[0.06] blur-[120px]" />
    </div>
  );
}
