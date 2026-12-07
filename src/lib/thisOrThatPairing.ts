import { ThisOrThatItem, ThisOrThatMatchup } from "@/types";

export const THIS_OR_THAT_CATEGORIES = [
  "All",
  "Action",
  "Comedy",
  "Romance",
  "Horror",
  "Thriller",
  "Mystery",
  "Crime",
  "Science Fiction",
  "Drama",
  "Psychological",
  "Revenge",
  "Survival",
] as const;

export type ThisOrThatCategory = (typeof THIS_OR_THAT_CATEGORIES)[number];

export interface CategoryConfig {
  movieGenreIds: number[];
  tvGenreIds: number[];
  keywordIds?: number[];
  textKeywords?: string[];
  requiredAnyGenres?: string[];
}

export const CATEGORY_MAP: Record<Exclude<ThisOrThatCategory, "All">, CategoryConfig> = {
  Action: {
    movieGenreIds: [28],
    tvGenreIds: [10759],
    requiredAnyGenres: ["Action", "Action & Adventure"],
  },
  Comedy: {
    movieGenreIds: [35],
    tvGenreIds: [35],
    requiredAnyGenres: ["Comedy"],
  },
  Romance: {
    movieGenreIds: [10749],
    tvGenreIds: [10749, 18],
    requiredAnyGenres: ["Romance"],
  },
  Horror: {
    movieGenreIds: [27],
    tvGenreIds: [9648, 10765],
    requiredAnyGenres: ["Horror"],
  },
  Thriller: {
    movieGenreIds: [53],
    tvGenreIds: [80, 9648],
    requiredAnyGenres: ["Thriller", "Mystery", "Crime"],
  },
  Mystery: {
    movieGenreIds: [9648],
    tvGenreIds: [9648],
    requiredAnyGenres: ["Mystery"],
  },
  Crime: {
    movieGenreIds: [80],
    tvGenreIds: [80],
    requiredAnyGenres: ["Crime"],
  },
  "Science Fiction": {
    movieGenreIds: [878],
    tvGenreIds: [10765],
    requiredAnyGenres: ["Science Fiction", "Sci-Fi & Fantasy"],
  },
  Drama: {
    movieGenreIds: [18],
    tvGenreIds: [18],
    requiredAnyGenres: ["Drama"],
  },
  Psychological: {
    movieGenreIds: [53, 9648],
    tvGenreIds: [9648, 18],
    keywordIds: [12565, 207317],
    textKeywords: ["psychological", "mind", "obsession", "paranoia", "identity", "memory", "delusion", "trauma"],
    requiredAnyGenres: ["Thriller", "Mystery", "Drama", "Horror", "Crime"],
  },
  Revenge: {
    movieGenreIds: [53, 28, 80],
    tvGenreIds: [80, 18],
    keywordIds: [9748],
    textKeywords: ["revenge", "vengeance", "retribution", "payback", "avenge"],
    requiredAnyGenres: ["Thriller", "Action", "Crime", "Drama", "Action & Adventure"],
  },
  Survival: {
    movieGenreIds: [53, 12, 27],
    tvGenreIds: [10759, 18],
    keywordIds: [10349, 10085],
    textKeywords: ["survive", "survival", "stranded", "apocalypse", "wilderness", "outbreak", "trapped", "escape"],
    requiredAnyGenres: ["Thriller", "Adventure", "Horror", "Science Fiction", "Action", "Action & Adventure", "Drama"],
  },
};

export function normalizeCategory(raw?: string | null): ThisOrThatCategory {
  if (!raw) return "All";
  const found = THIS_OR_THAT_CATEGORIES.find(
    (c) => c.toLowerCase() === raw.trim().toLowerCase()
  );
  return found || "All";
}

