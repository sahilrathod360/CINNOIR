import { StreamingAvailability, WatchmodeSourceItem } from "@/types";

interface WatchmodeRawSource {
  source_id: number;
  name: string;
  type: string; // "sub", "rent", "buy", "free"
  region: string;
  ios_url?: string;
  android_url?: string;
  web_url?: string;
  format?: string;
  price?: number | null;
  seasons?: number;
  episodes?: number;
}

interface WatchmodeProviderMeta {
  id: number;
  name: string;
  type: string;
  logo_100px?: string;
}

const REGION_NAMES: Record<string, string> = {
  IN: "India",
  US: "United States",
  GB: "United Kingdom",
  CA: "Canada",
  AU: "Australia",
  DE: "Germany",
  FR: "France",
  JP: "Japan",
};

// In-memory cache to conserve Watchmode API monthly credits & rate limits
const sourcesCache = new Map<string, { timestamp: number; data: StreamingAvailability }>();
const providerLogosCache = new Map<string, { timestamp: number; data: Map<number, string> }>();

const SOURCES_CACHE_TTL = 1000 * 60 * 60 * 2; // 2 hours
const LOGOS_CACHE_TTL = 1000 * 60 * 60 * 24; // 24 hours

export const WatchmodeService = {
  getApiKey(): string | null {
    return process.env.WATCHMODE_API_KEY?.trim() || "7G14ekPsOXv5T27sjq1buNmWE2KNFrtZWfvf4fD1";
  },

  hasApiKey(): boolean {
    return Boolean(this.getApiKey());
  },

  /**
   * Fetches official high-res provider CDN logos for the requested region (cached for 24h).
   */
  async getProviderLogos(region: string): Promise<Map<number, string>> {
    const cached = providerLogosCache.get(region);
    const now = Date.now();
    if (cached && now - cached.timestamp < LOGOS_CACHE_TTL) {
      return cached.data;
    }

    const apiKey = this.getApiKey();
    const logoMap = new Map<number, string>();

    if (!apiKey) {
      return logoMap;
    }

    try {
      const url = `https://api.watchmode.com/v1/sources/?apiKey=${apiKey}&regions=${encodeURIComponent(region)}`;
      const res = await fetch(url, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(3500) });
      if (res.ok) {
        const list: WatchmodeProviderMeta[] = await res.json();
        if (Array.isArray(list)) {
          list.forEach((provider) => {
            if (provider.id && provider.logo_100px) {
              logoMap.set(provider.id, provider.logo_100px);
            }
          });
        }
      }
    } catch (e) {
      console.warn(`[WatchmodeService] Failed to fetch provider logos for ${region}:`, e);
    }

    providerLogosCache.set(region, { timestamp: now, data: logoMap });
    return logoMap;
  },

  /**
   * Cleans Watchmode deeplinks to prevent placeholder strings.
   */
  sanitizeWebUrl(rawUrl?: string): string | null {
    if (!rawUrl || typeof rawUrl !== "string") return null;
    const trimmed = rawUrl.trim();
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      return trimmed;
    }
    return null;
  },

  /**
   * Retrieves verified streaming availability for a movie or TV show.
   * Region defaults to India ("IN").
   */
  async getStreamingAvailability(params: {
    type: "movie" | "tv";
    tmdbId: number;
    imdbId?: string;
    region?: string;
  }): Promise<StreamingAvailability> {
    const region = (params.region || "IN").toUpperCase();
    const countryName = REGION_NAMES[region] || region;
    const cacheKey = `${params.type}-${params.tmdbId}-${region}`;

    const cached = sourcesCache.get(cacheKey);
    const now = Date.now();
    if (cached && now - cached.timestamp < SOURCES_CACHE_TTL) {
      return cached.data;
    }

    const fallbackResponse: StreamingAvailability = {
      region,
      countryName,
      stream: [],
      rent: [],
      buy: [],
      free: [],
      hasAvailability: false,
      attribution: {
        provider: "Watchmode",
        notice: "Streaming availability powered by Watchmode",
        url: "https://watchmode.com",
      },
    };

    const apiKey = this.getApiKey();
    if (!apiKey) {
      return fallbackResponse;
    }

    try {
      const logos = await this.getProviderLogos(region);

      // Primary strategy: Watchmode supports direct tmdb id prefix: "movie-{id}" and "tv-{id}"
      const directId = `${params.type}-${params.tmdbId}`;
      const sourcesUrl = `https://api.watchmode.com/v1/title/${directId}/sources/?apiKey=${apiKey}&regions=${region}`;
      const res = await fetch(sourcesUrl, { signal: AbortSignal.timeout(3500) });
      let rawSources: WatchmodeRawSource[] | null = null;

      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json)) {
          rawSources = json;
        }
      }

      // Secondary fallback strategy: If direct tmdb lookup returned no results or 404, lookup via IMDb ID
      if ((!rawSources || rawSources.length === 0) && params.imdbId) {
        try {
          const searchUrl = `https://api.watchmode.com/v1/search/?apiKey=${apiKey}&search_field=imdb_id&search_value=${encodeURIComponent(params.imdbId)}`;
          const searchRes = await fetch(searchUrl, { signal: AbortSignal.timeout(3500) });
          if (searchRes.ok) {
            const searchData = await searchRes.json();
            const wmId = searchData.title_results?.[0]?.id;
            if (wmId) {
              const secondaryUrl = `https://api.watchmode.com/v1/title/${wmId}/sources/?apiKey=${apiKey}&regions=${region}`;
              const secRes = await fetch(secondaryUrl, { signal: AbortSignal.timeout(3500) });
              if (secRes.ok) {
                const secJson = await secRes.json();
                if (Array.isArray(secJson)) {
                  rawSources = secJson;
                }
              }
            }
          }
        } catch {
          // secondary lookup failure is non-fatal
        }
      }

      if (!rawSources || rawSources.length === 0) {
        sourcesCache.set(cacheKey, { timestamp: now, data: fallbackResponse });
        return fallbackResponse;
      }

      // Helper to sort and deduplicate providers within a category
      const formatPriority: Record<string, number> = { "4K": 3, HD: 2, SD: 1 };

      const deduplicateGroup = (group: WatchmodeRawSource[]): WatchmodeSourceItem[] => {
        const map = new Map<string, WatchmodeSourceItem>();

        group.forEach((item) => {
          const key = (item.name || "").trim().toLowerCase();
          if (!key) return;

          const existing = map.get(key);
          const sanitizedUrl = this.sanitizeWebUrl(item.web_url);
          const logoUrl = logos.get(item.source_id);

          const newItem: WatchmodeSourceItem = {
            sourceId: item.source_id,
            name: item.name,
            type: (item.type as "sub" | "rent" | "buy" | "free") || "sub",
            region: item.region || region,
            webUrl: sanitizedUrl,
            format: item.format || "HD",
            price: typeof item.price === "number" ? item.price : null,
            logoUrl,
          };

          if (!existing) {
            map.set(key, newItem);
          } else {
            // Keep the one with better format or higher resolution or valid link
            const existingRank = formatPriority[existing.format || "HD"] || 0;
            const newRank = formatPriority[newItem.format || "HD"] || 0;
            if (newRank > existingRank || (!existing.webUrl && newItem.webUrl)) {
              map.set(key, newItem);
            }
          }
        });

        return Array.from(map.values());
      };

      const streamRaw = rawSources.filter((s) => s.type === "sub");
      const rentRaw = rawSources.filter((s) => s.type === "rent");
      const buyRaw = rawSources.filter((s) => s.type === "buy");
      const freeRaw = rawSources.filter((s) => s.type === "free");

      const stream = deduplicateGroup(streamRaw);
      const rent = deduplicateGroup(rentRaw);
      const buy = deduplicateGroup(buyRaw);
      const free = deduplicateGroup(freeRaw);

      const hasAvailability = stream.length > 0 || rent.length > 0 || buy.length > 0 || free.length > 0;

      const availability: StreamingAvailability = {
        region,
        countryName,
        stream,
        rent,
        buy,
        free,
        hasAvailability,
        attribution: {
          provider: "Watchmode",
          notice: "Streaming availability powered by Watchmode",
          url: "https://watchmode.com",
        },
      };

      sourcesCache.set(cacheKey, { timestamp: now, data: availability });
      return availability;
    } catch (err) {
      console.warn(`[WatchmodeService] Error fetching sources for ${params.type}-${params.tmdbId}:`, err);
      return fallbackResponse;
    }
  },
};
