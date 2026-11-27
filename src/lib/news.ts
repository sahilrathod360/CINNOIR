export type NewsCategory =
  | "All"
  | "Movies"
  | "TV"
  | "Casting"
  | "Trailers"
  | "Box Office"
  | "Industry";

export type NewsStatusBadge = "Confirmed" | "Developing / Reported";

export interface NewsArticleItem {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  publishedAt: string;
  imageUrl: string | null;
  categories: Exclude<NewsCategory, "All">[];
  primaryCategory: Exclude<NewsCategory, "All">;
  statusBadge: NewsStatusBadge;
}

interface FeedSource {
  name: string;
  url: string;
  defaultMedium: "Movies" | "TV" | "Industry";
}

const RSS_FEEDS: FeedSource[] = [
  { name: "Variety", url: "https://variety.com/v/film/feed/", defaultMedium: "Movies" },
  { name: "Variety", url: "https://variety.com/v/tv/feed/", defaultMedium: "TV" },
  { name: "The Hollywood Reporter", url: "https://www.hollywoodreporter.com/c/movies/feed/", defaultMedium: "Movies" },
  { name: "The Hollywood Reporter", url: "https://www.hollywoodreporter.com/c/tv/feed/", defaultMedium: "TV" },
  { name: "Deadline", url: "https://deadline.com/v/film/feed/", defaultMedium: "Movies" },
  { name: "Deadline", url: "https://deadline.com/v/tv/feed/", defaultMedium: "TV" },
  { name: "IndieWire", url: "https://www.indiewire.com/feed/", defaultMedium: "Movies" },
  { name: "The Guardian", url: "https://www.theguardian.com/film/rss", defaultMedium: "Movies" },
  { name: "The Guardian", url: "https://www.theguardian.com/tv-and-radio/rss", defaultMedium: "TV" },
];

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
let cachedNews: { items: NewsArticleItem[]; fetchedAt: number; sourcesActive: string[] } | null = null;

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
  // Check <media:content url="..."> or <media:thumbnail url="..."> or <enclosure url="...">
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

function classifyArticle(
  title: string,
  summary: string,
  rawCategories: string[],
  defaultMedium: "Movies" | "TV" | "Industry"
): {
  categories: Exclude<NewsCategory, "All">[];
  primaryCategory: Exclude<NewsCategory, "All">;
  statusBadge: NewsStatusBadge;
} {
  const haystack = `${title} ${summary} ${rawCategories.join(" ")}`.toLowerCase();
  const categories = new Set<Exclude<NewsCategory, "All">>();

  if (/\b(tv|series|season|episode|showrunner|hbo|netflix series|disney\+|prime video|apple tv\+)\b/i.test(haystack)) {
    categories.add("TV");
  }
  if (/\b(film|movie|cinema|theatrical|feature|director|sequel|remake|biopic)\b/i.test(haystack)) {
    categories.add("Movies");
  }
  if (categories.size === 0) {
    categories.add(defaultMedium);
  }

  let primaryCategory: Exclude<NewsCategory, "All"> =
    categories.has("TV") && defaultMedium === "TV" ? "TV" : defaultMedium;

  if (/\b(trailer|teaser|first look|sneak peek|promo|clip)\b/i.test(haystack)) {
    categories.add("Trailers");
    primaryCategory = "Trailers";
  }
  if (/\b(cast|casting|joins|starring|boards|attached to star|set to star|leads)\b/i.test(haystack)) {
    categories.add("Casting");
    if (primaryCategory !== "Trailers") primaryCategory = "Casting";
  }
  if (/\b(box office|opening weekend|gross|ticket sales|million debut|billion)\b/i.test(haystack)) {
    categories.add("Box Office");
    primaryCategory = "Box Office";
  }
  if (/\b(festival|cannes|sundance|venice|oscar|academy awards|emmy|bafta|golden globe|studio|merger|acquisition|deal|renewal|renewed|canceled|cancelled|greenlit)\b/i.test(haystack)) {
    categories.add("Industry");
  }

  const isDeveloping = /\b(rumou?r|reportedly|allegedly|in talks|eyed|circling|speculat|unconfirmed|early talks|rumored)\b/i.test(
    haystack
  );

  return {
    categories: Array.from(categories),
    primaryCategory,
    statusBadge: isDeveloping ? "Developing / Reported" : "Confirmed",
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

function parseRssXml(xml: string, source: FeedSource): NewsArticleItem[] {
  const items: NewsArticleItem[] = [];
  const itemMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];

  for (const block of itemMatches.slice(0, 12)) {
    const rawTitle = extractTag(block, "title");
    const rawLink = extractTag(block, "link");
    const rawPubDate = extractTag(block, "pubDate");
    const rawDesc = extractTag(block, "description");

    const title = decodeHtmlEntities(rawTitle);
    const url = decodeHtmlEntities(rawLink);
    if (!title || !url || !url.startsWith("http")) continue;

    const categoryMatches = Array.from(block.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)).map(
      (m) => decodeHtmlEntities(m[1])
    );

    let summary = decodeHtmlEntities(rawDesc);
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
      source.defaultMedium
    );

    items.push({
      id: Buffer.from(url).toString("base64url").slice(0, 24),
      title,
      summary,
      url,
      source: source.name,
      publishedAt,
      imageUrl,
      categories,
      primaryCategory,
      statusBadge,
    });
  }

  return items;
}

