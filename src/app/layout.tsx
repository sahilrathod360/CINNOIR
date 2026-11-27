import type { Metadata } from "next";
import { Cinzel, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import QuickNotificationToast from "@/components/shared/QuickNotificationToast";
import CinematicLivingBackground from "@/components/layout/CinematicLivingBackground";
import GlobalModals from "@/components/layout/GlobalModals";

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

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${cinzel.variable} ${plusJakarta.variable} dark antialiased overflow-x-clip max-w-full`}
      data-theme="cinnoir-dark"
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var s=localStorage.getItem('cinnoir_theme')||'cinnoir-dark';var t=s.replace(/"/g,'');if(t==='system'){t=window.matchMedia('(prefers-color-scheme:light)').matches?'cinnoir-light':'cinnoir-dark';}document.documentElement.setAttribute('data-theme',t);if(t==='cinnoir-light'){document.documentElement.classList.remove('dark');document.documentElement.classList.add('light');}else{document.documentElement.classList.add('dark');document.documentElement.classList.remove('light');}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen w-full max-w-full overflow-x-clip bg-[#09090B] text-[#EDEAE3] flex flex-col font-jakarta selection:bg-[#C5A46D]/20 selection:text-[#EDEAE3] relative">
        {/* Living 3D Cinematic Atmosphere Background */}
        <CinematicLivingBackground />

        {/* Global Navigation */}
        <Navbar />

        {/* Global Modals, Notification Drawer & Search Command Palette */}
        <GlobalModals />

        {/* Global Toast / Feedback */}
        <QuickNotificationToast />

        {/* Main Content */}
        <main className="flex-1 flex flex-col w-full min-w-0 max-w-full overflow-x-clip relative z-10">{children}</main>

        {/* Cinematic Footer */}
        <Footer />
      </body>
    </html>
  );
}
