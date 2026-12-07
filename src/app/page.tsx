import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Star, Calendar, Flame, Dna, Tv, Users, Newspaper } from "lucide-react";
import { MediaDataService } from "@/services/tmdb";
import { getCinemaNews } from "@/lib/news";
import { MediaItem } from "@/types";
import CinemaHeroStage from "@/components/home/CinemaHeroStage";
import HomePersonalizedSection from "@/components/home/HomePersonalizedSection";
import "./home.css";

export const revalidate = 900;

const MOOD_CARDS = [
  {
    title: "Midnight Noir",
    subtitle: "Shadowed streets, moral ambiguity, slow tension",
    href: "/moods?mood=noir",
  },
  {
    title: "Visceral Crime",
    subtitle: "High-stakes heists, detectives, relentless pacing",
    href: "/discover?type=movie&genres=80,53",
  },
  {
    title: "Philosophical Sci-Fi",
    subtitle: "Memory, time, and speculative worlds",
    href: "/discover?type=movie&genres=878,18",
  },
  {
    title: "Atmospheric Horror",
    subtitle: "Dread, folklore, and psychological unease",
    href: "/discover?type=movie&genres=27,9648",
  },
  {
    title: "Intimate Drama",
    subtitle: "Character-driven stories with lasting weight",
    href: "/discover?type=movie&genres=18",
  },
  {
    title: "Prestige Series",
    subtitle: "Multi-season arcs built for deep investment",
    href: "/discover?type=tv&filter=top_rated",
  },
];

const GENRE_COMBOS = [
  {
    label: "Crime + Drama + Thriller",
    meta: "Strict AND-matched suspense",
    href: "/discover?type=movie&genres=80,18,53",
  },
  {
    label: "Sci-Fi + Mystery",
    meta: "Cerebral puzzle cinema",
    href: "/discover?type=movie&genres=878,9648",
  },
  {
    label: "Action + Crime",
    meta: "Kinetic neo-noir thrillers",
    href: "/discover?type=movie&genres=28,80",
  },
  {
    label: "Drama + Mystery (TV)",
    meta: "Layered episodic storytelling",
    href: "/discover?type=tv&genres=18,9648",
  },
];

