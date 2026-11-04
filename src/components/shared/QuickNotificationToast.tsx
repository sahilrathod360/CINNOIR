"use client";

import { useEffect } from "react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { CheckCircle2, X } from "lucide-react";

export default function QuickNotificationToast() {
  const { activeToast, dismissToast } = useCinnoirStore();

  useEffect(() => {
    if (!activeToast) return;
    const timer = setTimeout(() => {
      dismissToast();
    }, 4000);
    return () => clearTimeout(timer);
  }, [activeToast, dismissToast]);

  if (!activeToast) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-8 right-4 sm:right-8 z-50 animate-bounce-subtle">
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#17171B]/95 border border-[#C5A46D]/40 text-[#EDEAE3] shadow-[0_10px_35px_rgba(0,0,0,0.8)] backdrop-blur-xl max-w-sm">
        <CheckCircle2 className="w-5 h-5 text-[#C5A46D] shrink-0" />
        <div className="flex flex-col text-xs">
          <span className="font-semibold text-[#EDEAE3]">{activeToast.title}</span>
          {activeToast.message && (
            <span className="text-[#77777F] text-[11px] mt-0.5 line-clamp-1">
              {activeToast.message}
            </span>
          )}
        </div>
        <button
          onClick={dismissToast}
          className="ml-2 p-1 text-[#77777F] hover:text-[#EDEAE3] transition-colors"
          aria-label="Dismiss"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
