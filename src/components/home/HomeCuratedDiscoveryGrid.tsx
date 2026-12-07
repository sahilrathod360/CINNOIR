import Link from "next/link";
import { ArrowRight, Brain, Compass, Flame, Sparkles, Tv, Users } from "lucide-react";

const CURATED_MOODS = [
  {
    id: "mind-bending",
    label: "Mind-Bending",
    subtitle: "Nonlinear puzzles & existential shifts",
  },
  {
    id: "dark-and-disturbing",
    label: "Dark & Disturbing",
    subtitle: "Unflinching dread & moral corrosion",
  },
  {
    id: "suspenseful",
    label: "Suspenseful",
    subtitle: "Taut pacing & relentless tension",
  },
  {
    id: "emotionally-intense",
    label: "Emotionally Intense",
    subtitle: "Deep character study & catharsis",
  },
  {
    id: "mysterious",
    label: "Mysterious",
    subtitle: "Cold cases & shadowy investigations",
  },
  {
    id: "thought-provoking",
    label: "Thought-Provoking",
    subtitle: "Philosophical & social cinema",
  },
];

const GENRE_COMBINATIONS = [
  {
    label: "Thriller + Comedy + Romance",
    genres: "53,35,10749",
    type: "movie",
    note: "Sharp tonal tightropes",
  },
  {
    label: "Thriller + Action + Mystery",
    genres: "53,28,9648",
    type: "movie",
    note: "Kinetic investigative noir",
  },
  {
    label: "Crime + Drama + Mystery",
    genres: "80,18,9648",
    type: "movie",
    note: "Grounded moral decay",
  },
  {
    label: "Horror + Thriller + Mystery",
    genres: "27,53,9648",
    type: "movie",
    note: "Atmospheric dread",
  },
  {
    label: "Action + Crime + Thriller",
    genres: "28,80,53",
    type: "movie",
    note: "High-stakes underworld",
  },
  {
    label: "Comedy + Romance + Drama",
    genres: "35,10749,18",
    type: "movie",
    note: "Human intimacy & wit",
  },
];

const FEATURE_PILLARS = [
  {
    title: "Find My Type",
    description:
      "Calibrated Movie and TV recommendations grounded in your ratings, reviews, favorites, and watched exclusions.",
    href: "/find-my-type",
    icon: Sparkles,
  },
  {
    title: "NOIRTRACKER",
    description:
      "Track series episode by episode and keep upcoming theatrical releases organized without clutter.",
    href: "/noirtracker",
    icon: Tv,
  },
  {
    title: "Taste DNA",
    description:
      "See your real genre, country, language, director, and theme patterns derived strictly from your activity.",
    href: "/taste-analysis",
    icon: Brain,
  },
  {
    title: "This or That",
    description:
      "Head-to-head Movie vs. Movie and TV vs. TV comparisons that sharpen your personal taste profile.",
    href: "/this-or-that",
    icon: Flame,
  },
];

export default function HomeCuratedDiscoveryGrid() {
  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
      {/* Curated Mood Collections & Multi-Genre Combinations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Moods */}
        <div className="rounded-xl bg-[var(--bg-surface)] border border-white/8 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent)]">
                Atmospheric Curation
              </span>
              <h2 className="font-cinzel text-lg sm:text-xl font-bold text-[#EDEAE3]">
                Curated Mood Collections
              </h2>
            </div>
            <Link
              href="/moods"
              className="text-xs text-[var(--accent)] hover:underline inline-flex items-center gap-1"
            >
              <span>All Moods</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {CURATED_MOODS.map((m) => (
              <Link
                key={m.id}
                href={`/moods?mood=${m.id}`}
                className="p-3 rounded-lg bg-[var(--bg-primary)]/70 border border-white/6 hover:border-[var(--accent)]/50 transition-colors group"
              >
                <div className="text-xs font-semibold text-[#EDEAE3] group-hover:text-[var(--accent)] transition-colors">
                  {m.label}
                </div>
                <div className="text-[11px] text-[#8E8E98] mt-0.5">{m.subtitle}</div>
              </Link>
            ))}
          </div>
        </div>

        {/* Multi-Genre Combinations */}
        <div className="rounded-xl bg-[var(--bg-surface)] border border-white/8 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent)]">
                Intersection Filtering
              </span>
              <h2 className="font-cinzel text-lg sm:text-xl font-bold text-[#EDEAE3]">
                Multi-Genre Combinations
              </h2>
            </div>
            <Link
              href="/discover"
              className="text-xs text-[var(--accent)] hover:underline inline-flex items-center gap-1"
            >
              <span>Custom Mix</span>
              <Compass className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {GENRE_COMBINATIONS.map((combo) => (
              <Link
                key={combo.genres}
                href={`/discover?type=${combo.type}&genres=${combo.genres}`}
                className="p-3 rounded-lg bg-[var(--bg-primary)]/70 border border-white/6 hover:border-[var(--accent)]/50 transition-colors group"
              >
                <div className="text-xs font-semibold text-[#EDEAE3] group-hover:text-[var(--accent)] transition-colors">
                  {combo.label}
                </div>
                <div className="text-[11px] text-[#8E8E98] mt-0.5">{combo.note}</div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Taste-Based Community Discovery Banner */}
      <div className="rounded-xl bg-[var(--bg-surface)] border border-white/8 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[var(--accent)]">
            <Users className="w-3.5 h-3.5" />
            <span>Taste-Based Community</span>
          </div>
          <h2 className="font-cinzel text-lg sm:text-xl font-bold text-[#EDEAE3]">
            Find Cinephiles Who Share Your Taste
          </h2>
          <p className="text-xs text-[#8E8E98]">
            Discover fellow viewers through shared highly rated films, series, genres, and reviews — never exposing private watchlists or inventing fake compatibility scores.
          </p>
        </div>
        <Link
          href="/friends"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-semibold shrink-0 transition-colors"
        >
          <span>Explore Taste Matches</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Editorial Feature Pillars */}
      <div className="space-y-4">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#8E8E98]">
            Platform Architecture
          </span>
          <h2 className="font-cinzel text-lg sm:text-xl font-bold text-[#EDEAE3]">
            Built for Serious Film &amp; Series Enthusiasts
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {FEATURE_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <Link
                key={pillar.title}
                href={pillar.href}
                className="p-4 rounded-xl bg-[var(--bg-surface)] border border-white/8 hover:border-[var(--accent)]/45 transition-colors flex flex-col justify-between gap-3 group"
              >
                <div className="space-y-2">
                  <div className="w-8 h-8 rounded-lg bg-[var(--bg-primary)] border border-white/10 flex items-center justify-center text-[var(--accent)]">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="font-cinzel text-sm font-bold text-[#EDEAE3] group-hover:text-[var(--accent)] transition-colors">
                    {pillar.title}
                  </h3>
                  <p className="text-xs text-[#8E8E98] leading-relaxed">{pillar.description}</p>
                </div>
                <span className="text-[11px] font-medium text-[var(--accent)] inline-flex items-center gap-1">
                  <span>Open</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