export async function getCinemaNews(options?: {
  category?: NewsCategory;
  query?: string;
  limit?: number;
  forceRefresh?: boolean;
}): Promise<{
  items: NewsArticleItem[];
  total: number;
  sourcesActive: string[];
  cached: boolean;
  updatedAt: string;
}> {
  const now = Date.now();
  let allItems: NewsArticleItem[] = [];
  let sourcesActive: string[] = [];
  let cached = false;

  if (!options?.forceRefresh && cachedNews && now - cachedNews.fetchedAt < CACHE_TTL_MS) {
    allItems = cachedNews.items;
    sourcesActive = cachedNews.sourcesActive;
    cached = true;
  } else {
    const results = await Promise.allSettled(
      RSS_FEEDS.map(async (feed) => {
        const res = await fetch(feed.url, {
          headers: { "User-Agent": "CINNOIR-News/1.0 (https://cinnoir.vercel.app)" },
          signal: AbortSignal.timeout(7000),
          next: { revalidate: 900 },
        });
        if (!res.ok) throw new Error(`${feed.name} HTTP ${res.status}`);
        const xml = await res.text();
        return { source: feed.name, items: parseRssXml(xml, feed) };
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

    // Sort newest first
    rawCombined.sort(
      (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );

    // Deduplicate by URL and normalized title
    const seenUrls = new Set<string>();
    const seenTitles = new Set<string>();
    const deduped: NewsArticleItem[] = [];

    for (const item of rawCombined) {
      const cleanUrl = item.url.split("?")[0].toLowerCase();
      const normTitle = normalizeTitleForDedup(item.title);
      if (seenUrls.has(cleanUrl) || (normTitle.length > 16 && seenTitles.has(normTitle))) {
        continue;
      }
      seenUrls.add(cleanUrl);
      if (normTitle) seenTitles.add(normTitle);
      deduped.push(item);
    }

    allItems = deduped.slice(0, 80);
    sourcesActive = Array.from(activeSet);
    if (allItems.length > 0) {
      cachedNews = { items: allItems, fetchedAt: now, sourcesActive };
    } else if (cachedNews) {
      // Fallback to stale cache if all external feeds transiently fail
      allItems = cachedNews.items;
      sourcesActive = cachedNews.sourcesActive;
      cached = true;
    }
  }

  let filtered = allItems;
  if (options?.category && options.category !== "All") {
    filtered = filtered.filter((item) => item.categories.includes(options.category as Exclude<NewsCategory, "All">));
  }
  if (options?.query?.trim()) {
    const q = options.query.trim().toLowerCase();
    filtered = filtered.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q)
    );
  }

  const limit = Math.min(Math.max(options?.limit ?? 40, 1), 80);
  return {
    items: filtered.slice(0, limit),
    total: filtered.length,
    sourcesActive,
    cached,
    updatedAt: new Date(cachedNews?.fetchedAt ?? now).toISOString(),
  };
}
