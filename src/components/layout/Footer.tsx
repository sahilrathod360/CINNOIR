import Link from "next/link";
import { Sparkles, Film, Heart } from "lucide-react";
import InstallCinnoirButton from "@/components/pwa/InstallCinnoirButton";

export default function Footer() {
  return (
    <footer className="w-full bg-[#09090B] border-t border-white/8 pt-16 pb-24 lg:pb-16 text-[#77777F] relative overflow-hidden">
      {/* Subtle gold gradient accent on footer top */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-[1px] bg-gradient-to-r from-transparent via-[#C5A46D]/30 to-transparent" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8 pb-14 border-b border-white/5">
          {/* Brand Column */}
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#17171B] border border-[#C5A46D]/40 flex items-center justify-center">
                <span className="font-cinzel text-base font-bold text-[#C5A46D]">C</span>
              </div>
              <span className="font-cinzel text-xl font-bold tracking-[0.2em] text-[#EDEAE3]">
                CINNOIR
              </span>
            </Link>
            <p className="font-cinzel text-xs tracking-[0.25em] text-[#C5A46D] uppercase">
              &quot;Every story leaves a mark.&quot;
            </p>
            <p className="text-xs text-[#77777F] leading-relaxed max-w-sm">
              An evocative, non-derivative cinematic sanctuary for tracking, discovering, reviewing, and analyzing the deepest layers of world cinema and episodic storytelling.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-2">
              <span className="text-[11px] px-2.5 py-1 rounded bg-[#17171B] border border-white/5 text-[#EDEAE3]">
                Initial Launch: India
              </span>
              <span className="text-[11px] px-2.5 py-1 rounded bg-[#17171B] border border-white/5 text-[#EDEAE3]">
                Global Cinema Ready
              </span>
              <InstallCinnoirButton compact />
            </div>
          </div>

          {/* Navigation Links */}
          <div className="space-y-3">
            <h4 className="font-cinzel text-xs font-semibold text-[#EDEAE3] tracking-widest uppercase">
              Platform
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/" className="hover:text-[#EDEAE3] transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/discover" className="hover:text-[#EDEAE3] transition-colors">
                  Discover Cinema
                </Link>
              </li>
              <li>
                <Link href="/noirtracker" className="hover:text-[#EDEAE3] transition-colors flex items-center gap-1.5">
                  <span>NOIRTRACKER</span>
                  <span className="text-[9px] px-1 rounded bg-[#C5A46D]/20 text-[#C5A46D] font-mono">LIVE</span>
                </Link>
              </li>
              <li>
                <Link href="/find-my-type" className="hover:text-[#C5A46D] transition-colors flex items-center gap-1.5">
                  <span>Find My Type</span>
                  <span className="text-[9px] px-1 rounded bg-[#C5A46D]/20 text-[#C5A46D]">AI</span>
                </Link>
              </li>
              <li>
                <Link href="/this-or-that" className="hover:text-[#EDEAE3] transition-colors">
                  This or That VS
                </Link>
              </li>
              <li>
                <Link href="/watchlist" className="hover:text-[#EDEAE3] transition-colors">
                  Watchlist & Library
                </Link>
              </li>
              <li>
                <Link href="/profile" className="hover:text-[#EDEAE3] transition-colors">
                  Curator Profile
                </Link>
              </li>
            </ul>
          </div>

          {/* Categories */}
          <div className="space-y-3">
            <h4 className="font-cinzel text-xs font-semibold text-[#EDEAE3] tracking-widest uppercase">
              Categories
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/discover?genre=Psychological+Thriller" className="hover:text-[#EDEAE3] transition-colors">
                  Psychological Thrillers
                </Link>
              </li>
              <li>
                <Link href="/discover?genre=Crime" className="hover:text-[#EDEAE3] transition-colors">
                  Indian & World Neo-Noir
                </Link>
              </li>
              <li>
                <Link href="/discover?genre=Science+Fiction" className="hover:text-[#EDEAE3] transition-colors">
                  Philosophical Sci-Fi
                </Link>
              </li>
              <li>
                <Link href="/discover?genre=Horror" className="hover:text-[#EDEAE3] transition-colors">
                  Folk & Supernatural Horror
                </Link>
              </li>
              <li>
                <Link href="/discover?filter=hidden_gems" className="hover:text-[#EDEAE3] transition-colors">
                  Hidden Gems Archive
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal & Editorial */}
          <div className="space-y-3">
            <h4 className="font-cinzel text-xs font-semibold text-[#EDEAE3] tracking-widest uppercase">
              Editorial & Policy
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/about" className="hover:text-[#EDEAE3] transition-colors">
                  About CINNOIR
                </Link>
              </li>
              <li>
                <Link href="/about#pillars" className="hover:text-[#EDEAE3] transition-colors">
                  Community Guidelines
                </Link>
              </li>
              <li>
                <Link href="/terms#spoilers" className="hover:text-[#EDEAE3] transition-colors">
                  Spoiler Etiquette
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#EDEAE3] transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#EDEAE3] transition-colors">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#EDEAE3] transition-colors">
                  Curator Inquiries
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* TMDB Official Attribution Section */}
        <div className="py-6 my-6 border-y border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-3">
            {/* TMDB Primary Badge */}
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0d253f] border border-[#01b4e4]/30">
              <span className="font-extrabold text-[13px] tracking-tight bg-gradient-to-r from-[#90cea1] via-[#01b4e4] to-[#0d253f] bg-clip-text text-transparent">
                TMDB
              </span>
            </div>
            <p className="text-[11px] text-[#77777F] leading-tight max-w-xl">
              This product uses the TMDB API but is not endorsed or certified by TMDB.
            </p>
          </div>
          <a
            href="https://www.themoviedb.org"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] text-[#C5A46D] hover:underline shrink-0"
          >
            themoviedb.org
          </a>
        </div>

        {/* Bottom Credits & Copyright */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p className="text-[#77777F]">
            © {new Date().getFullYear()} CINNOIR. All rights reserved. Created with passion by{" "}
            <span className="text-[#EDEAE3] font-medium">Sahil Rathod</span>.
          </p>
          <div className="flex items-center gap-1.5 text-[#77777F]">
            <span>Crafted for true lovers of the celluloid medium</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
