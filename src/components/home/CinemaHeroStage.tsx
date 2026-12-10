import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import type { MediaItem } from "@/types";

export default function CinemaHeroStage({ featured }: { featured?: MediaItem }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-white/10 bg-[#17141a] text-[#f7f2ed]">
      <div className="grid items-stretch md:grid-cols-[minmax(19rem,0.85fr)_1.15fr]">
        <div className="flex flex-col justify-center px-5 py-7 sm:px-9 sm:py-10 lg:px-12 lg:py-14">
          <h1 className="max-w-[12ch] text-4xl font-semibold leading-[1.06] tracking-[-0.05em] sm:text-5xl lg:text-6xl">
            Find your next good watch.
          </h1>
          <p className="mt-4 max-w-[36ch] text-sm leading-relaxed text-[#c5bac5] sm:text-base">
            Discover films and series by what you like, keep track of what you've seen, and save a shortlist for tonight.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/find-my-type" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#f4b78e] px-4 text-sm font-semibold text-[#261518] hover:bg-[#ffd0ac]">
              Find My Type <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <Link href="/discover" className="inline-flex min-h-11 items-center rounded-lg border border-white/20 px-4 text-sm font-medium hover:bg-white/10">
              Browse titles
            </Link>
          </div>
        </div>
        {featured && (
          <Link
            href={`/${featured.type}/${featured.slug}`}
            prefetch={false}
            className="group relative isolate flex min-h-36 items-end overflow-hidden bg-[#231c25] px-5 py-4 sm:min-h-48 sm:px-7 sm:py-6 md:min-h-0"
          >
            <Image
              src={featured.backdropUrl}
              alt=""
              fill
              preload
              sizes="(max-width: 767px) 100vw, (max-width: 1280px) 56vw, 700px"
              className="object-cover"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black via-black/25 to-transparent" />
            <div className="relative flex w-full items-end justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-white/80">
                  {featured.type === "tv" ? "Featured series" : "Featured film"}
                </div>
                <h2 className="mt-1 text-lg font-semibold leading-tight text-white sm:text-2xl">{featured.title}</h2>
              </div>
              <ArrowUpRight aria-hidden="true" className="size-5 shrink-0 text-white group-hover:text-[#f4b78e]" />
            </div>
          </Link>
        )}
      </div>
    </section>
  );
}
