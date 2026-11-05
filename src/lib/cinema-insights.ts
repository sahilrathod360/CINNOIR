import { MediaItem, TasteProfile } from "@/types";

export type CinemaMood =
  | "Dark"
  | "Hopeful"
  | "Cerebral"
  | "Tense"
  | "Nostalgic"
  | "Emotional"
  | "Mysterious"
  | "Mind-bending"
  | "Atmospheric"
  | "Feel-good";

const MOOD_RULES: Record<CinemaMood, string[]> = {
  Dark: ["Crime", "Horror", "Thriller", "Betrayal", "Revenge", "Morality"],
  Hopeful: ["Drama", "Family", "Friendship", "Redemption", "Hope"],
  Cerebral: ["Science Fiction", "Mystery", "Philosophy", "Identity", "Morality"],
  Tense: ["Thriller", "Crime", "Survival", "Obsession", "Revenge"],
  Nostalgic: ["Romance", "Drama", "History", "Family", "Coming of Age"],
  Emotional: ["Drama", "Romance", "Identity", "Grief", "Love"],
  Mysterious: ["Mystery", "Crime", "Thriller", "Unreliable narrators", "Secrets"],
  "Mind-bending": ["Science Fiction", "Mystery", "Plot twists", "Nonlinear storytelling", "Identity"],
  Atmospheric: ["Mystery", "Horror", "Slow burn", "Obsession", "Isolation"],
  "Feel-good": ["Comedy", "Family", "Friendship", "Romance", "Adventure"],
};

const normalize = (value: string) => value.toLowerCase();

export function scoreMood(media: MediaItem, mood: CinemaMood): number {
  const signals = [...media.genres, ...media.themes, ...media.storytellingPreferences].map(normalize);
  return MOOD_RULES[mood].reduce(
    (score, rule) => score + (signals.some((signal) => signal.includes(normalize(rule))) ? 1 : 0),
    0
  );
}

export function getMoodRecommendations(
  catalog: MediaItem[],
  mood: CinemaMood,
  excludedIds: Set<string> = new Set()
) {
  return catalog
    .filter((media) => !excludedIds.has(media.id))
    .map((media) => ({ media, score: scoreMood(media, mood) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || b.media.communityRating - a.media.communityRating);
}

export function explainRecommendation(media: MediaItem, profile: TasteProfile | null): string {
  if (!profile || profile.totalRated < 3) {
    return "Rate at least three titles to unlock a more personal explanation.";
  }
  const genre = profile.topGenres.find((candidate) => media.genres.includes(candidate.name));
  if (genre) {
    return `Matches your highly rated ${genre.name} preference (${genre.averageRating.toFixed(1)}★ average).`;
  }
  const theme = profile.preferredThemes.find((candidate) => media.themes.includes(candidate.name));
  if (theme) return `Connects with your recurring interest in ${theme.name}.`;
  return `A strong ${media.communityRating.toFixed(1)}★ catalogue match outside your current top genres.`;
}

export const CINEMA_MOODS = Object.keys(MOOD_RULES) as CinemaMood[];
