import { notFound } from "next/navigation";
import { MediaDataService } from "@/services/tmdb";
import MovieDetailClient from "./MovieDetailClient";

export const dynamic = "force-dynamic";

export default async function MovieDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const details = await MediaDataService.getMovieDetails(slug);

  if (!details?.movie) {
    notFound();
  }

  return <MovieDetailClient movie={details.movie} relatedMovies={details.related} />;
}
