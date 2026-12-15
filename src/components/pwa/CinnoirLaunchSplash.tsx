"use client";

import { useState, useEffect } from "react";
import Image from "next/image";

const SPLASH_KEY = "cinnoir_launch_splash_seen_v1";

export default function CinnoirLaunchSplash() {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    // Mark the session only when the splash actually starts, including Strict Mode remounts.
    let exit: ReturnType<typeof setTimeout>;
    let hide: ReturnType<typeof setTimeout>;
    const frame = requestAnimationFrame(() => {
      try {
        if (sessionStorage.getItem(SPLASH_KEY)) return;
        sessionStorage.setItem(SPLASH_KEY, "1");
      } catch { return; }
      setVisible(true);
      exit = setTimeout(() => setExiting(true), 650);
      hide = setTimeout(() => setVisible(false), 1050);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(exit);
      clearTimeout(hide);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] bg-[#09090B] flex flex-col items-center justify-center pointer-events-none transition-opacity duration-400 ${
        exiting ? "opacity-0" : "opacity-100"
      }`}
    >
      <div
        className={`flex flex-col items-center gap-4 transition-all duration-500 ${
          exiting ? "scale-105 blur-sm opacity-0" : "scale-100 blur-0 opacity-100"
        }`}
      >
        <div className="relative w-20 h-20 rounded-2xl overflow-hidden border border-[#C5A46D]/40 shadow-[0_0_40px_rgba(197,164,109,0.25)]">
          <Image
            src="/icons/icon-192.png"
            alt="CINNOIR"
            fill
            priority
            sizes="80px"
            className="object-cover"
          />
        </div>
        <div className="text-center space-y-1">
          <div className="font-cinzel text-2xl font-bold tracking-[0.28em] text-[#EDEAE3]">
            CINNOIR
          </div>
          <div className="text-[9px] font-mono uppercase tracking-[0.35em] text-[#C5A46D]">
            Cinema Noir
          </div>
        </div>
      </div>
    </div>
  );
}
