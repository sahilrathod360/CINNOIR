import Link from "next/link";
import { FileText, ArrowLeft, CheckCircle2, AlertTriangle, Shield } from "lucide-react";

export const metadata = {
  title: "Terms of Service — CINNOIR",
  description: "Terms and conditions governing the use of the CINNOIR cinema discovery platform.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-transparent text-[#EDEAE3] pt-28 pb-20 px-4 sm:px-6 lg:px-8 relative z-1">
      <div className="max-w-4xl mx-auto space-y-12">
        {/* Back Link */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#77777F] hover:text-[#C5A46D] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Cinema Sanctuary</span>
        </Link>

        {/* Header */}
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#17171B] border border-[#C5A46D]/30 text-xs font-mono text-[#C5A46D]">
            <FileText className="w-3.5 h-3.5" />
            <span>PLATFORM AGREEMENT & LEGAL DISCLOSURE</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#EDEAE3]">
            Terms of Service
          </h1>
          <p className="text-xs font-mono text-[#77777F]">
            Last Updated: November 2026
          </p>
        </div>

        {/* Content Sections */}
        <div className="space-y-8 text-sm text-[#77777F] leading-relaxed">
          <section className="p-8 rounded-3xl bg-[#17171B] border border-white/8 space-y-3">
            <h2 className="font-cinzel text-xl font-bold text-[#EDEAE3]">
              1. Acceptance of Terms
            </h2>
            <p>
              By accessing, browsing, or utilizing the CINNOIR platform, you agree to comply with and be bound by these Terms of Service. If you do not agree with any part of these terms, please discontinue your use of the website.
            </p>
          </section>

          <section className="p-8 rounded-3xl bg-[#17171B] border border-white/8 space-y-3">
            <h2 className="font-cinzel text-xl font-bold text-[#EDEAE3]">
              2. Intellectual Property & Catalog Attribution
            </h2>
            <p>
              The original brand identity, UI design, color harmony, typography, custom logos, code architecture, and proprietary algorithms of CINNOIR are the sole property of its creator, Sahil Rathod.
            </p>
            <p className="text-xs">
              Movie and TV show titles, summaries, production credits, poster artwork, and broadcast schedules are provided by The Movie Database (TMDB). This product uses the TMDB API but is not endorsed or certified by TMDB.
            </p>
          </section>

          <section className="p-8 rounded-3xl bg-[#17171B] border border-white/8 space-y-3">
            <h2 className="font-cinzel text-xl font-bold text-[#EDEAE3] flex items-center gap-2">
              <Shield className="w-5 h-5 text-[#C5A46D]" />
              3. Community Conduct & Spoiler Etiquette
            </h2>
            <p>
              CINNOIR is curated for movie lovers who value storytelling depth. Members writing community reviews or participating in discussion must observe civil critique and flag pivotal plot twists using the platform&apos;s spoiler warning toggle.
            </p>
          </section>

          <section className="p-8 rounded-3xl bg-[#17171B] border border-white/8 space-y-3">
            <h2 className="font-cinzel text-xl font-bold text-[#EDEAE3] flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-[#C5A46D]" />
              4. Disclaimer of Warranties
            </h2>
            <p>
              The platform and all features (including NOIRTRACKER countdowns and Taste Analysis metrics) are provided on an &quot;as-is&quot; and &quot;as-available&quot; basis for educational and entertainment tracking purposes.
            </p>
          </section>

          <div className="pt-4 border-t border-white/8 flex items-center justify-between text-xs">
            <span>Questions regarding legal terms:</span>
            <Link href="/contact" className="text-[#C5A46D] hover:underline font-mono">
              curator@cinnoir.film
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
