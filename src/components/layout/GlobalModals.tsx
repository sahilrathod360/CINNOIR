"use client";

import { useEffect } from "react";
import dynamic from "next/dynamic";
import { useCinnoirStore } from "@/store/useCinnoirStore";

const SearchCommandPalette = dynamic(
  () => import("@/components/search/SearchCommandPalette"),
  { ssr: false }
);

const NotificationDrawer = dynamic(
  () => import("@/components/layout/NotificationDrawer"),
  { ssr: false }
);

const SettingsModal = dynamic(
  () => import("@/components/layout/SettingsModal"),
  { ssr: false }
);

const AuthModal = dynamic(
  () => import("@/components/auth/AuthModal"),
  { ssr: false }
);

export default function GlobalModals() {
  const {
    isSearchOpen,
    openSearch,
    closeSearch,
    isNotificationsOpen,
    isSettingsOpen,
    isAuthOpen,
    closeAuth,
    authMode,
  } = useCinnoirStore();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (isSearchOpen) closeSearch();
        else openSearch();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSearchOpen, openSearch, closeSearch]);

  return (
    <>
      {isSearchOpen && <SearchCommandPalette />}
      {isNotificationsOpen && <NotificationDrawer />}
      {isSettingsOpen && <SettingsModal />}
      {isAuthOpen && (
        <AuthModal
          isOpen={isAuthOpen}
          onClose={closeAuth}
          defaultMode={authMode === "signin" ? "login" : "signup"}
        />
      )}
    </>
  );
}
