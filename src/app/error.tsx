"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("CINNOIR route error:", error);
  }, [error]);

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <AlertTriangle className="mb-4 h-10 w-10 text-[#C5A46D]" />
      <h1 className="font-cinzel text-2xl font-bold text-[#EDEAE3]">The reel slipped.</h1>
      <p className="mt-2 max-w-md text-sm text-[#77777F]">
        This section could not be loaded. Your personal vault remains safe.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#C5A46D] px-4 py-2 text-xs font-semibold text-[#09090B]"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Try again
      </button>
    </main>
  );
}
