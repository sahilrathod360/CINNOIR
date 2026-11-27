import { createHash } from "crypto";

export type NewsCategory =
  | "All News"
  | "Trending"
  | "Movies"
  | "Television"
  | "Casting"
  | "Trailers"
  | "Box Office"
  | "Streaming"
  | "Industry"
  | "Awards";

export type NewsStatusBadge = "Confirmed" | "Reported" | "Rumour" | "Speculation";

export interface NewsArticleItem {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  publishedAt: string;
  imageUrl: string | null;
  categories: Exclude<NewsCategory, "All News" | "Trending">[];
  primaryCategory: Exclude<NewsCategory, "All News" | "Trending">;
  statusBadge: NewsStatusBadge;
  subjectTag: string | null;
  trendingScore: number;
}

interface FeedSource {
  name: string;
  url: string;
  defaultMedium: "Movies" | "Television" | "Industry";
  credibility: number;
}

const RSS_FEEDS: FeedSource[] = [
  { name: "Variety", url: "https://variety.com/v/film/feed/", defaultMedium: "Movies", credibility: 10 },
  { name: "Variety", url: "https://variety.com/v/tv/feed/", defaultMedium: "Television", credibility: 10 },
  { name: "The Hollywood Reporter", url: "https://www.hollywoodreporter.com/c/movies/feed/", defaultMedium: "Movies", credibility: 10 },
  { name: "The Hollywood Reporter", url: "https://www.hollywoodreporter.com/c/tv/feed/", defaultMedium: "Television", credibility: 10 },
  { name: "Deadline", url: "https://deadline.com/v/film/feed/", defaultMedium: "Movies", credibility: 10 },
  { name: "Deadline", url: "https://deadline.com/v/tv/feed/", defaultMedium: "Television", credibility: 10 },
  { name: "IndieWire", url: "https://www.indiewire.com/feed/", defaultMedium: "Movies", credibility: 9 },
  { name: "The Guardian", url: "https://www.theguardian.com/film/rss", defaultMedium: "Movies", credibility: 9 },
  { name: "The Guardian", url: "https://www.theguardian.com/tv-and-radio/rss", defaultMedium: "Television", credibility: 9 },
];

