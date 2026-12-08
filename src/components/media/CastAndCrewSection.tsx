"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { User, ChevronDown, ChevronUp } from "lucide-react";
import { CastMember, CrewMember } from "@/types";

interface CastAndCrewSectionProps {
  cast: CastMember[];
  crew: CrewMember[];
}

export default function CastAndCrewSection({ cast, crew }: CastAndCrewSectionProps) {
  const [showAllCast, setShowAllCast] = useState(false);

  if ((!cast || cast.length === 0) && (!crew || crew.length === 0)) {
    return null;
  }

  const visibleCast = showAllCast ? cast : cast.slice(0, 8);

  return (
    <section className="space-y-8">
      {cast.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#E4E5E7]">
              Cast &amp; Crew
            </h2>
            {cast.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllCast((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#92979E] hover:text-[#E4E5E7] transition-colors cursor-pointer"
              >
                <span>{showAllCast ? "Show Less" : `View All Cast (${cast.length})`}</span>
                {showAllCast ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3.5">
            {visibleCast.map((person, idx) => {
              const cardContent = (
                <>
                  <div className="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-[#111214] border border-[#24272B] group-hover:border-[#92979E]/60 transition-colors">
                    {person.avatarUrl ? (
                      <Image
                        src={person.avatarUrl}
                        alt={person.name}
                        fill
                        unoptimized={person.avatarUrl.includes("image.tmdb.org")}
                        loading="lazy"
                        sizes="(max-width: 640px) 44vw, (max-width: 1024px) 16vw, 12vw"
                        className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#92979E]/50">
                        <User className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  <div className="mt-2 min-w-0">
                    <div className="text-xs font-semibold text-[#E4E5E7] group-hover:text-white truncate">
                      {person.name}
                    </div>
                    <div className="text-[11px] text-[#92979E] truncate">{person.character}</div>
                  </div>
                </>
              );

              return person.id ? (
                <Link key={`${person.id}-${idx}`} href={`/person/${person.id}`} className="group block">
                  {cardContent}
                </Link>
              ) : (
                <div key={`${person.name}-${idx}`} className="group">
                  {cardContent}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {crew.length > 0 && (
        <div className="space-y-3 pt-4 border-t border-[#24272B]">
          <h3 className="text-xs font-mono uppercase tracking-wider text-[#92979E]">
            Key Creative Crew
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {crew.map((member, idx) => {
              const inner = (
                <div className="flex items-center gap-3 p-2.5 rounded-lg bg-[#111214] border border-[#24272B] group-hover:border-[#92979E]/50 transition-colors">
                  <div className="relative w-10 h-10 rounded-full overflow-hidden bg-[#08090A] border border-[#24272B] shrink-0">
                    {member.avatarUrl ? (
                      <Image
                        src={member.avatarUrl}
                        alt={member.name}
                        fill
                        unoptimized={member.avatarUrl.includes("image.tmdb.org")}
                        loading="lazy"
                        sizes="40px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#92979E]/50">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#E4E5E7] truncate">{member.name}</div>
                    <div className="text-[10px] text-[#92979E] truncate">{member.role}</div>
                  </div>
                </div>
              );

              return member.id ? (
                <Link key={`${member.id}-${member.role}-${idx}`} href={`/person/${member.id}`} className="group block">
                  {inner}
                </Link>
              ) : (
                <div key={`${member.name}-${member.role}-${idx}`} className="group">
                  {inner}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
