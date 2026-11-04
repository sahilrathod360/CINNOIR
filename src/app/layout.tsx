import type { Metadata } from "next";
import { Cinzel, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import SearchCommandPalette from "@/components/search/SearchCommandPalette";
import QuickNotificationToast from "@/components/shared/QuickNotificationToast";
import NotificationDrawer from "@/components/layout/NotificationDrawer";
import SettingsModal from "@/components/layout/SettingsModal";
import CinematicLivingBackground from "@/components/layout/CinematicLivingBackground";

const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "CINNOIR — Every Story Leaves a Mark",
  description:
    "A premier cinematic movie and television discovery, rating, reviewing and social platform. Experience taste analysis, film comparisons, and curated noir aesthetics.",
  keywords: [
    "cinema",
    "movies",
    "tv shows",
    "reviews",
    "film ratings",
    "taste analysis",
    "film noir",
    "watchlist",
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${cinzel.variable} ${plusJakarta.variable} dark antialiased`}
    >
      <body className="min-h-screen bg-[#09090B] text-[#EDEAE3] flex flex-col font-jakarta selection:bg-[#C5A46D]/20 selection:text-[#EDEAE3] relative">
        {/* Living 3D Cinematic Atmosphere Background */}
        <CinematicLivingBackground />

        {/* Global Navigation */}
        <Navbar />

        {/* Global Search Modal / Command Palette (Ctrl+K) */}
        <SearchCommandPalette />

        {/* Real Notification Center Drawer */}
        <NotificationDrawer />

        {/* Platform Preferences & Settings Modal */}
        <SettingsModal />

        {/* Global Toast / Feedback */}
        <QuickNotificationToast />

        {/* Main Content */}
        <main className="flex-1 flex flex-col relative z-10">{children}</main>

        {/* Cinematic Footer */}
        <Footer />
      </body>
    </html>
  );
}