function deduplicateItems(items: MediaItem[], seen: Set<string>, limit: number): MediaItem[] {
  const result: MediaItem[] = [];
  for (const item of items) {
    const key = `${item.type}:${item.tmdbId || item.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(item);
    if (result.length >= limit) break;
  }
  return result;
}

function PosterGrid({ items, fallbackHref }: { items: MediaItem[]; fallbackHref: string }) {
  if (!items.length) {
    return (
      <div className="p-6 rounded-xl bg-[#121216] border border-white/8 text-xs text-[#8E8E98]">
        Catalogue titles are refreshing.{" "}
        <Link href={fallbackHref} className="text-[#D4B483] hover:underline">
          Browse full archive
        </Link>
        .
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
      {items.map((item) => {
        const href = item.type === "tv" ? `/tv/${item.slug}` : `/movie/${item.slug}`;
        return (
          <Link key={item.id} href={href} className="group space-y-2">
            <div className="cinema-poster-card relative aspect-[2/3] w-full rounded-xl bg-[#141418] border border-white/8 group-hover:border-[#C84B5B]/60">
              <Image
                src={item.posterUrl}
                alt={item.title}
                fill
                loading="lazy"
                sizes="(max-width: 640px) 46vw, (max-width: 1024px) 24vw, 16vw"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              {item.communityRating > 0 && (
                <span className="absolute top-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-mono text-[#D4B483]">
                  <Star className="w-2.5 h-2.5 fill-[#D4B483]" />
                  {item.communityRating.toFixed(1)}
                </span>
              )}
            </div>
            <div>
              <h3 className="text-xs font-semibold text-[#F2ECE4] group-hover:text-[#D4B483] transition-colors truncate">
                {item.title}
              </h3>
              <p className="text-[11px] text-[#8E8E98]">
                {item.releaseYear || (item.type === "tv" ? "Series" : "Film")}
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export default async function HomePage() {
  const [moviesRaw, showsRaw, hiddenGemsRaw, upcomingRaw, newsData] = await Promise.all([
    MediaDataService.getTrendingMovies(14),
    MediaDataService.getTrendingTV(14),
    MediaDataService.getDiscoverCategory("hidden_gems", "movie", 1).catch(() => ({ results: [] as MediaItem[] })),
    MediaDataService.getUpcomingTheatrical(8),
    getCinemaNews({ category: "All News", limit: 4 }).catch(() => ({ items: [] })),
  ]);

  const seen = new Set<string>();
  const heroItems = deduplicateItems(
    [...moviesRaw.slice(0, 3), ...showsRaw.slice(0, 2)].filter((i) => Boolean(i.backdropUrl && i.posterUrl)),
    seen,
    5
  );
  const trendingMovies = deduplicateItems(moviesRaw, seen, 6);
  const trendingTV = deduplicateItems(showsRaw, seen, 6);
  const hiddenGems = deduplicateItems(hiddenGemsRaw.results || [], seen, 6);
  const upcoming = deduplicateItems(upcomingRaw, seen, 4);
  const newsItems = (newsData?.items || []).slice(0, 4);

  return (
    <div className="w-full min-h-screen bg-[#09090B] text-[#F2ECE4]">
      {/* 1. MODERN CINEMATIC HERO */}
      <CinemaHeroStage items={heroItems} />

      {/* 2. TRENDING MOVIES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-widest text-[#C84B5B]">
              In Focus · Cinema
            </span>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F2ECE4] mt-1">
              Trending Movies
            </h2>
          </div>
          <Link
            href="/discover?type=movie&filter=trending"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#D4B483] hover:text-[#F2ECE4] transition-colors shrink-0"
          >
            <span>All Movies</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <PosterGrid items={trendingMovies} fallbackHref="/discover?type=movie" />
      </section>

      {/* 3. TRENDING TV SHOWS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 border-t border-white/6">
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-widest text-[#C84B5B]">
              Series &amp; Seasons
            </span>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F2ECE4] mt-1">
              Trending Television
            </h2>
          </div>
          <Link
            href="/discover?type=tv&filter=trending"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#D4B483] hover:text-[#F2ECE4] transition-colors shrink-0"
          >
            <span>All Series</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <PosterGrid items={trendingTV} fallbackHref="/discover?type=tv" />
      </section>

      {/* 4. PERSONALISED DISCOVERY & FIND MY TYPE */}
      <HomePersonalizedSection />

      {/* 5. HIDDEN GEMS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 border-t border-white/6">
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-widest text-[#C84B5B]">
              Curated Archive
            </span>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F2ECE4] mt-1">
              Hidden Gems
            </h2>
          </div>
          <Link
            href="/discover?type=movie&filter=hidden_gems"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#D4B483] hover:text-[#F2ECE4] transition-colors shrink-0"
          >
            <span>Browse Hidden Gems</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <PosterGrid items={hiddenGems} fallbackHref="/discover?type=movie&filter=hidden_gems" />
      </section>

      {/* 6. UPCOMING THEATRICAL & STREAMING RELEASES */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 border-t border-white/6">
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <span className="text-[11px] font-mono uppercase tracking-widest text-[#C84B5B]">
              On The Horizon
            </span>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F2ECE4] mt-1">
              Upcoming Theatrical &amp; Streaming Releases
            </h2>
          </div>
          <Link
            href="/calendar"
            className="inline-flex items-center gap-1 text-xs font-medium text-[#D4B483] hover:text-[#F2ECE4] transition-colors shrink-0"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Release Calendar</span>
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {upcoming.map((item) => (
            <Link
              key={item.id}
              href={`/movie/${item.slug}`}
              className="group rounded-xl overflow-hidden bg-[#121216] border border-white/8 hover:border-[#C84B5B]/50 transition-colors"
            >
              <div className="relative aspect-[16/9] w-full bg-[#18181D]">
                <Image
                  src={item.backdropUrl || item.posterUrl}
                  alt={item.title}
                  fill
                  loading="lazy"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#121216] via-transparent to-transparent" />
                <span className="absolute bottom-2 left-3 px-2 py-0.5 rounded bg-black/75 text-[10px] font-mono text-[#D4B483]">
                  {item.releaseDate || item.releaseYear || "TBA"}
                </span>
              </div>
              <div className="p-3.5">
                <h3 className="text-sm font-semibold text-[#F2ECE4] group-hover:text-[#D4B483] transition-colors truncate">
                  {item.title}
                </h3>
                <p className="text-[11px] text-[#8E8E98] mt-0.5 truncate">
                  {item.genres?.slice(0, 2).join(" · ") || "Theatrical Release"}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 7. EXPLORE BY MOOD & 8. EXPLORE BY GENRE COMBINATIONS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 border-t border-white/6 space-y-8">
        <div>
          <div className="flex items-end justify-between gap-4 mb-4">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#C84B5B]">
                Atmosphere
              </span>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F2ECE4] mt-1">
                Explore by Mood
              </h2>
            </div>
            <Link
              href="/moods"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#D4B483] hover:text-[#F2ECE4] transition-colors shrink-0"
            >
              <span>All Moods</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {MOOD_CARDS.map((m) => (
              <Link
                key={m.title}
                href={m.href}
                className="group p-4 rounded-xl bg-[#121216] border border-white/8 hover:border-[#C84B5B]/50 flex items-center justify-between gap-3 transition-colors"
              >
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[#F2ECE4] group-hover:text-[#D4B483] transition-colors">
                    {m.title}
                  </h3>
                  <p className="text-xs text-[#8E8E98] truncate mt-0.5">{m.subtitle}</p>
                </div>
                <Flame className="w-4 h-4 text-[#C84B5B] shrink-0 opacity-75 group-hover:opacity-100" />
              </Link>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-end justify-between gap-4 mb-4">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#C84B5B]">
                Multi-Genre AND Filtering
              </span>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F2ECE4] mt-1">
                Explore by Genre Combinations
              </h2>
            </div>
            <Link
              href="/discover"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#D4B483] hover:text-[#F2ECE4] transition-colors shrink-0"
            >
              <span>Custom Filter</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {GENRE_COMBOS.map((combo) => (
              <Link
                key={combo.label}
                href={combo.href}
                className="group p-4 rounded-xl bg-[#121216] border border-white/8 hover:border-[#D4B483]/50 transition-colors"
              >
                <div className="text-sm font-semibold text-[#F2ECE4] group-hover:text-[#D4B483] transition-colors">
                  {combo.label}
                </div>
                <div className="text-xs text-[#8E8E98] mt-1 flex items-center justify-between">
                  <span>{combo.meta}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 9. TASTE DNA + 10. NOIRTRACKER + 11. COMMUNITY */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 border-t border-white/6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Link
            href="/taste-analysis"
            className="group p-5 rounded-xl bg-[#121216] border border-white/8 hover:border-[#C84B5B]/50 space-y-2.5 transition-colors"
          >
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D4B483]">
              <Dna className="w-4 h-4 text-[#C84B5B]" />
              <span>Taste DNA</span>
            </div>
            <h3 className="text-base font-bold text-[#F2ECE4] group-hover:text-[#D4B483] transition-colors">
              Your cinematic fingerprint
            </h3>
            <p className="text-xs text-[#8E8E98] leading-relaxed">
              Derived from your movie, TV, and individual season ratings, written reviews, and This or That matchups.
            </p>
          </Link>

          <Link
            href="/noirtracker"
            className="group p-5 rounded-xl bg-[#121216] border border-white/8 hover:border-[#C84B5B]/50 space-y-2.5 transition-colors"
          >
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D4B483]">
              <Tv className="w-4 h-4 text-[#C84B5B]" />
              <span>NOIRTRACKER</span>
            </div>
            <h3 className="text-base font-bold text-[#F2ECE4] group-hover:text-[#D4B483] transition-colors">
              Opt-in episode &amp; release vault
            </h3>
            <p className="text-xs text-[#8E8E98] leading-relaxed">
              Track ongoing series episode-by-episode and count down to theatrical premieres—only when you choose Start Tracking.
            </p>
          </Link>

          <Link
            href="/friends"
            className="group p-5 rounded-xl bg-[#121216] border border-white/8 hover:border-[#C84B5B]/50 space-y-2.5 transition-colors"
          >
            <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#D4B483]">
              <Users className="w-4 h-4 text-[#C84B5B]" />
              <span>Community &amp; Friends</span>
            </div>
            <h3 className="text-base font-bold text-[#F2ECE4] group-hover:text-[#D4B483] transition-colors">
              Compare taste compatibility
            </h3>
            <p className="text-xs text-[#8E8E98] leading-relaxed">
              Follow cinephiles, read spoiler-protected series and season critiques, and discover what friends are watching.
            </p>
          </Link>
        </div>
      </section>

      {/* 12. LATEST CINEMA NEWS */}
      {newsItems.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 border-t border-white/6">
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#C84B5B]">
                Industry &amp; Releases
              </span>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F2ECE4] mt-1">
                Latest Cinema News
              </h2>
            </div>
            <Link
              href="/news"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#D4B483] hover:text-[#F2ECE4] transition-colors shrink-0"
            >
              <Newspaper className="w-3.5 h-3.5" />
              <span>All News</span>
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {newsItems.map((article) => (
              <Link
                key={article.id}
                href="/news"
                className="group p-4 rounded-xl bg-[#121216] border border-white/8 hover:border-[#C84B5B]/50 flex flex-col justify-between gap-3 transition-colors"
              >
                <div className="space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-[#D4B483]">
                    {article.source}
                  </span>
                  <h3 className="text-sm font-semibold text-[#F2ECE4] group-hover:text-[#D4B483] transition-colors line-clamp-2">
                    {article.title}
                  </h3>
                </div>
                <span className="text-[11px] text-[#8E8E98]">
                  {article.publishedAt ? new Date(article.publishedAt).toLocaleDateString() : article.source}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
