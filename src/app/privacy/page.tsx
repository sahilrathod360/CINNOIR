import Link from "next/link";
import { ShieldCheck, ArrowLeft, Lock, Database, EyeOff, Trash2 } from "lucide-react";

export const metadata = {
  title: "Privacy Policy — CINNOIR",
  description: "Learn how CINNOIR protects your cinematic data, privacy, and local vault preferences.",
};

export default function PrivacyPage() {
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
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>DATA PRIVACY & LOCAL VAULT PROTOCOL</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-[#EDEAE3]">
            Privacy Policy
          </h1>
          <p className="text-xs font-mono text-[#77777F]">
            Effective Date: November 2026 • Platform Version: Phase 4
          </p>
        </div>

        {/* Content Cards */}
        <div className="space-y-8 text-sm text-[#77777F] leading-relaxed">
          <section className="p-8 rounded-3xl bg-[#17171B] border border-white/8 space-y-4">
            <h2 className="font-cinzel text-xl font-bold text-[#EDEAE3] flex items-center gap-2.5">
              <Lock className="w-5 h-5 text-[#C5A46D]" />
              1. Our Foundational Stance
            </h2>
            <p>
              At CINNOIR, we believe your movie watching habits, taste explorations, and personal reviews belong to you. We do not sell your personal data, track your browsing across the wider web, or monetize your taste profile with predatory third-party advertising networks.
            </p>
          </section>

          <section className="p-8 rounded-3xl bg-[#17171B] border border-white/8 space-y-4">
            <h2 className="font-cinzel text-xl font-bold text-[#EDEAE3] flex items-center gap-2.5">
              <Database className="w-5 h-5 text-[#C5A46D]" />
              2. Local Vault Architecture
            </h2>
            <p>
              CINNOIR operates on a client-first local vault architecture. When you rate films, build custom watchlists, log tracked TV show progress in NOIRTRACKER, or adjust notification preferences, this data is saved to your browser&apos;s secured local storage (<code className="text-[#C5A46D] font-mono">cinnoir-user-store-v3</code>).
            </p>
            <ul className="list-disc pl-5 space-y-1 text-xs">
              <li>Your profile username, display name, and bio remain within your local environment until shared.</li>
              <li>Rating distributions and taste analysis vectors are calculated locally in your browser.</li>
              <li>You may wipe all local data instantly at any time via Platform Settings.</li>
            </ul>
          </section>

          <section className="p-8 rounded-3xl bg-[#17171B] border border-white/8 space-y-4">
            <h2 className="font-cinzel text-xl font-bold text-[#EDEAE3] flex items-center gap-2.5">
              <EyeOff className="w-5 h-5 text-[#C5A46D]" />
              3. TMDB API & Third-Party Interaction
            </h2>
            <p>
              CINNOIR retrieves movie and television catalog metadata, release dates, and posters via The Movie Database (TMDB) API. All TMDB API calls are routed through secure server-side proxies in Next.js. Your client-side IP address is never paired with TMDB user accounts.
            </p>
            <p className="text-xs">
              This product uses the TMDB API but is not endorsed or certified by TMDB.
            </p>
          </section>

          <section className="p-8 rounded-3xl bg-[#17171B] border border-white/8 space-y-4">
            <h2 className="font-cinzel text-xl font-bold text-[#EDEAE3] flex items-center gap-2.5">
              <Trash2 className="w-5 h-5 text-[#C5A46D]" />
              4. Complete User Control
            </h2>
            <p>
              You maintain sovereign control over your data. You can export your review history, switch profile visibility to private, or purge all cached watchlists without asking for permission.
            </p>
          </section>

          <section className="pt-4 border-t border-white/8 text-xs text-[#77777F]">
            For questions regarding privacy practices, contact us at{" "}
            <Link href="/contact" className="text-[#C5A46D] hover:underline">
              curator@cinnoir.film
            </Link>.
          </section>
        </div>
      </div>
    </div>
  );
}
