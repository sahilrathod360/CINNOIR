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
  defaultMedium: "Movies" | "Television" | "Industry" | "Awards" | "Box Office";
  credibility: number;
}

const RSS_FEEDS: FeedSource[] = [
  { name: "Variety", url: "https://variety.com/v/film/feed/", defaultMedium: "Movies", credibility: 10 },
  { name: "Variety", url: "https://variety.com/v/tv/feed/", defaultMedium: "Television", credibility: 10 },
  { name: "Variety", url: "https://variety.com/v/awards/feed/", defaultMedium: "Awards", credibility: 10 },
  { name: "The Hollywood Reporter", url: "https://www.hollywoodreporter.com/c/movies/feed/", defaultMedium: "Movies", credibility: 10 },
  { name: "The Hollywood Reporter", url: "https://www.hollywoodreporter.com/c/tv/feed/", defaultMedium: "Television", credibility: 10 },
  { name: "Deadline", url: "https://deadline.com/v/film/feed/", defaultMedium: "Movies", credibility: 10 },
  { name: "Deadline", url: "https://deadline.com/v/tv/feed/", defaultMedium: "Television", credibility: 10 },
  { name: "Deadline", url: "https://deadline.com/v/box-office/feed/", defaultMedium: "Box Office", credibility: 10 },
  { name: "IndieWire", url: "https://www.indiewire.com/c/film/feed/", defaultMedium: "Movies", credibility: 9 },
  { name: "IndieWire", url: "https://www.indiewire.com/feed/", defaultMedium: "Movies", credibility: 9 },
  { name: "The Guardian", url: "https://www.theguardian.com/film/rss", defaultMedium: "Movies", credibility: 9 },
  { name: "The Guardian", url: "https://www.theguardian.com/tv-and-radio/rss", defaultMedium: "Television", credibility: 9 },
  { name: "TheWrap", url: "https://www.thewrap.com/feed/", defaultMedium: "Industry", credibility: 8 },
  { name: "Collider", url: "https://collider.com/feed/", defaultMedium: "Movies", credibility: 7 },
  { name: "/Film", url: "https://www.slashfilm.com/feed/", defaultMedium: "Movies", credibility: 7 },
];

const SOURCE_CREDIBILITY: Record<string, number> = {
  Variety: 10,
  "The Hollywood Reporter": 10,
  Deadline: 10,
  "The Guardian": 9,
  IndieWire: 9,
  TheWrap: 8,
  Collider: 7,
  "/Film": 7,
};

const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
let cachedBaseNews: { items: NewsArticleItem[]; fetchedAt: number; sourcesActive: string[] } | null = null;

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
  const quoteMatch = title.match(/[‘'“"]([^’'”"]{3,42})[’'”"]/);
  if (quoteMatch?.[1]) return quoteMatch[1].trim();

  const properMatch = title.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/);
  if (properMatch?.[1]) {
    const candidate = properMatch[1].trim();
    const skip = new Set(["Box Office", "Golden Globes", "Academy Awards", "First Look", "Prime Video", "Apple TV"]);
    if (!skip.has(candidate)) return candidate;
  }
  return null;
}

