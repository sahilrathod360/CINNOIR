import Link from "next/link";
import { Film, Sparkles, Compass, Shield, Award, Heart, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "About CINNOIR — The Cinematic Sanctuary",
  description: "Learn about CINNOIR's mission, philosophy, and architectural design for true celluloid lovers.",
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-transparent text-[#EDEAE3] pt-28 pb-20 px-4 sm:px-6 lg:px-8 relative z-1">
      <div className="max-w-4xl mx-auto space-y-16">
        {/* Back Link */}
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#77777F] hover:text-[#C5A46D] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Cinema Sanctuary</span>
        </Link>

        {/* Hero Section */}
        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#17171B] border border-[#C5A46D]/30 text-xs font-mono text-[#C5A46D]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>ORIGIN & EDITORIAL VISION</span>
          </div>
          <h1 className="font-cinzel text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#EDEAE3] leading-tight">
            EVERY STORY <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#C5A46D] via-[#EDEAE3] to-[#C5A46D]">
              LEAVES A MARK.
            </span>
          </h1>
          <p className="text-lg text-[#77777F] leading-relaxed max-w-2xl">
            CINNOIR is born from a desire to rescue movie discovery from algorithmic monotony. We treat film and episodic storytelling not as disposable content streams, but as profound human expressions.
          </p>
        </div>

        {/* Identity & Etymology */}
        <div className="p-8 rounded-3xl bg-[#17171B] border border-white/8 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-80 bg-[#C5A46D]/5 rounded-full blur-3xl pointer-events-none" />
          <h2 className="font-cinzel text-2xl font-bold text-[#EDEAE3] mb-6 flex items-center gap-3">
            <Film className="w-6 h-6 text-[#C5A46D]" />
            The Anatomy of CINNOIR
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-sm text-[#77777F] leading-relaxed">
            <div className="space-y-2">
              <strong className="text-base text-[#EDEAE3] block font-cinzel tracking-wider">
                CIN — Cinema
              </strong>
              <p>
                A tribute to the tactile heritage of film: the silver screen, 35mm celluloid grain, directorial intention, and the communal experience of losing oneself in the dark.
              </p>
            </div>
            <div className="space-y-2">
              <strong className="text-base text-[#EDEAE3] block font-cinzel tracking-wider">
                NOIR — Dark & Atmospheric
              </strong>
              <p>
                An aesthetic devotion to shadow, nuance, psychological depth, and atmospheric tension. We reject flat generic layouts in favor of an evocative visual temple.
              </p>
            </div>
          </div>
        </div>

        {/* Core Pillars */}
        <div className="space-y-8">
          <h2 className="font-cinzel text-2xl font-bold text-[#EDEAE3] tracking-wide">
            Architectural Pillars
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-[#17171B]/60 border border-white/5 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#C5A46D]/20 flex items-center justify-center text-[#C5A46D]">
                <Compass className="w-5 h-5" />
              </div>
              <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">NOIRTRACKER</h3>
              <p className="text-xs text-[#77777F] leading-relaxed">
                Precision tracking for global television broadcast schedules, countdown clocks to theater & digital premieres, and progress across seasons.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#17171B]/60 border border-white/5 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#C5A46D]/20 flex items-center justify-center text-[#C5A46D]">
                <Sparkles className="w-5 h-5" />
              </div>
              <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">Cinematic DNA</h3>
              <p className="text-xs text-[#77777F] leading-relaxed">
                Deep personal taste analysis that measures psychological complexity, narrative intensity, and visual tone rather than basic genre tags.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-[#17171B]/60 border border-white/5 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#C5A46D]/20 flex items-center justify-center text-[#C5A46D]">
                <Shield className="w-5 h-5" />
              </div>
              <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">Local Vault Privacy</h3>
              <p className="text-xs text-[#77777F] leading-relaxed">
                Your private ratings, review drafts, watchlists, and settings persist securely within your browser vault, giving you total data autonomy.
              </p>
            </div>
          </div>
        </div>

        {/* Global Cinema & India Launch */}
        <div className="p-8 rounded-3xl bg-[#17171B] border border-white/8 space-y-4">
          <h2 className="font-cinzel text-xl font-bold text-[#EDEAE3]">
            Global Vision, Indian Roots
          </h2>
          <p className="text-sm text-[#77777F] leading-relaxed">
            CINNOIR initiates its journey with special attention to India’s rich tapestry of regional cinema — Hindi, Malayalam, Tamil, Telugu, Bengali, and Marathi auteur cinema — while standing side-by-side with global masterpieces from South Korea, France, Japan, Scandinavia, and Hollywood.
          </p>
        </div>

        {/* Creator & Colophon */}
        <div className="pt-8 border-t border-white/8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="font-cinzel text-base font-bold text-[#EDEAE3]">
              Architect & Lead Designer
            </div>
            <div className="text-sm text-[#C5A46D] font-mono mt-0.5">
              Sahil Rathod
            </div>
            <p className="text-xs text-[#77777F] mt-1">
              Engineered with passion for cinema, design fidelity, and modern web craft.
            </p>
          </div>
          <Link
            href="/contact"
            className="px-5 py-2.5 rounded-xl bg-[#C5A46D] text-[#09090B] font-semibold text-xs tracking-wider uppercase hover:bg-[#d8b57e] transition-all"
          >
            Curator Inquiries
          </Link>
        </div>
      </div>
    </div>
  );
}
