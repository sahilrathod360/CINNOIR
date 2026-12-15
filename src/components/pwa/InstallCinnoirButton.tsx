"use client";

import { useState, useEffect } from "react";
import { Download, CheckCircle2, Smartphone, Monitor, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function InstallCinnoirButton({ compact = false }: { compact?: boolean }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [platformHint, setPlatformHint] = useState<"ios" | "desktop" | "native" | "unsupported">("unsupported");
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Register service worker cleanly
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const displayMode = window.matchMedia("(display-mode: standalone)");
    const checkStandalone = () => {
      const standalone =
        displayMode.matches ||
        (window.navigator as { standalone?: boolean }).standalone === true;
      setIsInstalled(standalone);
    };
    displayMode.addEventListener("change", checkStandalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIOS = /iphone|ipad|ipod/.test(ua) && !/crios|fxios/.test(ua);
    const isDesktop = !/android|iphone|ipad|ipod|mobile/.test(ua);

    const frame = requestAnimationFrame(() => {
      checkStandalone();
      setPlatformHint(previous => previous === "native" ? previous : isIOS ? "ios" : isDesktop ? "desktop" : "unsupported");
    });

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setPlatformHint("native");
    };

    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setShowGuide(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      cancelAnimationFrame(frame);
      displayMode.removeEventListener("change", checkStandalone);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowGuide((prev) => !prev);
  };

  if (isInstalled) {
    if (compact) return null;
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-medium">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>CINNOIR Installed</span>
      </div>
    );
  }

  if (platformHint === "unsupported" && !deferredPrompt) {
    return null;
  }

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        className={`inline-flex items-center gap-1.5 rounded-xl border transition-all cursor-pointer ${
          compact
            ? "px-2.5 py-1.5 bg-[#17171B] hover:bg-[#222228] border-[#C5A46D]/30 text-[#C5A46D] text-[11px] font-medium"
            : "px-4 py-2 bg-[#C5A46D]/15 hover:bg-[#C5A46D]/25 border-[#C5A46D]/40 text-[#C5A46D] text-xs font-semibold"
        }`}
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install CINNOIR</span>
      </button>

      {showGuide && (
        <div className="absolute right-0 mt-2 w-72 p-4 rounded-2xl bg-[#17171B] border border-[#C5A46D]/30 shadow-2xl z-50 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-cinzel font-bold text-[#EDEAE3] flex items-center gap-1.5">
              {platformHint === "ios" ? (
                <Smartphone className="w-3.5 h-3.5 text-[#C5A46D]" />
              ) : (
                <Monitor className="w-3.5 h-3.5 text-[#C5A46D]" />
              )}
              <span>Install CINNOIR App</span>
            </span>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="text-[#77777F] hover:text-[#EDEAE3] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {platformHint === "ios" ? (
            <p className="text-[#A1A1AA] leading-relaxed">
              In Safari, tap the <strong className="text-[#EDEAE3]">Share</strong> button at the bottom of your screen, then choose <strong className="text-[#C5A46D]">Add to Home Screen</strong>.
            </p>
          ) : (
            <p className="text-[#A1A1AA] leading-relaxed">
              Click the <strong className="text-[#C5A46D]">Install</strong> icon in your browser&apos;s address bar (Chrome / Edge), or open the browser menu and select <strong className="text-[#EDEAE3]">Install CINNOIR</strong>.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