export function itemMatchesCategory(
  item: Pick<ThisOrThatItem, "genres" | "synopsis" | "type">,
  category: ThisOrThatCategory
): boolean {
  if (category === "All") return true;
  const cfg = CATEGORY_MAP[category];
  if (!cfg) return true;

  const genresLower = (item.genres || []).map((g) => g.toLowerCase().trim());

  // For TV Romance/Horror, TMDB uses Drama/Mystery/Sci-Fi & Fantasy alongside Romance/Horror
  if (category === "Romance" && item.type === "tv") {
    const hasRomance = genresLower.includes("romance");
    const hasRomanticSynopsis = /\b(love|romance|romantic|relationship|heartbreak|affair)\b/i.test(
      item.synopsis || ""
    );
    return hasRomance || (genresLower.includes("drama") && hasRomanticSynopsis);
  }

  if (category === "Horror" && item.type === "tv") {
    const hasHorror = genresLower.includes("horror");
    const hasHorrorCues = /\b(horror|haunt|supernatural|monster|zombie|demon|curse|vampire|terror)\b/i.test(
      item.synopsis || ""
    );
    return hasHorror || ((genresLower.includes("mystery") || genresLower.includes("sci-fi & fantasy")) && hasHorrorCues);
  }

  if (category === "Thriller" && item.type === "tv") {
    return (
      genresLower.includes("thriller") ||
      genresLower.includes("mystery") ||
      genresLower.includes("crime")
    );
  }

  const hasRequiredGenre = cfg.requiredAnyGenres
    ? cfg.requiredAnyGenres.some((req) => genresLower.includes(req.toLowerCase()))
    : true;

  if (!hasRequiredGenre) return false;

  // Thematic categories require either keyword evidence in synopsis OR multi-genre alignment
  if (cfg.textKeywords && cfg.textKeywords.length > 0) {
    const text = (item.synopsis || "").toLowerCase();
    return cfg.textKeywords.some((kw) => text.includes(kw));
  }

  return true;
}

export function buildValidatedMatchups(
  pool: ThisOrThatItem[],
  category: ThisOrThatCategory,
  excludePairKeys: Set<string> = new Set(),
  limit: number = 10
): ThisOrThatMatchup[] {
  const validItems = pool.filter(
    (item) =>
      Boolean(item.id && item.title && item.posterUrl) &&
      itemMatchesCategory(item, category)
  );

  const movies = validItems.filter((i) => i.type === "movie");
  const shows = validItems.filter((i) => i.type === "tv");

  const matchups: ThisOrThatMatchup[] = [];
  const usedIdsInBatch = new Set<string>();

  const pairBucket = (bucket: ThisOrThatItem[]) => {
    for (let i = 0; i < bucket.length; i++) {
      const a = bucket[i];
      if (usedIdsInBatch.has(a.id)) continue;

      for (let j = i + 1; j < bucket.length; j++) {
        const b = bucket[j];
        if (usedIdsInBatch.has(b.id)) continue;
        if (a.id === b.id || a.type !== b.type) continue;

        const pairKey = [a.id, b.id].sort().join("::");
        if (excludePairKeys.has(pairKey)) continue;

        // Ensure both share at least one concrete genre when category === "All"
        const sharedGenre = (a.genres || []).find((g) => (b.genres || []).includes(g));
        if (category === "All" && !sharedGenre) continue;

        const labelGenre = category === "All" ? sharedGenre || a.genres[0] || "Cinema" : category;

        excludePairKeys.add(pairKey);
        usedIdsInBatch.add(a.id);
        usedIdsInBatch.add(b.id);

        matchups.push({
          id: `matchup-${a.id}-vs-${b.id}`,
          category: `${labelGenre} · ${a.type === "tv" ? "TV Series" : "Feature Film"}`,
          itemA: a,
          itemB: b,
        });
        break;
      }
      if (matchups.length >= limit) break;
    }
  };

  pairBucket(movies);
  if (matchups.length < limit) {
    pairBucket(shows);
  }

  return matchups.slice(0, limit);
}
