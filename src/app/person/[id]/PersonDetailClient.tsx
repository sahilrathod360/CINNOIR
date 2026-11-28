"use client";

import { useState, useMemo, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  User,
  Film,
  Tv,
  Calendar,
  MapPin,
  Star,
  ExternalLink,
  Clapperboard,
  PenTool,
  Award,
  Users,
} from "lucide-react";
import { PersonDetails, PersonCreditItem } from "@/types";
import AwardsSection from "@/components/media/AwardsSection";
import { useCinnoirStore } from "@/store/useCinnoirStore";

export default function PersonDetailClient({ person }: { person: PersonDetails }) {
  const defaultTab =
    person.knownForDepartment === "Directing" && person.directingCredits.length > 0
      ? "directing"
      : person.knownForDepartment === "Writing" && person.writingCredits.length > 0
      ? "writing"
      : person.actingCredits.length > 0
      ? "acting"
      : "all";

  const { userRatings, trackedMovies, trackedShows } = useCinnoirStore();
  const [activeDept, setActiveDept] = useState<
    "all" | "directing" | "acting" | "writing" | "production"
  >(defaultTab);
  const [formatFilter, setFormatFilter] = useState<"all" | "movie" | "tv">("all");
  const [sortBy, setSortBy] = useState<"popularity" | "year" | "chronological" | "rating">("year");
  const [unwatchedOnly, setUnwatchedOnly] = useState(false);
  const [expandBio, setExpandBio] = useState(false);
  const [collaborators, setCollaborators] = useState<Array<{ id?: number; name: string; count: number }>>([]);

  useEffect(() => {
    let active = true;
    const seenIds = new Set<string>();
    const topMovies = [...person.directingCredits, ...person.actingCredits]
      .filter((c) => {
        if (c.mediaType !== "movie" || seenIds.has(c.id)) return false;
        seenIds.add(c.id);
        return true;
      })
      .sort((a, b) => b.popularity - a.popularity)
      .slice(0, 5);

    if (topMovies.length === 0) return;
    Promise.all(
      topMovies.map((m) =>
        fetch(`/api/media/movie-details/${m.id}`)
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null)
      )
    ).then((results) => {
      if (!active) return;
      const counts = new Map<string, { id?: number; name: string; count: number }>();
      for (const res of results) {
        const castList: Array<{ id?: number; name: string }> =
          res?.movie?.cast || res?.cast || [];
        for (const c of castList.slice(0, 8)) {
          if (!c?.name || c.name === person.name) continue;
          const prev = counts.get(c.name) || { id: c.id, name: c.name, count: 0 };
          if (!prev.id && c.id) prev.id = c.id;
          prev.count += 1;
          counts.set(c.name, prev);
        }
      }
      const sorted = Array.from(counts.values())
        .filter((x) => x.count >= 2)
        .sort((a, b) => b.count - a.count)
        .slice(0, 6);
      setCollaborators(sorted);
    });
    return () => {
      active = false;
    };
  }, [person]);

  const activeCredits = useMemo(() => {
    let pool: PersonCreditItem[] = [];
    if (activeDept === "directing") pool = person.directingCredits;
    else if (activeDept === "acting") pool = person.actingCredits;
    else if (activeDept === "writing") pool = person.writingCredits;
    else if (activeDept === "production") pool = person.productionCredits;
    else {
      pool = [
        ...person.directingCredits,
        ...person.writingCredits,
        ...person.actingCredits,
        ...person.productionCredits,
      ];
    }

    let filtered =
      formatFilter === "all" ? pool : pool.filter((c) => c.mediaType === formatFilter);

    if (unwatchedOnly) {
      filtered = filtered.filter((c) => {
        const key = String(c.id);
        const isWatched =
          Boolean(userRatings[key]?.rating) ||
          Boolean(trackedMovies[key]?.isWatched) ||
          trackedShows[key]?.status === "completed";
        return !isWatched;
      });
    }

    return [...filtered].sort((a, b) => {
      if (sortBy === "chronological") {
        return (a.releaseYear || 9999) - (b.releaseYear || 9999) || b.popularity - a.popularity;
      }
      if (sortBy === "year") return b.releaseYear - a.releaseYear || b.popularity - a.popularity;
      if (sortBy === "rating") return b.voteAverage - a.voteAverage || b.popularity - a.popularity;
      return b.popularity - a.popularity;
    });
  }, [person, activeDept, formatFilter, sortBy, unwatchedOnly, userRatings, trackedMovies, trackedShows]);

  const deptTabs = [
    { id: "directing", label: `Directing (${person.directingCredits.length})`, icon: Clapperboard, count: person.directingCredits.length },
    { id: "acting", label: `Acting (${person.actingCredits.length})`, icon: User, count: person.actingCredits.length },
    { id: "writing", label: `Writing (${person.writingCredits.length})`, icon: PenTool, count: person.writingCredits.length },
    { id: "production", label: `Production (${person.productionCredits.length})`, icon: Award, count: person.productionCredits.length },
    { id: "all", label: "All Credits", icon: Film, count: 1 },
  ].filter((t) => t.count > 0 || t.id === "all");

  return (
    <div className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-14 space-y-10">
      {/* Person Hero Profile */}
      <div className="flex flex-col md:flex-row gap-8 items-start pb-10 border-b border-white/8">
        <div className="relative w-44 sm:w-56 aspect-[2/3] rounded-2xl overflow-hidden bg-[#17171B] border border-white/10 shadow-2xl shrink-0 mx-auto md:mx-0">
          {person.profileUrl ? (
            <Image src={person.profileUrl} alt={person.name} fill className="object-cover" priority />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <User className="w-12 h-12 text-[#77777F]" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-mono uppercase tracking-widest">
                {person.knownForDepartment}
              </span>
              {person.imdbId && (
                <a
                  href={`https://www.imdb.com/name/${person.imdbId}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-[#F5C518]/15 border border-[#F5C518]/30 text-[#F5C518] text-[11px] font-mono font-bold hover:bg-[#F5C518]/25"
                >
                  <span>IMDb</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <h1 className="font-cinzel text-3xl sm:text-5xl font-bold text-[#EDEAE3] leading-tight">
              {person.name}
            </h1>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#77777F] pt-1">
              {person.birthday && (
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#C5A46D]" />
                  <span>
                    Born {person.birthday}
                    {person.deathday ? ` — Died ${person.deathday}` : ""}
                  </span>
                </span>
              )}
              {person.placeOfBirth && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#C5A46D]" />
                  <span>{person.placeOfBirth}</span>
                </span>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-xs font-mono uppercase tracking-wider text-[#C5A46D]">Biography</h2>
            <p
              className={`text-xs sm:text-sm text-[#EDEAE3]/85 leading-relaxed whitespace-pre-line ${
                expandBio ? "" : "line-clamp-5"
              }`}
            >
              {person.biography || "No verified biography available in TMDB."}
            </p>
            {person.biography && person.biography.length > 350 && (
              <button
                type="button"
                onClick={() => setExpandBio((prev) => !prev)}
                className="text-xs text-[#C5A46D] hover:underline cursor-pointer"
              >
                {expandBio ? "Show less" : "Read full biography"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filmography Controls */}
      <section className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Department Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {deptTabs.map((t) => {
              const Icon = t.icon;
              const isActive = activeDept === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveDept(t.id as typeof activeDept)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-all ${
                    isActive
                      ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                      : "bg-[#17171B] border border-white/10 text-[#77777F] hover:text-[#EDEAE3]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Format + Sort */}
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value as "all" | "movie" | "tv")}
              className="px-3 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
            >
              <option value="all">Movies & TV</option>
              <option value="movie">Movies Only</option>
              <option value="tv">TV Shows Only</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "popularity" | "year" | "chronological" | "rating")
              }
              className="px-3 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
            >
              <option value="year">Sort: Newest First</option>
              <option value="chronological">Sort: Chronological (Oldest → Newest)</option>
              <option value="popularity">Sort: Popularity</option>
              <option value="rating">Sort: TMDB Rating</option>
            </select>

            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#17171B] border border-white/10 text-xs text-[#EDEAE3] cursor-pointer">
              <input
                type="checkbox"
                checked={unwatchedOnly}
                onChange={(e) => setUnwatchedOnly(e.target.checked)}
                className="accent-[#C5A46D]"
              />
              <span>Unwatched Only</span>
            </label>
          </div>
        </div>

        {/* Notable Recurring Collaborations */}
        {collaborators.length > 0 && (
          <div className="p-4 rounded-2xl bg-[#17171B]/70 border border-white/8 flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-[#C5A46D] mr-1">
              <Users className="w-3.5 h-3.5" />
              <span>Recurring Collaborators:</span>
            </span>
            {collaborators.map((col) => (
              <Link
                key={col.name}
                href={col.id ? `/person/${col.id}` : `/discover?q=${encodeURIComponent(col.name)}`}
                className="px-2.5 py-1 rounded-lg bg-[#09090B] border border-white/10 hover:border-[#C5A46D]/40 text-[#EDEAE3] transition-colors"
              >
                {col.name} ({col.count})
              </Link>
            ))}
          </div>
        )}

        {/* Filmography Grid */}
        {activeCredits.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#17171B] border border-white/8 text-center text-xs text-[#77777F]">
            No credits found for this filter.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {activeCredits.slice(0, 60).map((credit, idx) => (
              <Link
                key={`${credit.id}-${credit.department}-${idx}`}
                href={`/${credit.mediaType}/${credit.slug}`}
                className="group rounded-2xl bg-[#17171B] border border-white/8 hover:border-[#C5A46D]/40 overflow-hidden transition-all flex flex-col"
              >
                <div className="relative aspect-[2/3] bg-[#09090B] overflow-hidden">
                  {credit.posterUrl ? (
                    <Image
                      src={credit.posterUrl}
                      alt={credit.title}
                      fill
                      sizes="(max-width: 640px) 45vw, 200px"
                      className="object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      {credit.mediaType === "tv" ? (
                        <Tv className="w-6 h-6 text-[#77777F]" />
                      ) : (
                        <Film className="w-6 h-6 text-[#77777F]" />
                      )}
                    </div>
                  )}
                  <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-mono uppercase text-[#EDEAE3]">
                    {credit.mediaType}
                  </div>
                  {credit.voteAverage > 0 && (
                    <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono text-[#C5A46D] flex items-center gap-0.5">
                      <Star className="w-2.5 h-2.5 fill-[#C5A46D]" />
                      <span>{credit.voteAverage.toFixed(1)}</span>
                    </div>
                  )}
                </div>

                <div className="p-3 space-y-1 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-xs font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] line-clamp-2 transition-colors">
                      {credit.title}
                    </h3>
                    <p className="text-[10px] text-[#77777F] truncate mt-0.5">{credit.role}</p>
                  </div>
                  <span className="text-[10px] font-mono text-[#77777F] block pt-1">
                    {credit.releaseYear > 0 ? credit.releaseYear : "TBA"}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <AwardsSection entityType="person" tmdbId={person.id} />
    </div>
  );
}