function isCinemaOrTVRelevant(title: string, summary: string, rawCategories: string[]): boolean {
  const text = `${title} ${summary} ${rawCategories.join(" ")}`.toLowerCase();
  // A game casting story can mention an actor's TV credits in its summary.
  const gamingLead = /\b(video games?|gameplay|playstation|xbox|nintendo|game (?:sets|launches|release|trailer|developer|studio)|gaming)\b/i;
  const screenLead = /\b(films?|movies?|tv|television|live.action|screen adaptation|series adaptation|box office|documentary)\b/i;
  if (gamingLead.test(title) && !screenLead.test(title)) return false;

  // Reject non-screen entertainment noise (politics, pure sports, royal gossip, music-only tours, crypto, lifestyle)
  const offTopicNoise =
    /\b(nfl|nba|mlb|nhl|premier league|world cup|election|senate|congress|white house|tariff|stock market|bitcoin|cryptocurrency|podcast tour|album release|billboard hot 100|grammy|grammys|video game|playstation|xbox|nintendo)\b/i.test(
      text
    );
  const explicitScreenAnchor =
    /\b(film|movie|movies|cinema|theatrical|box office|trailer|teaser|series|season|episode|showrunner|television|tv show|tv series|sitcom|miniseries|netflix|hbo|max|prime video|apple tv\+|disney\+|hulu|peacock|paramount\+|director|screenplay|oscar|oscars|emmy|emmys|golden globe|bafta|cannes|sundance|venice|casting|starring|sequel|biopic|docuseries|documentary)\b/i.test(
      text
    );

  if (offTopicNoise && !explicitScreenAnchor) return false;
  return explicitScreenAnchor;
}

function classifyArticle(
  title: string,
  summary: string,
  rawCategories: string[],
  defaultMedium: FeedSource["defaultMedium"]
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

  let primaryCategory = categories.has(defaultMedium)
    ? defaultMedium
    : categories.values().next().value ?? defaultMedium;

  if (/\b(trailer|teaser|first look|sneak peek|official clip|promo)\b/i.test(haystack)) {
    categories.add("Trailers");
    if (/\b(trailer|teaser|first look)\b/i.test(titleLower)) primaryCategory = "Trailers";
  }

  const castingNews = /\b(casting|casts|cast as|joins (?:the )?cast|to star|recast|tapped to play|set to play|in talks to play|cast in)\b/i;
  if (castingNews.test(`${title} ${summary}`)) {
    categories.add("Casting");
    if (castingNews.test(titleLower)) {
      primaryCategory = "Casting";
    }
  }

  if (
    defaultMedium === "Box Office" ||
    /\b(box office|opening weekend|grosses|grossed|ticket sales|presales|million debut|billion)\b/i.test(haystack)
  ) {
    categories.add("Box Office");
    if (defaultMedium === "Box Office" || /\b(box office|opening|gross|ticket sales)\b/i.test(titleLower)) {
      primaryCategory = "Box Office";
    }
  }

  if (
    /\b(netflix|hbo|max|prime video|amazon|apple tv\+|disney\+|hulu|peacock|paramount\+|streaming|streamer)\b/i.test(
      haystack
    )
  ) {
    categories.add("Streaming");
  }

  if (
    defaultMedium === "Awards" ||
    /\b(oscar|oscars|academy awards|emmy|emmys|golden globe|golden globes|bafta|sag awards|cannes|sundance|venice film|tiff|awards|nominee|nominated|winner)\b/i.test(
      haystack
    )
  ) {
    categories.add("Awards");
    if (defaultMedium === "Awards" || /\b(oscar|emmy|golden globe|bafta|cannes|sundance|awards)\b/i.test(titleLower)) {
      primaryCategory = "Awards";
    }
  }

  if (
    defaultMedium === "Industry" ||
    /\b(studio|merger|acquisition|deal|renewal|renewed|canceled|cancelled|greenlit|strike|wga|sag-aftra|distribution|rights|upfront)\b/i.test(
      haystack
    )
  ) {
    categories.add("Industry");
  }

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
    /\b(reportedly|sources say|according to|allegedly|exclusive|per variety|per deadline|per thr|selected as)\b/i.test(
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
    const confirmedBonus = item.statusBadge === "Confirmed" ? 5 : item.statusBadge === "Reported" ? 2 : 0;
    const feedRankBonus = Math.max(0, 10 - (idx % 10));

    let maxCrossOutlets = 1;
    for (const tok of computeTopicKey(item.title)) {
      const count = tokenFreq.get(tok)?.size ?? 1;
      if (count > maxCrossOutlets) maxCrossOutlets = count;
    }
    const crossCoverageBonus = Math.min(maxCrossOutlets - 1, 4) * 6;

    return {
      ...item,
      trendingScore: Number(
        (recencyScore + credibilityScore + confirmedBonus + feedRankBonus + crossCoverageBonus).toFixed(2)
      ),
    };
  });
}

