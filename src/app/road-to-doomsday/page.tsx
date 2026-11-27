import type { Metadata } from "next";
import { getEnrichedDoomsdayCatalog } from "@/lib/roadToDoomsday";
import RoadToDoomsdayClient from "@/components/events/RoadToDoomsdayClient";

export const metadata: Metadata = {
  title: "Road to Doomsday | CINNOIR Marvel Preparation Tracker",
  description:
    "Track mandatory, recommended, and optional MCU & Multiverse titles ahead of Avengers: Doomsday (Indian theatrical release: 17 December 2026).",
};

export const revalidate = 900;

export default async function RoadToDoomsdayPage() {
  const { items, backdrops } = await getEnrichedDoomsdayCatalog();
  return <RoadToDoomsdayClient initialItems={items} initialBackdrops={backdrops} />;
}
