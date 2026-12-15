import Link from "next/link";
import { Users, ListOrdered, MessageSquare, Award, ArrowRight } from "lucide-react";

export default function HomeCommunitySocial() {
  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6">
      <div className="p-8 sm:p-12 rounded-3xl bg-[#17171B] border border-white/8 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-white/5">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
              <span className="text-xs uppercase font-medium tracking-[0.2em] text-[#C5A46D]">
                SOCIAL ARCHITECTURE
              </span>
            </div>
            <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3] tracking-tight">
              COMMUNITY FOR DEVOTED CINEPHILES
            </h2>
          </div>

          <Link
            href="/profile/cinnoir_member"
            className="text-xs text-[#C5A46D] hover:underline font-mono uppercase tracking-wider flex items-center gap-1.5"
          >
            <span>Explore Community Profiles</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-5 rounded-2xl bg-[#09090B]/60 border border-white/5 space-y-3">
            <div className="w-9 h-9 rounded-xl bg-[#17171B] border border-white/10 flex items-center justify-center text-[#C5A46D]">
              <ListOrdered className="w-4 h-4" />
            </div>
            <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
              Thematic Custom Lists
            </h3>
            <p className="text-xs text-[#77777F] leading-relaxed">
              Assemble ordered or unordered collections. From &quot;Nocturnal Minds: Bleak Realism&quot; to &quot;Celluloid Shadows: Indian Neo-Noir&quot;, share lists publicly or archive them privately.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#09090B]/60 border border-white/5 space-y-3">
            <div className="w-9 h-9 rounded-xl bg-[#17171B] border border-white/10 flex items-center justify-center text-[#C5A46D]">
              <MessageSquare className="w-4 h-4" />
            </div>
            <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
              Spoiler-Protected Discourse
            </h3>
            <p className="text-xs text-[#77777F] leading-relaxed">
              Write nuanced reviews with one-click spoiler masking. Respect the integrity of first-time viewers while facilitating deep critical debate.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-[#09090B]/60 border border-white/5 space-y-3">
            <div className="w-9 h-9 rounded-xl bg-[#17171B] border border-white/10 flex items-center justify-center text-[#C5A46D]">
              <Award className="w-4 h-4" />
            </div>
            <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
              Curator Profiles
            </h3>
            <p className="text-xs text-[#77777F] leading-relaxed">
              Showcase your permanent pantheon of four masterworks, view historic rating distributions, and exhibit your dynamic Taste Analysis badge.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
