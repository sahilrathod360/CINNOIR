import { notFound } from "next/navigation";
import { MediaDataService } from "@/services/tmdb";
import PersonDetailClient from "./PersonDetailClient";

export default async function PersonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = id.replace(/\D+/g, "");
  const person = await MediaDataService.getPersonDetails(numericId);

  if (!person) {
    notFound();
  }

  return <PersonDetailClient person={person} />;
}
