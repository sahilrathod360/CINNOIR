import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { MOCK_GENRES } from "@/data/mockData";

const GENRE_FLAVORS: Record<string, { tag: string; description: string }> = {
  "Psychological Thriller": { tag: "Mind Games", description: "Fractured realities, paranoia, and moral descent." },
  "Thriller": { tag: "Suspense", description: "Heart-pounding tension, pursuit, and stakes." },
  "Crime": { tag: "Underworld", description: "Heists, underworld cartels, and police corruption." },
  "Mystery": { tag: "Investigation", description: "Concealed truths, cryptic clues, and sudden revelations." },
  "Horror": { tag: "Macabre", description: "Gothic dread, folklore, and supernatural dread." },
  "Romance": { tag: "Passions", description: "Destined encounters, longing, and bittersweet devotion." },
  "Romantic Comedy": { tag: "Wit & Spark", description: "Charming dynamics, playful friction, and warmth." },
  "Science Fiction": { tag: "Speculative", description: "Futuristic dystopias, artificial minds, and cosmos." },
  "Drama": { tag: "Humanity", description: "Profound character arcs and existential conflicts." },
  "Action": { tag: "Visceral", description: "Kinetic choreography, explosive spectacles, and survival." },
  "Comedy": { tag: "Satire", description: "Dark humor, razor-sharp wit, and absurdity." },
  "Documentary": { tag: "Truth", description: "Uncompromising investigative portraits of reality." },
  "Animation": { tag: "Artistry", description: "Visionary aesthetic craftsmanship without boundaries." },
};

export default function GenreGridSection() {
  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <div className="flex items-end justify-between mb-8">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
            <span className="text-xs uppercase font-medium tracking-[0.2em] text-[#C5A46D]">
              Categorical Archives
            </span>
          </div>
          <h2 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3] tracking-tight mt-1">
            EXPLORE BY GENRE
          </h2>
        </div>
        <Link
          href="/discover"
          className="text-xs text-[#C5A46D] hover:underline font-medium tracking-wider uppercase"
        >
          View Full Index →
        </Link>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {MOCK_GENRES.map((genre) => {
          const flavor = GENRE_FLAVORS[genre] || { tag: "Cinema", description: "Curated cinematic works." };
          return (
            <Link
              key={genre}
              href={`/discover?genre=${encodeURIComponent(genre)}`}
              className="group p-4 sm:p-5 rounded-xl bg-[#17171B]/60 hover:bg-[#17171B] border border-white/6 hover:border-[#C5A46D]/40 transition-all duration-300 flex flex-col justify-between hover:shadow-[0_8px_25px_rgba(0,0,0,0.5)]"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] uppercase font-mono tracking-wider text-[#C5A46D]">
                    {flavor.tag}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#77777F] group-hover:text-[#C5A46D] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                </div>
                <h3 className="font-cinzel text-sm sm:text-base font-semibold text-[#EDEAE3] group-hover:text-[#DFCA9F] transition-colors">
                  {genre}
                </h3>
              </div>
              <p className="text-[11px] text-[#77777F] mt-2 line-clamp-2 leading-relaxed">
                {flavor.description}
              </p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
