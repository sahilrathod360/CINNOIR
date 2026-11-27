import type { Metadata } from "next";
import { getCinemaNews } from "@/lib/news";
import NewsFeedClient from "@/components/news/NewsFeedClient";

export const metadata: Metadata = {
  title: "CINNOIR News | Cinema, TV, Casting & Box Office Dispatches",
  description:
    "Live film and television industry news, trailers, casting announcements, streaming, awards, and box office updates curated from official entertainment trade feeds.",
};

export const revalidate = 600;

export default async function NewsPage() {
  const data = await getCinemaNews({ category: "All News", limit: 24, offset: 0 });

  return (
    <NewsFeedClient
      initialItems={data.items}
      initialSources={data.sourcesActive}
      initialUpdatedAt={data.updatedAt}
      initialHasMore={data.hasMore}
      initialTotal={data.total}
    />
  );
}
