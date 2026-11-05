import { notFound } from "next/navigation";
import { MediaDataService } from "@/services/tmdb";
import TVDetailClient from "./TVDetailClient";

export const revalidate = 3600;

export default async function TVDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const details = await MediaDataService.getTVDetails(slug, true);

  if (!details?.show) {
    notFound();
  }

  return <TVDetailClient show={details.show} relatedShows={details.related} />;
}
