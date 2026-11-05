import { MediaItem } from "@/types";
import { StoredRating, StoredWatchlistItem } from "@/store/useCinnoirStore";

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progress: number;
  target: number;
}

export function calculateAchievements(
  ratings: Record<string, StoredRating>,
  watchlist: Record<string, StoredWatchlistItem>,
  catalog: Record<string, MediaItem>
): Achievement[] {
  const watchedMovies = Object.values(watchlist).filter(
    (item) => item.status === "watched" && catalog[item.mediaId]?.type === "movie"
  ).length;
  const completedShows = Object.values(watchlist).filter(
    (item) => item.status === "watched" && catalog[item.mediaId]?.type === "tv"
  ).length;
  const countries = new Set(
    Object.keys(ratings)
      .map((id) => catalog[id]?.country)
      .filter(Boolean)
  ).size;
  const genres = new Set(
    Object.keys(ratings).flatMap((id) => catalog[id]?.genres || [])
  ).size;

  return [
    { id: "first-rating", title: "First Take", description: "Rate your first title.", current: Object.keys(ratings).length, target: 1 },
    { id: "ten-movies", title: "Opening Night", description: "Watch 10 movies.", current: watchedMovies, target: 10 },
    { id: "fifty-movies", title: "Permanent Collection", description: "Watch 50 movies.", current: watchedMovies, target: 50 },
    { id: "completed-series", title: "Long-Form Devotee", description: "Complete your first TV series.", current: completedShows, target: 1 },
    { id: "international", title: "International Lens", description: "Rate titles from 5 countries.", current: countries, target: 5 },
    { id: "genre-explorer", title: "Genre Explorer", description: "Explore 8 genres through ratings.", current: genres, target: 8 },
  ].map(({ current, target, ...achievement }) => ({
    ...achievement,
    unlocked: current >= target,
    progress: Math.min(current, target),
    target,
  }));
}
