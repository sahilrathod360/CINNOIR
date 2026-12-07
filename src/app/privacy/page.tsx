import Link from "next/link";
import { ShieldCheck, ArrowLeft, Lock, Database, EyeOff, Trash2, Cpu } from "lucide-react";

export const metadata = {
  title: "Privacy Policy — CINNOIR",
  description:
    "How CINNOIR handles your account, cinema library, cookies, third-party metadata providers, AI features, data export, and account deletion.",
};

export default function PrivacyPage() {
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
            <ShieldCheck className="w-3.5 h-3.5 text-[#A62633]" />
            <span>Privacy &amp; Data Practices</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#E4E5E7]">
            Privacy Policy
          </h1>
          <p className="text-xs font-mono text-[#92979E]">
            Last Updated: December 2026
          </p>
        </header>

        <div className="space-y-5 text-sm text-[#92979E] leading-relaxed">
          <section className="p-6 rounded-xl bg-[#111214] border border-white/[0.08] space-y-3">
            <h2 className="text-base font-semibold text-[#E4E5E7] flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#A62633]" />
              <span>1. Information We Collect</span>
            </h2>
            <p>
              When you create an account on CINNOIR, we store your authentication credentials via Supabase Auth (email address and hashed password) and the cinema data you choose to log: watched movies and TV shows, episode progress, ratings, reviews, season ratings, watchlists, custom collections, friend connections, and profile preferences.
            </p>
            <p className="text-xs">
              We do not sell your personal information, serve third-party advertising trackers, or build cross-site behavioral profiles.
            </p>
          </section>

          <section className="p-6 rounded-xl bg-[#111214] border border-white/[0.08] space-y-3">
            <h2 className="text-base font-semibold text-[#E4E5E7] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#A62633]" />
              <span>2. Cookies &amp; Browser Storage</span>
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-xs">
              <li>
                <strong className="text-[#E4E5E7]">Essential Session Cookies:</strong> Supabase authentication cookies (<code className="text-[#E4E5E7] font-mono">sb-*</code>) keep you signed in securely across page loads.
              </li>
              <li>
                <strong className="text-[#E4E5E7]">Local Preferences &amp; Cache:</strong> Client state and optional profile cover selections are stored in browser <code className="text-[#E4E5E7] font-mono">localStorage</code> and cleared when you sign out.
              </li>
              <li>
                <strong className="text-[#E4E5E7]">PWA Cache:</strong> The service worker caches only static application bundles and icons—never private API or account responses.
              </li>
            </ul>
          </section>

          <section className="p-6 rounded-xl bg-[#111214] border border-white/[0.08] space-y-3">
            <h2 className="text-base font-semibold text-[#E4E5E7] flex items-center gap-2">
              <EyeOff className="w-4 h-4 text-[#A62633]" />
              <span>3. Third-Party Metadata Providers</span>
            </h2>
            <p>
              Catalog titles, posters, release dates, cast, and streaming availability are retrieved server-side from TMDB, OMDb, TVmaze, and Watchmode. Client API keys are never exposed in browser bundles.
            </p>
            <p className="text-xs">
              This product uses the TMDB API but is not endorsed or certified by TMDB.
            </p>
          </section>

          <section className="p-6 rounded-xl bg-[#111214] border border-white/[0.08] space-y-3">
            <h2 className="text-base font-semibold text-[#E4E5E7] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#A62633]" />
              <span>4. AI Recommendations &amp; Chat</span>
            </h2>
            <p>
              When you use AI Chat or Find My Type, CINNOIR sends only minimal taste context (genre affinities, high-level title preferences, and your current prompt) to Gemini or Groq via server-side API routes. Passwords, session tokens, email addresses, and private notes are never sent to AI providers.
            </p>
          </section>

          <section className="p-6 rounded-xl bg-[#111214] border border-white/[0.08] space-y-3">
            <h2 className="text-base font-semibold text-[#E4E5E7] flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-[#A62633]" />
              <span>5. Visibility Controls, Data Export &amp; Account Deletion</span>
            </h2>
            <ul className="list-disc pl-5 space-y-1.5 text-xs">
              <li>You can switch your profile between Public and Private in Settings at any time.</li>
              <li>You can export your watched history, ratings, watchlist, and reviews as CSV or JSON from your Profile Statistics tab.</li>
              <li>You can permanently delete your account and associated records from Settings (with password verification).</li>
            </ul>
          </section>

          <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs">
            <span>Questions regarding privacy practices:</span>
            <Link href="/contact" className="text-[#E4E5E7] hover:underline font-mono">
              Contact CINNOIR
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
