"use client";

import { useEffect, Suspense } from "react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import ProfileClient from "./[username]/ProfileClient";
import { Loader2 } from "lucide-react";

export default function CurrentUserProfilePage() {
  const { currentUser, isAuthLoading, openAuth } = useCinnoirStore();

  useEffect(() => {
    if (!isAuthLoading && !currentUser) {
      openAuth("signin");
    }
  }, [isAuthLoading, currentUser, openAuth]);

  if (isAuthLoading) {
    return (
      <div className="w-full min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#C5A46D]" />
      </div>
    );
  }

  const username = currentUser?.username || "curator";
  return (
    <Suspense
      fallback={
        <div className="w-full min-h-screen flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#C5A46D]" />
        </div>
      }
    >
      <ProfileClient username={username} isOwnProfile={true} />
    </Suspense>
  );
}
