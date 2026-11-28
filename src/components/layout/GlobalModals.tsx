"use client";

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
    isNotificationsOpen,
    isSettingsOpen,
    isAuthOpen,
    closeAuth,
    authMode,
  } = useCinnoirStore();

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
