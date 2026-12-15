"use client";

import { useEffect, useState } from "react";
import { SWRConfig, mutate } from "swr";
import { WifiOff } from "lucide-react";

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function swrJsonFetcher<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new HttpError(res.status, `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

export async function clearPrivateSwrCache(): Promise<void> {
  await mutate(
    (key) => {
      const url = Array.isArray(key) ? key[0] : key;
      return typeof url === "string" &&
        (url.startsWith("/api/user/") ||
          url.startsWith("/api/profiles/") ||
          url.startsWith("/api/notifications") ||
          url.startsWith("/api/social/") ||
          url.startsWith("/api/media/find-my-type") ||
          url.startsWith("/api/ai/chat") ||
          url.startsWith("home-personalized:"));
    },
    undefined,
    { revalidate: false }
  );
}

export default function CinnoirDataProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const syncStatus = () => {
      setIsOffline(typeof navigator !== "undefined" ? !navigator.onLine : false);
    };
    syncStatus();
    window.addEventListener("online", syncStatus);
    window.addEventListener("offline", syncStatus);
    return () => {
      window.removeEventListener("online", syncStatus);
      window.removeEventListener("offline", syncStatus);
    };
  }, []);

  return (
    <SWRConfig
      value={{
        fetcher: swrJsonFetcher,
        dedupingInterval: 10_000,
        revalidateOnFocus: false,
        revalidateOnReconnect: true,
        errorRetryCount: 2,
        shouldRetryOnError: (err) => {
          if (err instanceof HttpError && [400, 401, 403, 404].includes(err.status)) {
            return false;
          }
          return true;
        },
      }}
    >
      {isOffline && (
        <div
          role="status"
          className="fixed bottom-16 lg:bottom-4 left-4 z-[90] px-3 py-2 rounded-lg bg-[#1A0D10] border border-[#A62633]/50 text-xs text-[#E4E5E7] flex items-center gap-2 shadow-lg"
        >
          <WifiOff className="w-3.5 h-3.5 text-[#A62633]" />
          <span>Offline mode — showing cached catalogue data</span>
        </div>
      )}
      {children}
    </SWRConfig>
  );
}
