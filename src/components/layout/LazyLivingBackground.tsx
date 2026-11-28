"use client";

/**
 * Zero-blur CSS radial gradient ambient backdrop.
 * Avoids GPU filter:blur overdraw so mobile and desktop scroll at 60fps.
 */
export default function LazyLivingBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        backgroundImage:
          "radial-gradient(ellipse 65% 40% at 50% -5%, rgba(197, 164, 109, 0.08), transparent 70%), radial-gradient(ellipse 45% 35% at 95% 95%, rgba(114, 45, 53, 0.08), transparent 70%)",
      }}
    />
  );
}