function parseRssXml(xml: string, feed: FeedSource): NewsArticleItem[] {
  const items: NewsArticleItem[] = [];
  const itemMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];

  for (const block of itemMatches.slice(0, 15)) {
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
    if (summary === title || summary.startsWith(title)) {
      summary = "";
    }
    if (summary.length > 220) {
      summary = summary.slice(0, 217).replace(/\s+\S*$/, "") + "…";
    }

    if (!isCinemaOrTVRelevant(title, summary, categoryMatches)) {
      continue;
    }

    const parsedDate = rawPubDate ? new Date(rawPubDate) : new Date();
    if (!Number.isNaN(parsedDate.getTime()) && Date.now() - parsedDate.getTime() > 14 * 24 * 60 * 60 * 1000) {
      continue;
    }
    const publishedAt = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const imageUrl = extractImageUrl(block);
    const { categories, primaryCategory, statusBadge } = classifyArticle(
      title,
      summary,
      categoryMatches,
      feed.defaultMedium
    );

    items.push({
      id: createHash("sha256").update(url).digest("base64url").slice(0, 16),
      title,
      summary,
      url,
      source: feed.name,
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

async function refreshBaseNews() {
  const results = await Promise.allSettled(
    RSS_FEEDS.map(async (feed) => {
      const res = await fetch(feed.url, {
        headers: { "User-Agent": "CINNOIR-News/1.0 (https://cinnoir.vercel.app)" },
        signal: AbortSignal.timeout(6000),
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

  rawCombined.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  const items = scoreAndRankArticles(deduplicateArticles(rawCombined)).slice(0, 220);
  const sourcesActive = Array.from(activeSet);
  if (items.length === 0) return null;
  cachedBaseNews = { items, sourcesActive, fetchedAt: Date.now() };
  return cachedBaseNews;
}

let newsRefresh: ReturnType<typeof refreshBaseNews> | null = null;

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
  allSourcesFailed?: boolean;
}> {
  const now = Date.now();
  let allItems: NewsArticleItem[] = [];
  let sourcesActive: string[] = [];
  let cached = false;
  let allSourcesFailed = false;

  if (!options?.forceRefresh && cachedBaseNews && now - cachedBaseNews.fetchedAt < CACHE_TTL_MS) {
    allItems = cachedBaseNews.items;
    sourcesActive = cachedBaseNews.sourcesActive;
    cached = true;
  } else {
    const fresh = await (newsRefresh ??= refreshBaseNews().finally(() => { newsRefresh = null; }));
    if (fresh) {
      allItems = fresh.items;
      sourcesActive = fresh.sourcesActive;
    } else if (cachedBaseNews) {
      allItems = cachedBaseNews.items;
      sourcesActive = cachedBaseNews.sourcesActive;
      cached = true;
    } else {
      allSourcesFailed = true;
    }
  }

  const category = options?.category || "All News";
  const trimmedQuery = options?.query?.trim() || "";

  // Strict server-side category filter
  let filtered = allItems;
  if (category !== "All News" && category !== "Trending") {
    filtered = filtered.filter((item) => item.categories.includes(category));
  }

  // Strict server-side search across headline, summary, subjectTag, source, and categories
  if (trimmedQuery.length >= 2) {
    const qLower = trimmedQuery.toLowerCase();
    const terms = qLower.split(/\s+/).filter(Boolean);
    filtered = filtered.filter((item) => {
      const hay = `${item.title} ${item.summary} ${item.subjectTag || ""} ${item.source} ${item.categories.join(" ")}`.toLowerCase();
      return terms.every((t) => hay.includes(t)) || hay.includes(qLower);
    });
  }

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
    allSourcesFailed,
  };
}
