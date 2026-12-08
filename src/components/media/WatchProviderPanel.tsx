"use client";

import { useEffect, useState } from "react";
import { fetchPublicWithCache } from "@/lib/publicCatalogCache";
import Image from "next/image";
import { Loader2, Tv, ExternalLink, Globe } from "lucide-react";
import { StreamingAvailability, WatchmodeSourceItem } from "@/types";

interface WatchProviderPanelProps {
  mediaId: number;
  type: "movie" | "tv";
  imdbId?: string;
  title?: string;
}

const REGION_OPTIONS = [
  { code: "IN", label: "India (Default)" },
  { code: "US", label: "United States" },
  { code: "GB", label: "United Kingdom" },
  { code: "CA", label: "Canada" },
  { code: "AU", label: "Australia" },
  { code: "KR", label: "South Korea" },
  { code: "JP", label: "Japan" },
  { code: "FR", label: "France" },
  { code: "DE", label: "Germany" },
];

// Client-side cache to eliminate duplicate network requests for the same media & country
const clientWatchmodeCache = new Map<string, StreamingAvailability>();

function ProviderLogo({ logoUrl, name }: { logoUrl?: string; name: string }) {
  const [hasError, setHasError] = useState(false);

  if (!logoUrl || hasError) {
    return (
      <div className="w-7 h-7 rounded-lg bg-[#222228] text-[#EDEAE3] flex items-center justify-center text-[10px] font-bold shrink-0">
        {name.charAt(0)}
      </div>
    );
  }

  return (
    <div className="relative w-7 h-7 rounded-lg overflow-hidden shrink-0 bg-[#17171B] border border-white/5">
      <img
        src={logoUrl}
        alt={name}
        width={28}
        height={28}
        loading="lazy"
        className="w-full h-full object-cover"
        onError={() => setHasError(true)}
      />
    </div>
  );
}

