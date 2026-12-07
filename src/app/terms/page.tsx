import Link from "next/link";
import { FileText, ArrowLeft, AlertTriangle, Shield } from "lucide-react";

export const metadata = {
  title: "Terms of Service — CINNOIR",
  description: "Terms and conditions governing the use of the CINNOIR cinema discovery platform.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#08090A] text-[#E4E5E7] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#92979E] hover:text-[#E4E5E7] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to CINNOIR</span>
        </Link>

        <header className="space-y-3 pb-6 border-b border-white/[0.08]">
          <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-[0.22em] text-[#92979E]">
            <FileText className="w-3.5 h-3.5 text-[#A62633]" />
            <span>Terms of Service</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#E4E5E7]">
            Terms of Use
          </h1>
          <p className="text-xs font-mono text-[#92979E]">
            Last Updated: December 2026
          </p>
        </header>

        <div className="space-y-5 text-sm text-[#92979E] leading-relaxed">
          <section className="p-6 rounded-xl bg-[#111214] border border-white/[0.08] space-y-3">
            <h2 className="text-base font-semibold text-[#E4E5E7]">
              1. Acceptance of Terms
            </h2>
            <p>
              By accessing or using CINNOIR, you agree to comply with these Terms of Use and our Privacy Policy. If you do not agree, please discontinue use of the platform.
            </p>
          </section>

          <section className="p-6 rounded-xl bg-[#111214] border border-white/[0.08] space-y-3">
            <h2 className="text-base font-semibold text-[#E4E5E7]">
              2. Catalog &amp; Third-Party Attribution
            </h2>
            <p>
              Film and television metadata, release schedules, cast credits, and artwork are sourced from TMDB, OMDb, TVmaze, and Watchmode. This product uses the TMDB API but is not endorsed or certified by TMDB.
            </p>
          </section>

          <section className="p-6 rounded-xl bg-[#111214] border border-white/[0.08] space-y-3">
            <h2 className="text-base font-semibold text-[#E4E5E7] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#A62633]" />
              <span>3. Community Conduct</span>
            </h2>
            <p>
              Members posting reviews, season notes, or comments must refrain from abusive content, spam, automated scraping, or attempts to access other users&apos; private records, and should mark plot spoilers appropriately.
            </p>
          </section>

          <section className="p-6 rounded-xl bg-[#111214] border border-white/[0.08] space-y-3">
            <h2 className="text-base font-semibold text-[#E4E5E7] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#A62633]" />
              <span>4. Disclaimer</span>
            </h2>
            <p>
              CINNOIR, NOIRTRACKER schedules, and AI recommendations are provided on an &quot;as-is&quot; and &quot;as-available&quot; basis. Release dates and OTT availability depend on third-party provider feeds and regional announcements.
            </p>
          </section>

          <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs">
            <span>Questions regarding these terms:</span>
            <Link href="/contact" className="text-[#E4E5E7] hover:underline font-mono">
              Contact CINNOIR
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
