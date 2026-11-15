"use client";

import { useSyncExternalStore } from "react";

function subscribe() {
  return () => {};
}

/**
 * Universal hydration hook ensuring components render server-consistent HTML on the first pass
 * before transitioning to client-only (e.g. LocalStorage/Zustand persisted) state.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
