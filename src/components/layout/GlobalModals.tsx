"use client";

import dynamic from "next/dynamic";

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

export default function GlobalModals() {
  return (
    <>
      <SearchCommandPalette />
      <NotificationDrawer />
      <SettingsModal />
    </>
  );
}
