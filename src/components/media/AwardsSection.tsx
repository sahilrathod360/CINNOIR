"use client";

import { useEffect, useState, useMemo } from "react";
import { Award, Trophy, Loader2, Sparkles } from "lucide-react";
import type { AwardsSummaryResponse, AwardGroup, AwardRecordItem } from "@/lib/awards";
import { fetchPublicWithCache } from "@/lib/publicCatalogCache";

const GROUP_ORDER: AwardGroup[] = [
  "International & Global",
  "Film Festivals",
  "Indian Awards",
  "Television Awards",
  "Other Recognised Awards",
];

export default function AwardsSection({
  entityType,
  tmdbId,
}: {
  entityType: "movie" | "tv" | "person";
  tmdbId: string | number;
}) {
  const cleanId = String(tmdbId).trim();
  return <AwardsForTitle key={`${entityType}:${cleanId}`} entityType={entityType} id={cleanId} />;
}

function AwardsForTitle({ entityType, id }: { entityType: "movie" | "tv" | "person"; id: string }) {
  const validId = /^[1-9]\d*$/.test(id);
  const [data, setData] = useState<AwardsSummaryResponse | null | undefined>(undefined);
  const isLoading = validId && data === undefined;
  const [selectedGroup, setSelectedGroup] = useState<"All" | AwardGroup>("All");

  useEffect(() => {
    const controller = new AbortController();
    if (!validId) return;
    const url = `/api/media/awards?type=${entityType}&id=${id}`;
    fetchPublicWithCache<AwardsSummaryResponse>(
      `awards:${entityType}:${id}`,
      url,
      "details",
      controller.signal
    )
      .then(({ data: json }) => {
        if (!controller.signal.aborted) setData(json ?? null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setData(null);
      });

    return () => {
      controller.abort();
    };
  }, [entityType, id, validId]);

  const grouped = useMemo(() => {
    if (!data?.items?.length) return [];
    return GROUP_ORDER.map((group) => ({
      group,
      items: data.items.filter((i) => i.group === group),
    })).filter((g) => g.items.length > 0);
  }, [data]);

  const visibleItems: AwardRecordItem[] = useMemo(() => {
    if (!data?.items) return [];
    if (selectedGroup === "All") return data.items;
    return data.items.filter((i) => i.group === selectedGroup);
  }, [data, selectedGroup]);

  return (
    <section className="rounded-3xl bg-[#17171B] border border-white/10 p-6 sm:p-8 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/8 pb-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.2em] text-[#C5A46D]">
            <Trophy className="w-3.5 h-3.5" />
            <span>Verified Honours &amp; Recognition</span>
          </div>
          <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-[#EDEAE3]">
            Awards &amp; Nominations
          </h2>
        </div>

        {data && data.items.length > 0 && (
          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold">
              {data.totalWins} {data.totalWins === 1 ? "Win" : "Wins"}
            </span>
            <span className="px-3 py-1.5 rounded-xl bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] font-semibold">
              {data.totalNominations} {data.totalNominations === 1 ? "Nomination" : "Nominations"}
            </span>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="py-8 flex items-center gap-2 text-xs font-mono text-[#77777F]">
          <Loader2 className="w-4 h-4 animate-spin text-[#C5A46D]" />
          <span>Querying Wikidata structured awards archive...</span>
        </div>
      ) : !data || !data.available || data.items.length === 0 ? (
        <div className="py-6 px-4 rounded-2xl bg-[#09090B]/60 border border-white/5 text-xs text-[#77777F] flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-[#C5A46D] shrink-0" />
          <span>
            {validId && (!data || !data.available)
              ? "Awards archive is temporarily unavailable. Check back shortly."
              : "No verified awards or nominations are currently listed for this entry in Wikidata."}
          </span>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Group Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedGroup("All")}
              className={`px-3 py-1 rounded-full text-xs cursor-pointer ${
                selectedGroup === "All"
                  ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                  : "bg-[#09090B] text-[#A1A1AA] border border-white/10"
              }`}
            >
              All ({data.items.length})
            </button>
            {grouped.map((g) => (
              <button
                key={g.group}
                type="button"
                onClick={() => setSelectedGroup(g.group)}
                className={`px-3 py-1 rounded-full text-xs cursor-pointer ${
                  selectedGroup === g.group
                    ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                    : "bg-[#09090B] text-[#A1A1AA] border border-white/10"
                }`}
              >
                {g.group} ({g.items.length})
              </button>
            ))}
          </div>

          {/* Award Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleItems.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-[#09090B]/70 border border-white/8 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono">
                    <span
                      className={`px-2 py-0.5 rounded uppercase font-semibold ${
                        item.status === "Won"
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                          : "bg-amber-500/10 text-amber-300 border border-amber-500/25"
                      }`}
                    >
                      {item.status}
                    </span>
                    <span className="text-[#77777F]">{item.group}</span>
                    {item.year && <span className="text-[#C5A46D]">• {item.year}</span>}
                  </div>
                  <h3 className="text-xs sm:text-sm font-semibold text-[#EDEAE3] leading-snug">
                    {item.awardName}
                  </h3>
                  {item.forWork && (
                    <p className="text-[11px] text-[#A1A1AA]">For: {item.forWork}</p>
                  )}
                </div>
                <Award
                  className={`w-4 h-4 shrink-0 mt-1 ${
                    item.status === "Won" ? "text-emerald-400" : "text-[#C5A46D]"
                  }`}
                />
              </div>
            ))}
          </div>

          <p className="text-[10px] font-mono text-[#77777F]">
            Source: Wikidata CC0 Open Knowledge Graph • Nominations are never listed as wins.
          </p>
        </div>
      )}
    </section>
  );
}
