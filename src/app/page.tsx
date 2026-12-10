import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, CalendarDays, Film, ListVideo, Newspaper } from "lucide-react";
import { MediaDataService } from "@/services/tmdb";
import type { MediaItem } from "@/types";
import CinemaHeroStage from "@/components/home/CinemaHeroStage";

export const revalidate = 900;

const shortcuts = [
  { href: "/watchlist", label: "Watchlist", icon: ListVideo },
  { href: "/calendar", label: "Release calendar", icon: CalendarDays },
  { href: "/moods", label: "Browse by mood", icon: Film },
  { href: "/news", label: "Film & TV news", icon: Newspaper },
];

function TrendingShelf({ items, title, href }: { items: MediaItem[]; title: string; href: string }) {
  if (!items.length) return null;

  return (
    <section className="min-w-0">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>
        <Link href={href} className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-medium underline-offset-4 hover:underline">
          View all <ArrowUpRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      <ul className="grid auto-cols-[minmax(7.5rem,35%)] grid-flow-col gap-3 overflow-x-auto pb-2 sm:auto-cols-auto sm:grid-flow-row sm:grid-cols-6 sm:gap-4">
        {items.map((item) => (
          <li key={item.id} className="min-w-0">
            <Link href={`/${item.type}/${item.slug}`} prefetch={false} className="group block">
              <div className="relative aspect-[2/3] overflow-hidden rounded-lg bg-neutral-800">
                {item.posterUrl && (
                  <Image
                    src={item.posterUrl}
                    alt=""
                    fill
                    sizes="(max-width: 639px) 35vw, (max-width: 1280px) 16vw, 190px"
                    className="object-cover"
                  />
                )}
              </div>
              <h3 className="mt-2 line-clamp-2 text-sm font-medium leading-snug underline-offset-4 group-hover:underline">
                {item.title}
              </h3>
              {item.releaseYear && <p className="mt-0.5 text-xs opacity-65">{item.releaseYear}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function HomePage() {
  const [movies, shows] = await Promise.all([
    MediaDataService.getTrendingMovies(8),
    MediaDataService.getTrendingTV(6),
  ]);
  const featured = [...movies, ...shows].find((item) => item.backdropUrl.includes("image.tmdb.org/") && item.slug);
  const movieShelf = movies.filter((item) => item !== featured).slice(0, 6);
  const tvShelf = shows.filter((item) => item !== featured).slice(0, 6);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-7 px-4 pb-10 pt-4 sm:space-y-9 sm:px-6 sm:pt-6 lg:px-8">
      <CinemaHeroStage featured={featured} />

      <nav aria-label="More ways to browse" className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {shortcuts.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} prefetch={false} className="flex min-h-11 items-center gap-2 rounded-lg border border-current/15 px-3 py-2 text-sm font-medium hover:bg-current/5">
            <Icon aria-hidden="true" className="size-4 shrink-0 opacity-70" />
            {label}
          </Link>
        ))}
      </nav>

      <TrendingShelf items={movieShelf} title="Trending films" href="/discover?type=movie&filter=trending" />
      <TrendingShelf items={tvShelf} title="Trending series" href="/discover?type=tv&filter=trending" />
      {movieShelf.length === 0 && tvShelf.length === 0 && (
        <p className="text-sm opacity-75">Trending titles are temporarily unavailable. <Link href="/discover" className="underline">Browse the catalogue</Link>.</p>
      )}
    </div>
  );
}