const SOURCE_CREDIBILITY: Record<string, number> = {
  Variety: 10,
  "The Hollywood Reporter": 10,
  Deadline: 10,
  "The Guardian": 9,
  IndieWire: 9,
  "Entertainment Weekly": 8,
  Collider: 7,
  ScreenRant: 6,
  IGN: 7,
  BBC: 9,
  Reuters: 10,
  "Associated Press": 10,
};

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
let cachedBaseNews: { items: NewsArticleItem[]; fetchedAt: number; sourcesActive: string[] } | null = null;
const queryCache = new Map<string, { items: NewsArticleItem[]; fetchedAt: number }>();

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#8217;|&#x2019;/g, "’")
    .replace(/&#8216;|&#x2018;/g, "‘")
    .replace(/&#8220;|&#x201C;/g, "“")
    .replace(/&#8221;|&#x201D;/g, "”")
    .replace(/&#8211;|&#x2013;/g, "–")
    .replace(/&#8212;|&#x2014;/g, "—")
    .replace(/&#8230;|&#x2026;/g, "…")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTag(block: string, tagName: string): string {
  const regex = new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, "i");
  const match = block.match(regex);
  return match ? match[1].trim() : "";
}

function extractImageUrl(block: string): string | null {
  const mediaMatch =
    block.match(/<media:content[^>]+url=["']([^"']+)["']/i) ||
    block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i) ||
    block.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image\//i) ||
    block.match(/<img[^>]+src=["']([^"']+)["']/i);

  if (!mediaMatch?.[1]) return null;
  const url = mediaMatch[1].replace(/&amp;/g, "&");
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  return null;
}

function extractSubjectTag(title: string): string | null {
  // Quoted or single-quoted movie/TV title like ‘Sinners’ or "Dune: Part Three"
  const quoteMatch = title.match(/[‘'“"]([^’'”"]{3,42})[’'”"]/);
  if (quoteMatch?.[1]) return quoteMatch[1].trim();

  // Capitalized multi-word entity (actor, director, franchise)
  const properMatch = title.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/);
  if (properMatch?.[1]) {
    const candidate = properMatch[1].trim();
    const skip = new Set(["Box Office", "Golden Globes", "Academy Awards", "First Look", "Prime Video", "Apple TV"]);
    if (!skip.has(candidate)) return candidate;
  }
  return null;
}

function classifyArticle(
  title: string,
  summary: string,
  rawCategories: string[],
  defaultMedium: "Movies" | "Television" | "Industry"
): {
  categories: Exclude<NewsCategory, "All News" | "Trending">[];
  primaryCategory: Exclude<NewsCategory, "All News" | "Trending">;
  statusBadge: NewsStatusBadge;
} {
  const titleLower = title.toLowerCase();
  const haystack = `${title} ${summary} ${rawCategories.join(" ")}`.toLowerCase();
  const categories = new Set<Exclude<NewsCategory, "All News" | "Trending">>();

  if (/\b(tv|television|series|season|episode|showrunner|sitcom|miniseries|limited series)\b/i.test(haystack)) {
    categories.add("Television");
  }
  if (/\b(film|movie|cinema|theatrical|feature|sequel|remake|biopic|blockbuster)\b/i.test(haystack)) {
    categories.add("Movies");
  }
  if (categories.size === 0) {
    categories.add(defaultMedium);
  }

  let primaryCategory: Exclude<NewsCategory, "All News" | "Trending"> =
    categories.has("Television") && defaultMedium === "Television" ? "Television" : defaultMedium;

  // Strict category classification based on genuine article metadata & headline/summary
  if (/\b(trailer|teaser|first look|sneak peek|official clip|promo)\b/i.test(haystack)) {
    categories.add("Trailers");
    if (/\b(trailer|teaser|first look)\b/i.test(titleLower)) primaryCategory = "Trailers";
  }

  if (/\b(casting|cast as|joins the cast|joins cast|to star|set to star|attached to star|starring|boards|recast|tapped to play|set to play|in talks to play|cast in)\b/i.test(haystack)) {
    categories.add("Casting");
    if (/\b(casting|cast as|joins|starring|to star|boards|recast)\b/i.test(titleLower)) primaryCategory = "Casting";
  }

  if (/\b(box office|opening weekend|grosses|grossed|ticket sales|presales|million debut|billion)\b/i.test(haystack)) {
    categories.add("Box Office");
    if (/\b(box office|opening|gross|ticket sales)\b/i.test(titleLower)) primaryCategory = "Box Office";
  }

  if (/\b(netflix|hbo|max|prime video|amazon|apple tv\+|disney\+|hulu|peacock|paramount\+|streaming|streamer)\b/i.test(haystack)) {
    categories.add("Streaming");
  }

  if (/\b(oscar|oscars|academy awards|emmy|emmys|golden globe|golden globes|bafta|sag awards|cannes|sundance|venice film|tiff|awards|nominee|nominated|winner)\b/i.test(haystack)) {
    categories.add("Awards");
    if (/\b(oscar|emmy|golden globe|bafta|cannes|sundance|awards)\b/i.test(titleLower)) {
      primaryCategory = "Awards";
    }
  }

  if (/\b(studio|merger|acquisition|deal|renewal|renewed|canceled|cancelled|greenlit|strike|wga|sag-aftra|distribution|rights|upfront)\b/i.test(haystack)) {
    categories.add("Industry");
  }

  // Status separation: Rumour vs Speculation vs Reported vs Confirmed
  let statusBadge: NewsStatusBadge = "Confirmed";
  if (/\b(rumou?r|rumored|unconfirmed|insider|whisper|scoop)\b/i.test(haystack)) {
    statusBadge = "Rumour";
  } else if (
    /\b(speculat|could|might|potential|may play|odds|fan theory|teases|hints|eyed|circling|early talks|in talks)\b/i.test(
      haystack
    )
  ) {
    statusBadge = "Speculation";
  } else if (
    /\b(reportedly|sources say|according to|allegedly|per variety|per deadline|per thr|selected as)\b/i.test(
      haystack
    ) &&
    !/\b(officially|confirmed|announces|announced)\b/i.test(haystack)
  ) {
    statusBadge = "Reported";
  }

  return {
    categories: Array.from(categories),
    primaryCategory,
    statusBadge,
  };
}

function normalizeTitleForDedup(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\b(the|a|an|in|on|at|to|for|of|with|and|or)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function computeTopicKey(title: string): string[] {
  return normalizeTitleForDedup(title)
    .split(" ")
    .filter((w) => w.length >= 4)
    .slice(0, 6);
}

function scoreAndRankArticles(items: NewsArticleItem[]): NewsArticleItem[] {
  // Count cross-outlet coverage for shared topic tokens
  const tokenFreq = new Map<string, Set<string>>();
  for (const item of items) {
    for (const tok of computeTopicKey(item.title)) {
      if (!tokenFreq.has(tok)) tokenFreq.set(tok, new Set());
      tokenFreq.get(tok)!.add(item.source);
    }
  }

  const now = Date.now();
  return items.map((item, idx) => {
    const ageHours = Math.max(0.2, (now - new Date(item.publishedAt).getTime()) / 3600000);
    const recencyScore = Math.max(0, 50 * Math.exp(-ageHours / 24));
    const credibilityScore = (SOURCE_CREDIBILITY[item.source] ?? 6) * 2.5;
    const feedRankBonus = Math.max(0, 12 - (idx % 12));

    let maxCrossOutlets = 1;
    for (const tok of computeTopicKey(item.title)) {
      const count = tokenFreq.get(tok)?.size ?? 1;
      if (count > maxCrossOutlets) maxCrossOutlets = count;
    }
    const crossCoverageBonus = Math.min(maxCrossOutlets - 1, 4) * 6;

    return {
      ...item,
      trendingScore: Number((recencyScore + credibilityScore + feedRankBonus + crossCoverageBonus).toFixed(2)),
    };
  });
}

function parseRssXml(xml: string, sourceName: string, defaultMedium: "Movies" | "Television" | "Industry"): NewsArticleItem[] {
  const items: NewsArticleItem[] = [];
  const itemMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];

  for (const block of itemMatches.slice(0, 16)) {
    let rawTitle = extractTag(block, "title");
    const rawLink = extractTag(block, "link");
    const rawPubDate = extractTag(block, "pubDate");
    const rawDesc = extractTag(block, "description");
    const rawGoogleSource = extractTag(block, "source");

    let title = decodeHtmlEntities(rawTitle);
    let resolvedSource = sourceName;
    if (rawGoogleSource) {
      resolvedSource = decodeHtmlEntities(rawGoogleSource);
      // Google News appends " - Publisher" to title; strip duplicate suffix cleanly
      const suffix = ` - ${resolvedSource}`;
      if (title.endsWith(suffix)) {
        title = title.slice(0, -suffix.length).trim();
      }
    }

    const url = decodeHtmlEntities(rawLink);
    if (!title || !url || !url.startsWith("http")) continue;

    const categoryMatches = Array.from(block.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)).map(
      (m) => decodeHtmlEntities(m[1])
    );

    let summary = decodeHtmlEntities(rawDesc);
    if (summary === title || summary.startsWith(title)) {
      summary = "";
    }
    if (summary.length > 220) {
      summary = summary.slice(0, 217).replace(/\s+\S*$/, "") + "…";
    }

    const parsedDate = rawPubDate ? new Date(rawPubDate) : new Date();
    const publishedAt = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const imageUrl = extractImageUrl(block);
    const { categories, primaryCategory, statusBadge } = classifyArticle(
      title,
      summary,
      categoryMatches,
      defaultMedium
    );

    items.push({
      id: createHash("sha256").update(url).digest("base64url").slice(0, 16),
      title,
      summary,
      url,
      source: resolvedSource,
      publishedAt,
      imageUrl,
      categories,
      primaryCategory,
      statusBadge,
      subjectTag: extractSubjectTag(title),
      trendingScore: 0,
    });
  }

  return items;
}

async function fetchGoogleNewsRss(searchQuery: string): Promise<NewsArticleItem[]> {
  const cacheKey = searchQuery.toLowerCase().trim();
  const cached = queryCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.items;
  }

  try {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(searchQuery)}&hl=en-US&gl=US&ceid=US:en`;
    const res = await fetch(url, {
      headers: { "User-Agent": "CINNOIR-News/1.0 (https://cinnoir.vercel.app)" },
      signal: AbortSignal.timeout(7000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const parsed = parseRssXml(xml, "Entertainment Wire", "Movies");
    queryCache.set(cacheKey, { items: parsed, fetchedAt: Date.now() });
    if (queryCache.size > 40) {
      const oldestKey = queryCache.keys().next().value;
      if (oldestKey) queryCache.delete(oldestKey);
    }
    return parsed;
  } catch {
    return [];
  }
}

function deduplicateArticles(items: NewsArticleItem[]): NewsArticleItem[] {
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const deduped: NewsArticleItem[] = [];

  for (const item of items) {
    const cleanUrl = item.url.split("?")[0].toLowerCase();
    const normTitle = normalizeTitleForDedup(item.title);
    if (seenUrls.has(cleanUrl) || (normTitle.length > 16 && seenTitles.has(normTitle))) {
      continue;
    }
    seenUrls.add(cleanUrl);
    if (normTitle) seenTitles.add(normTitle);
    deduped.push(item);
  }
  return deduped;
}

export async function getCinemaNews(options?: {
  category?: NewsCategory;
  query?: string;
  limit?: number;
  offset?: number;
  forceRefresh?: boolean;
}): Promise<{
  items: NewsArticleItem[];
  total: number;
  hasMore: boolean;
  sourcesActive: string[];
  cached: boolean;
  updatedAt: string;
}> {
  const now = Date.now();
  let allItems: NewsArticleItem[] = [];
  let sourcesActive: string[] = [];
  let cached = false;

  if (!options?.forceRefresh && cachedBaseNews && now - cachedBaseNews.fetchedAt < CACHE_TTL_MS) {
    allItems = cachedBaseNews.items;
    sourcesActive = cachedBaseNews.sourcesActive;
    cached = true;
  } else {
    const results = await Promise.allSettled(
      RSS_FEEDS.map(async (feed) => {
        const res = await fetch(feed.url, {
          headers: { "User-Agent": "CINNOIR-News/1.0 (https://cinnoir.vercel.app)" },
          signal: AbortSignal.timeout(7000),
        });
        if (!res.ok) throw new Error(`${feed.name} HTTP ${res.status}`);
        const xml = await res.text();
        return { source: feed.name, items: parseRssXml(xml, feed.name, feed.defaultMedium) };
      })
    );

    const activeSet = new Set<string>();
    const rawCombined: NewsArticleItem[] = [];
    for (const r of results) {
      if (r.status === "fulfilled" && r.value.items.length > 0) {
        activeSet.add(r.value.source);
        rawCombined.push(...r.value.items);
      }
    }

    rawCombined.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
    allItems = scoreAndRankArticles(deduplicateArticles(rawCombined)).slice(0, 120);
    sourcesActive = Array.from(activeSet);

    if (allItems.length > 0) {
      cachedBaseNews = { items: allItems, fetchedAt: now, sourcesActive };
    } else if (cachedBaseNews) {
      allItems = cachedBaseNews.items;
      sourcesActive = cachedBaseNews.sourcesActive;
      cached = true;
    }
  }

  const category = options?.category || "All News";
  const trimmedQuery = options?.query?.trim() || "";

  // Live search enrichment via official Google News RSS when user enters a query
  let workingPool = allItems;
  if (trimmedQuery.length >= 2) {
    const qLower = trimmedQuery.toLowerCase();
    const localMatches = allItems.filter(
      (item) =>
        item.title.toLowerCase().includes(qLower) ||
        item.summary.toLowerCase().includes(qLower) ||
        item.source.toLowerCase().includes(qLower)
    );
    const liveSearchItems = await fetchGoogleNewsRss(`${trimmedQuery} movie OR film OR tv`);
    const rankedLive = scoreAndRankArticles(liveSearchItems);
    workingPool = deduplicateArticles([...localMatches, ...rankedLive]);
  } else if (
    category === "Casting" ||
    category === "Trailers" ||
    category === "Box Office" ||
    category === "Awards" ||
    category === "Streaming"
  ) {
    // Enrich specialized categories with fresh trade RSS dispatches if base pool has < 10 items
    const baseFiltered = allItems.filter((item) => item.categories.includes(category));
    if (baseFiltered.length < 10) {
      const catQueries: Record<string, string> = {
        Casting: "movie OR tv casting Variety OR Deadline OR Hollywood Reporter",
        Trailers: "official movie OR tv trailer released Variety OR Hollywood Reporter",
        "Box Office": "weekend box office grosses Variety OR Deadline",
        Awards: "Oscars OR Emmys OR Golden Globes film awards Variety OR Hollywood Reporter",
        Streaming: "Netflix OR HBO OR Prime Video streaming release Variety OR Deadline",
      };
      const extra = await fetchGoogleNewsRss(catQueries[category]);
      workingPool = deduplicateArticles([...allItems, ...scoreAndRankArticles(extra)]);
    }
  }

  // Apply category filter
  let filtered = workingPool;
  if (category !== "All News" && category !== "Trending") {
    filtered = filtered.filter((item) => item.categories.includes(category));
  }

  // Apply search filter if query is present
  if (trimmedQuery.length >= 2) {
    const terms = trimmedQuery.toLowerCase().split(/\s+/).filter(Boolean);
    filtered = filtered.filter((item) => {
      const hay = `${item.title} ${item.summary} ${item.source}`.toLowerCase();
      return terms.every((t) => hay.includes(t)) || hay.includes(trimmedQuery.toLowerCase());
    });
  }

  // Trending sorts by trendingScore desc; other tabs sort newest first with trending tie-break
  if (category === "Trending") {
    filtered = [...filtered].sort((a, b) => b.trendingScore - a.trendingScore);
  } else {
    filtered = [...filtered].sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
  }

  const offset = Math.max(options?.offset ?? 0, 0);
  const limit = Math.min(Math.max(options?.limit ?? 24, 1), 80);
  const sliced = filtered.slice(offset, offset + limit);

  return {
    items: sliced,
    total: filtered.length,
    hasMore: offset + sliced.length < filtered.length,
    sourcesActive,
    cached,
    updatedAt: new Date(cachedBaseNews?.fetchedAt ?? now).toISOString(),
  };
}
