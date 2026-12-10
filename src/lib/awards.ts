export type AwardGroup =
  | "International & Global"
  | "Film Festivals"
  | "Indian Awards"
  | "Television Awards"
  | "Other Recognised Awards";

export interface AwardRecordItem {
  id: string;
  awardName: string;
  year: number | null;
  status: "Won" | "Nominated";
  group: AwardGroup;
  forWork?: string | null;
}

export interface AwardsSummaryResponse {
  entityType: "movie" | "tv" | "person";
  tmdbId: string;
  source: "Wikidata";
  available: boolean;
  totalWins: number;
  totalNominations: number;
  items: AwardRecordItem[];
}

const AWARDS_CACHE = new Map<string, { data: AwardsSummaryResponse; fetchedAt: number; ttl: number }>();
const IN_FLIGHT_AWARDS = new Map<string, Promise<AwardsSummaryResponse>>();
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours for confirmed results (including empty)
const ERROR_CACHE_TTL = 15 * 60 * 1000; // 15 minutes cooldown after transient timeout/error

function classifyAwardGroup(name: string, entityType: "movie" | "tv" | "person"): AwardGroup {
  const lower = name.toLowerCase();

  if (
    /\b(cannes|palme d'or|venice|golden lion|berlin|golden bear|tiff|toronto|sundance|iffi|golden peacock|locarno|karlovy|san sebasti|rotterdam|festival)\b/i.test(
      lower
    )
  ) {
    return "Film Festivals";
  }

  if (
    /\b(national film|dadasaheb|filmfare|iifa|zee cine|screen award|stardust|siima|asianet|kerala state|tamil nadu state|karnataka state|nandi award|indian)\b/i.test(
      lower
    )
  ) {
    return "Indian Awards";
  }

  if (
    /\b(emmy|television|tv award|bafta tv|golden globe.+series|golden globe.+television|peabody)\b/i.test(
      lower
    ) ||
    (entityType === "tv" && /\b(sag|critics'? choice|writers guild|directors guild)\b/i.test(lower))
  ) {
    return "Television Awards";
  }

  if (
    /\b(academy award|oscar|golden globe|bafta|critics'? choice|independent spirit|screen actors guild|sag|directors guild|dga|writers guild|wga|césar|cesar|goya|david di donatello|german film|lola|european film|saturn|hugo|nebula)\b/i.test(
      lower
    )
  ) {
    return "International & Global";
  }

  return "Other Recognised Awards";
}

export async function getVerifiedAwards(
  entityType: "movie" | "tv" | "person",
  tmdbId: string
): Promise<AwardsSummaryResponse> {
  const cleanId = String(tmdbId).replace(/\D+/g, "");
  if (!cleanId) {
    return {
      entityType,
      tmdbId,
      source: "Wikidata",
      available: false,
      totalWins: 0,
      totalNominations: 0,
      items: [],
    };
  }

  const cacheKey = `${entityType}-${cleanId}`;
  const cached = AWARDS_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < cached.ttl) {
    return cached.data;
  }

  const existingFlight = IN_FLIGHT_AWARDS.get(cacheKey);
  if (existingFlight) {
    return existingFlight;
  }

  // Wikidata properties: P4947 = TMDB movie ID, P4983 = TMDB TV ID, P4985 = TMDB person ID
  const prop = entityType === "tv" ? "P4983" : entityType === "person" ? "P4985" : "P4947";

  const sparql = `
SELECT ?awardLabel ?year ?status ?workLabel WHERE {
  ?item wdt:${prop} "${cleanId}" .
  {
    ?item p:P166 ?stmt .
    ?stmt ps:P166 ?award .
    BIND("Won" AS ?status)
    OPTIONAL { ?stmt pq:P585 ?date . BIND(YEAR(?date) AS ?year) }
    OPTIONAL { ?stmt pq:P1686 ?work . }
  } UNION {
    ?item p:P1411 ?stmt .
    ?stmt ps:P1411 ?award .
    BIND("Nominated" AS ?status)
    OPTIONAL { ?stmt pq:P585 ?date . BIND(YEAR(?date) AS ?year) }
    OPTIONAL { ?stmt pq:P1686 ?work . }
  }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
}
LIMIT 100
`;

  const runLookup = (async (): Promise<AwardsSummaryResponse> => {
    try {
      const res = await fetch(
        `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`,
        {
          headers: {
            "User-Agent": "CINNOIR/1.0 (https://cinnoir.vercel.app)",
            Accept: "application/sparql-results+json",
          },
          signal: AbortSignal.timeout(7000),
        }
      );

      if (!res.ok) {
        throw new Error(`Wikidata HTTP ${res.status}`);
      }

      const json = await res.json();
      const bindings: Array<Record<string, { value?: string }>> = json?.results?.bindings || [];

      const dedup = new Map<string, AwardRecordItem>();
      for (const b of bindings) {
        const awardName = b.awardLabel?.value;
        if (!awardName || /^Q\d+$/.test(awardName)) continue;

        const year = b.year?.value ? Number(b.year.value) : null;
        const status: "Won" | "Nominated" = b.status?.value === "Won" ? "Won" : "Nominated";
        const forWork = b.workLabel?.value && !/^Q\d+$/.test(b.workLabel.value) ? b.workLabel.value : null;

        const key = `${awardName.toLowerCase()}-${year || "na"}-${status}-${forWork || ""}`;
        if (dedup.has(key)) continue;

        dedup.set(key, {
          id: key,
          awardName,
          year: Number.isFinite(year) ? year : null,
          status,
          group: classifyAwardGroup(awardName, entityType),
          forWork,
        });
      }

      const items = Array.from(dedup.values()).sort((a, b) => {
        if (a.status !== b.status) return a.status === "Won" ? -1 : 1;
        return (b.year || 0) - (a.year || 0);
      });

      const totalWins = items.filter((i) => i.status === "Won").length;
      const totalNominations = items.filter((i) => i.status === "Nominated").length;

      const result: AwardsSummaryResponse = {
        entityType,
        tmdbId: cleanId,
        source: "Wikidata",
        available: true,
        totalWins,
        totalNominations,
        items,
      };

      AWARDS_CACHE.set(cacheKey, { data: result, fetchedAt: Date.now(), ttl: CACHE_TTL });
      return result;
    } catch (err) {
      console.warn(`[Awards] Wikidata lookup skipped for ${cacheKey}:`, err instanceof Error ? err.message : "err");
      const fallback: AwardsSummaryResponse = {
        entityType,
        tmdbId: cleanId,
        source: "Wikidata",
        available: false,
        totalWins: 0,
        totalNominations: 0,
        items: [],
      };
      AWARDS_CACHE.set(cacheKey, { data: fallback, fetchedAt: Date.now(), ttl: ERROR_CACHE_TTL });
      return fallback;
    } finally {
      IN_FLIGHT_AWARDS.delete(cacheKey);
    }
  })();

  IN_FLIGHT_AWARDS.set(cacheKey, runLookup);
  return runLookup;
}
