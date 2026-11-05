"use client";

import { useState, useEffect } from "react";

/**
 * Universal hydration hook ensuring components render server-consistent HTML on the first pass
 * before transitioning to client-only (e.g. LocalStorage/Zustand persisted) state.
 */
export function useHydrated(): boolean {
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  return isHydrated;
}
