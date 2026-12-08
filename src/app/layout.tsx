import type { Metadata, Viewport } from "next";
import { Cinzel, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import QuickNotificationToast from "@/components/shared/QuickNotificationToast";
import LazyLivingBackground from "@/components/layout/LazyLivingBackground";
import GlobalModals from "@/components/layout/GlobalModals";
import PwaInstallPrompt from "@/components/pwa/PwaInstallPrompt";
import CinnoirDataProvider from "@/components/providers/CinnoirDataProvider";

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
  metadataBase: new URL("https://cinnoir.vercel.app"),
  title: "CINNOIR — Every Story Leaves a Mark",
  description:
    "A premier cinematic movie and television discovery, rating, reviewing and social platform. Experience taste analysis, film comparisons, and curated noir aesthetics.",
  applicationName: "CINNOIR",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon-16.png", sizes: "16x16", type: "image/png" },
      { url: "/icons/icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "CINNOIR",
  },
  openGraph: {
    type: "website",
    siteName: "CINNOIR",
    title: "CINNOIR — Every Story Leaves a Mark",
    description:
      "Private Cinema Vault, AI Taste Intelligence, NOIRTRACKER, and Film & Television Discovery.",
    images: [{ url: "/icons/icon-512.png", width: 512, height: 512, alt: "CINNOIR" }],
  },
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#09090B" },
    { media: "(prefers-color-scheme: light)", color: "#F7F4EC" },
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
      className={`${cinzel.variable} ${plusJakarta.variable} dark antialiased overflow-x-clip max-w-full`}
      data-theme="obsidian"
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=(localStorage.getItem('cinnoir_theme')||'obsidian').replace(/"/g,'');if(['arctic-blue','graphite-mono','oled-black'].includes(t)){t='gunmetal';}else if(['cinema-burgundy','cinema','midnight'].includes(t)){t='darkroom';}else if(!['obsidian','gunmetal','darkroom'].includes(t)){t='obsidian';}document.documentElement.setAttribute('data-theme',t);document.documentElement.classList.add('dark');document.documentElement.classList.remove('light');}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen w-full max-w-full overflow-x-clip bg-[#08090A] text-[#E4E5E7] flex flex-col font-jakarta selection:bg-[#791B24]/30 selection:text-[#E4E5E7] relative pb-16 lg:pb-0">
        {/* Lightweight Ambient Cinema Background */}
        <LazyLivingBackground />

        {/* Global Navigation */}
        <Navbar />

        {/* Global Modals, Notification Drawer & Search Command Palette */}
        <GlobalModals />

        {/* Global Toast / Feedback */}
        <QuickNotificationToast />

        {/* PWA Install Prompt */}
        <PwaInstallPrompt />

        {/* Main Content wrapped in unified SWR + Offline Data Provider */}
        <main className="flex-1 flex flex-col w-full min-w-0 max-w-full overflow-x-clip relative z-10">
          <CinnoirDataProvider>{children}</CinnoirDataProvider>
        </main>

        {/* Cinematic Footer */}
        <Footer />
      </body>
    </html>
  );
}
