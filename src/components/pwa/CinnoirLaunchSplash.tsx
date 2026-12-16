"use client";

import { useState, useEffect } from "react";

const SPLASH_KEY = "cinnoir_launch_splash_seen_v2";

export default function CinnoirLaunchSplash() {
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let exitTimer: ReturnType<typeof setTimeout>;
    let hideTimer: ReturnType<typeof setTimeout>;
    const frame = requestAnimationFrame(() => {
      try {
        if (sessionStorage.getItem(SPLASH_KEY)) return;
        sessionStorage.setItem(SPLASH_KEY, "1");
      } catch {
        return;
      }
      setVisible(true);
      exitTimer = setTimeout(() => setExiting(true), 620);
      hideTimer = setTimeout(() => setVisible(false), 900);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(exitTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className={`fixed inset-0 z-[100] bg-[#09090B] flex flex-col items-center justify-center pointer-events-none transition-opacity duration-300 ${
        exiting ? "opacity-0" : "opacity-100"
      }`}
    >
      <div
        className={`flex flex-col items-center gap-4 transition-all duration-300 ${
          exiting ? "scale-[1.03] opacity-0" : "scale-100 opacity-100"
        }`}
      >
        <svg
          width="76"
          height="76"
          viewBox="0 0 512 512"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="cinnoir-splash-mark"
        >
          {/* Ivory C emerges smoothly */}
          <path
            d="M156 96 H248 V156 H168 C161 156 158 160 158 168 V344 C158 352 161 356 168 356 H232 V416 H156 C118 416 96 394 96 356 V156 C96 118 118 96 156 96 Z"
            fill="#F2EFE9"
            className="cinnoir-splash-c"
          />
          {/* Crimson N reveals and settles */}
          <path
            d="M156 96 H218 L354 352 V96 H416 V416 H354 L218 160 V96 Z"
            fill="#A62633"
            className="cinnoir-splash-n"
          />
        </svg>
        <div className="text-center space-y-1 cinnoir-splash-text">
          <div className="font-sans text-xl font-extrabold tracking-[0.28em] text-[#F2EFE9]">
            CINNOIR
          </div>
          <div className="text-[10px] tracking-[0.22em] uppercase text-[#969BA3]">
            Cinema, Curated for You.
          </div>
        </div>
      </div>
    </div>
  );
}