export default function WatchProviderPanel({ mediaId, type, imdbId, title }: WatchProviderPanelProps) {
  const [country, setCountry] = useState("IN");
  const [availability, setAvailability] = useState<StreamingAvailability | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const cacheKey = `${mediaId}-${type}-${country}`;
    const cached = clientWatchmodeCache.get(cacheKey);
    if (cached) {
      setAvailability(cached);
      setIsLoading(false);
      setError("");
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError("");

    async function fetchProviders() {
      try {
        const queryParams = new URLSearchParams({
          type,
          region: country,
        });
        if (imdbId) queryParams.set("imdbId", imdbId);

        const url = `/api/media/watch-providers/${mediaId}?${queryParams.toString()}`;
        const { data } = await fetchPublicWithCache<StreamingAvailability>(
          `providers:${type}:${mediaId}:${country}`,
          url,
          "calendar",
          controller.signal
        );
        clientWatchmodeCache.set(cacheKey, data);
        if (!controller.signal.aborted) {
          setAvailability(data);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Provider data unavailable");
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    if (mediaId) {
      fetchProviders();
    }

    return () => {
      controller.abort();
    };
  }, [country, mediaId, type, imdbId]);

  const streamList = availability?.stream || [];
  const rentList = availability?.rent || [];
  const buyList = availability?.buy || [];
  const freeList = availability?.free || [];

  const groups = [
    { title: "Subscription Stream", items: streamList, badgeColor: "bg-[#C5A46D]/20 text-[#C5A46D] border-[#C5A46D]/40" },
    { title: "Rent Online", items: rentList, badgeColor: "bg-blue-500/15 text-blue-400 border-blue-500/30" },
    { title: "Buy / Own", items: buyList, badgeColor: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" },
    { title: "Free with Ads", items: freeList, badgeColor: "bg-purple-500/15 text-purple-400 border-purple-500/30" },
  ].filter((g) => g.items.length > 0);

  const currentCountryName = REGION_OPTIONS.find((r) => r.code === country)?.label || country;

  return (
    <section className="rounded-2xl border border-white/10 bg-[#17171B]/90 p-5 sm:p-6 backdrop-blur-xl shadow-[0_10px_30px_rgba(0,0,0,0.6)]">
      {/* Header and Region Selector */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/8">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#C5A46D]/15 flex items-center justify-center text-[#C5A46D]">
              <Tv className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-cinzel text-base sm:text-lg font-bold text-[#EDEAE3] flex items-center gap-2">
                <span>WHERE TO STREAM & WATCH</span>
                {availability?.attribution?.provider && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-[#77777F] uppercase tracking-wider font-normal">
                    {availability.attribution.provider}
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-[#77777F] mt-0.5">
                Official streaming platforms, regional availability, and direct deeplinks for {title || "this title"}.
              </p>
            </div>
          </div>
        </div>

        {/* Country Selector Dropdown */}
        <div className="flex items-center gap-2">
          <Globe className="w-3.5 h-3.5 text-[#77777F]" />
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="rounded-xl border border-white/10 bg-[#09090B] px-3 py-2 text-xs text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D] transition-colors cursor-pointer"
          >
            {REGION_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code} className="bg-[#17171B] text-[#EDEAE3]">
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Content State: Loading, Error, Available, or Empty */}
      {isLoading ? (
        <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#77777F]">
          <Loader2 className="h-4 w-4 animate-spin text-[#C5A46D]" />
          <span>Verifying regional streaming availability in {currentCountryName}...</span>
        </div>
      ) : error ? (
        <div className="py-6 text-center text-xs text-[#77777F]">
          <p>{error}</p>
        </div>
      ) : groups.length > 0 ? (
        <div className="space-y-6">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {groups.map((group) => (
              <div key={group.title} className="space-y-2.5">
                <div className="flex items-center justify-between pb-1.5 border-b border-white/5">
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#C5A46D] font-semibold">
                    {group.title}
                  </span>
                  <span className="text-[10px] font-mono text-[#77777F]">
                    {group.items.length} {group.items.length === 1 ? "Option" : "Options"}
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {group.items.map((provider: WatchmodeSourceItem) => {
                    const hasLink = Boolean(provider.webUrl);

                    const content = (
                      <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-white/8 bg-[#09090B]/80 hover:bg-[#09090B] hover:border-white/20 transition-all">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ProviderLogo logoUrl={provider.logoUrl} name={provider.name} />

                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-[#EDEAE3] block truncate">
                              {provider.name}
                            </span>
                            <div className="flex items-center gap-1.5 text-[10px] text-[#77777F] font-mono">
                              {provider.format && (
                                <span className="px-1 py-0.2 rounded bg-white/5 text-[9px] uppercase text-[#C5A46D]">
                                  {provider.format}
                                </span>
                              )}
                              {provider.price !== null && provider.price !== undefined && (
                                <span>• ₹{provider.price}</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {hasLink ? (
                          <span className="text-[#C5A46D] hover:text-[#DFCA9F] p-1 rounded hover:bg-white/5 transition-colors shrink-0">
                            <ExternalLink className="w-3.5 h-3.5" />
                          </span>
                        ) : null}
                      </div>
                    );

                    if (hasLink && provider.webUrl) {
                      return (
                        <a
                          key={`${group.title}-${provider.sourceId}-${provider.name}`}
                          href={provider.webUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Watch on ${provider.name} (${group.title})`}
                          className="block cursor-pointer focus:outline-none focus:ring-1 focus:ring-[#C5A46D]/50 rounded-xl"
                        >
                          {content}
                        </a>
                      );
                    }

                    return (
                      <div key={`${group.title}-${provider.sourceId}-${provider.name}`}>
                        {content}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Source Attribution Notice */}
          <div className="pt-3 border-t border-white/5 flex items-center justify-between text-[10px] text-[#77777F] font-mono">
            <span>
              {availability?.attribution?.notice || "Streaming availability powered by Watchmode"}
            </span>
            <span>Region: {availability?.countryName || currentCountryName}</span>
          </div>
        </div>
      ) : (
        <div className="py-8 text-center space-y-2">
          <p className="text-xs text-[#EDEAE3] font-medium">
            Streaming availability not available.
          </p>
          <p className="text-[11px] text-[#77777F] max-w-md mx-auto">
            No confirmed streaming, rent, or buy providers were found for {currentCountryName}. Availability varies by region — try switching countries above.
          </p>
        </div>
      )}
    </section>
  );
}
