"use client";

import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { fetchPublicWithCache } from "@/lib/publicCatalogCache";

interface ExternalRatingsData {
  available: boolean;
  source: "OMDb";
  imdbId: string | null;
  imdbRating: number | null;
  imdbVotes: string | null;
  rottenTomatoes: string | null;
  metacritic: number | null;
  rated: string | null;
  awardsSummary: string | null;
  boxOffice: string | null;
}

interface ExternalRatingsProps {
  type: "movie" | "tv";
  tmdbId?: number;
  imdbId?: string | null;
  tmdbScore?: number;
  title: string;
  year?: number;
}

export default function ExternalRatingsPanel(props: ExternalRatingsProps) {
  const { type, tmdbId, imdbId, title, year } = props;
  return <RatingsForTitle key={JSON.stringify([type, tmdbId, imdbId, title, year])} {...props} />;
}

function RatingsForTitle({ type, tmdbId, imdbId, tmdbScore, title, year }: ExternalRatingsProps) {
  const [data, setData] = useState<ExternalRatingsData | null | undefined>(undefined);
  const loading = data === undefined;

  useEffect(() => {
    const controller = new AbortController();
    const qs = new URLSearchParams({ type, title });
    if (tmdbId) qs.set("tmdbId", String(tmdbId));
    if (imdbId) qs.set("imdbId", imdbId);
    if (year) qs.set("year", String(year));

    const url = `/api/media/external-ratings?${qs.toString()}`;
    const cacheKey = `ext-ratings:${type}:${tmdbId || imdbId || title}:${year || ""}`;

    fetchPublicWithCache<ExternalRatingsData>(cacheKey, url, "details", controller.signal)
      .then(({ data: json }) => {
        if (!controller.signal.aborted) setData(json ?? null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setData(null);
      });

    return () => {
      controller.abort();
    };
  }, [type, tmdbId, imdbId, title, year]);

  const resolvedImdbId = data?.imdbId || imdbId;
  const tmdbFormatted =
    tmdbScore && tmdbScore > 0
      ? `${Number(tmdbScore <= 5 ? tmdbScore * 2 : tmdbScore).toFixed(1)} / 10`
      : "Unavailable";

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* 1. TMDB Rating */}
        <div className="px-3 py-1.5 rounded-lg bg-[#0B0B0E] border border-white/10 text-xs">
          <span className="text-[10px] text-[#8E8E98] block">TMDB</span>
          <span className="font-semibold text-[#EDEAE3] tabular-nums">{tmdbFormatted}</span>
        </div>

        {/* 2. IMDb Rating (OMDb) */}
        <div className="px-3 py-1.5 rounded-lg bg-[#0B0B0E] border border-white/10 text-xs">
          <span className="text-[10px] text-[#8E8E98] block">IMDb</span>
          {loading ? (
            <span className="text-[#8E8E98]">…</span>
          ) : data?.imdbRating !== null && data?.imdbRating !== undefined ? (
            resolvedImdbId ? (
              <a
                href={`https://www.imdb.com/title/${resolvedImdbId}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#F5C518] hover:underline inline-flex items-center gap-1 tabular-nums"
              >
                <span>{data.imdbRating.toFixed(1)} / 10</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span className="font-semibold text-[#F5C518] tabular-nums">
                {data.imdbRating.toFixed(1)} / 10
              </span>
            )
          ) : resolvedImdbId ? (
            <a
              href={`https://www.imdb.com/title/${resolvedImdbId}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#A1A1AA] hover:text-[#EDEAE3] inline-flex items-center gap-1"
            >
              <span>View on IMDb</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          ) : (
            <span className="text-[#8E8E98]">Unavailable</span>
          )}
        </div>

        {/* 3. Rotten Tomatoes Critics Score (OMDb) */}
        <div className="px-3 py-1.5 rounded-lg bg-[#0B0B0E] border border-white/10 text-xs">
          <span className="text-[10px] text-[#8E8E98] block">Rotten Tomatoes</span>
          {loading ? (
            <span className="text-[#8E8E98]">…</span>
          ) : data?.rottenTomatoes ? (
            <span className="font-semibold text-[#EDEAE3] tabular-nums">{data.rottenTomatoes}</span>
          ) : (
            <span className="text-[#8E8E98]">Unavailable</span>
          )}
        </div>

        {/* 4. Metacritic Score (OMDb) */}
        {!loading && data?.metacritic !== null && data?.metacritic !== undefined && (
          <div className="px-3 py-1.5 rounded-lg bg-[#0B0B0E] border border-white/10 text-xs">
            <span className="text-[10px] text-[#8E8E98] block">Metacritic</span>
            <span className="font-semibold text-[#EDEAE3] tabular-nums">{data.metacritic} / 100</span>
          </div>
        )}

        {!loading && data?.rated && (
          <span className="px-2 py-1 rounded bg-[#0B0B0E] border border-white/10 text-[11px] text-[#A1A1AA]">
            {data.rated}
          </span>
        )}
      </div>

      <p className="text-[10px] text-[#77777F]">
        Sources: TMDB &amp; OMDb{!loading && !data?.rottenTomatoes ? " (Rotten Tomatoes not provided by OMDb for this title)" : ""}
      </p>
    </div>
  );
}
