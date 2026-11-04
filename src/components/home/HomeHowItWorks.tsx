import { Compass, Star, Calendar, Sparkles, Flame } from "lucide-react";

const STEPS = [
  {
    step: "01",
    title: "Curate & Rate Masterworks",
    description: "Browse global cinema across languages. Rate on our distinct 5-star scale from 'Not for me' to 'Exceptional'.",
    icon: Star,
  },
  {
    step: "02",
    title: "Track Episodes & Releases",
    description: "Use NOIRTRACKER to tick off individual TV episodes, know what's next, and count down to theatrical premieres.",
    icon: Calendar,
  },
  {
    step: "03",
    title: "Decrypt Your Taste AI",
    description: "Our signature engine deconstructs your narrative preferences, mapping you to archetypes like 'The Psychological Explorer'.",
    icon: Sparkles,
  },
  {
    step: "04",
    title: "Debate in Head-to-Head Duels",
    description: "Step into This or That. Choose between titans like Fight Club vs Shutter Island to calibrate your instincts with the world.",
    icon: Flame,
  },
];

export default function HomeHowItWorks() {
  return (
    <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-10">
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-[#C5A46D] text-[10px] font-semibold tracking-widest uppercase">
          <span>THE CINNOIR METHODOLOGY</span>
        </div>
        <h2 className="font-cinzel text-3xl sm:text-4xl font-bold text-[#EDEAE3]">
          HOW CINNOIR WORKS
        </h2>
        <p className="text-xs sm:text-sm text-[#77777F] leading-relaxed">
          Four interconnected pillars engineered to elevate film and episodic television from passive viewing into an intelligent, tracked journey.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {STEPS.map((st) => {
          const Icon = st.icon;
          return (
            <div
              key={st.step}
              className="p-6 rounded-2xl bg-[#17171B] border border-white/6 hover:border-[#C5A46D]/40 transition-all space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-[#C5A46D] font-bold">
                    STEP {st.step}
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-white/10 flex items-center justify-center text-[#EDEAE3]">
                    <Icon className="w-4 h-4 text-[#C5A46D]" />
                  </div>
                </div>

                <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
                  {st.title}
                </h3>
                <p className="text-xs text-[#77777F] leading-relaxed">
                  {st.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
