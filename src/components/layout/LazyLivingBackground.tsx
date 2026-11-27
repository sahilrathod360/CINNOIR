"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const CinematicLivingBackground = dynamic(() => import("./CinematicLivingBackground"), {
  ssr: false,
});

export default function LazyLivingBackground() {
  const [shouldRender, setShouldRender] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Defer Three.js mount until idle/after first paint to keep initial load fast
    const id =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(() => setShouldRender(true), { timeout: 1200 })
        : window.setTimeout(() => setShouldRender(true), 400);

    return () => {
      if (typeof window.cancelIdleCallback === "function" && typeof id === "number") {
        window.cancelIdleCallback(id);
      } else {
        clearTimeout(id as number);
      }
    };
  }, []);

  if (!shouldRender) return null;
  return <CinematicLivingBackground />;
}
