export interface ComparableMediaRecord {
  mediaId: string;
  tmdbId?: number;
  title: string;
  posterPath?: string;
  mediaType: "movie" | "tv";
  rating?: number;
  isFavorite?: boolean;
  genres: string[];
  directors?: string[];
  actors?: string[];
}

export interface FriendCompatibilityResult {
  sufficientEvidence: boolean;
  compatibilityScore: number | null;
  statusMessage: string;
  calculationBreakdown: string | null;
  sharedRatedCount: number;
  sharedFavorites: Array<{ mediaId: string; title: string; posterPath?: string }>;
  similarRatings: Array<{
    mediaId: string;
    title: string;
    myRating: number;
    friendRating: number;
  }>;
  opinionDifferences: Array<{
    mediaId: string;
    title: string;
    myRating: number;
    friendRating: number;
    gap: number;
  }>;
  sharedGenres: string[];
  differentGenres: { mineOnly: string[]; friendOnly: string[] };
  commonDirectors: string[];
  commonActors: string[];
}

/**
 * Computes taste compatibility strictly from comparable rated/watched records.
 * Never invents a percentage when fewer than 3 shared rated titles exist.
 */
export function computeFriendCompatibility(
  myRecords: ComparableMediaRecord[],
  friendRecords: ComparableMediaRecord[]
): FriendCompatibilityResult {
  const myByKey = new Map<string, ComparableMediaRecord>();
  const friendByKey = new Map<string, ComparableMediaRecord>();

  const keyOf = (r: ComparableMediaRecord) =>
    r.tmdbId ? `tmdb:${r.tmdbId}:${r.mediaType}` : r.mediaId;

  for (const r of myRecords) myByKey.set(keyOf(r), r);
  for (const r of friendRecords) friendByKey.set(keyOf(r), r);

  const sharedFavorites: FriendCompatibilityResult["sharedFavorites"] = [];
  const similarRatings: FriendCompatibilityResult["similarRatings"] = [];
  const opinionDifferences: FriendCompatibilityResult["opinionDifferences"] = [];

  let diffSum = 0;
  let sharedRatedCount = 0;

  for (const [k, mine] of myByKey.entries()) {
    const theirs = friendByKey.get(k);
    if (!theirs) continue;

    if (
      (mine.isFavorite || (mine.rating && mine.rating >= 4.5)) &&
      (theirs.isFavorite || (theirs.rating && theirs.rating >= 4.5))
    ) {
      sharedFavorites.push({
        mediaId: mine.mediaId,
        title: mine.title,
        posterPath: mine.posterPath || theirs.posterPath,
      });
    }

    if (
      typeof mine.rating === "number" &&
      mine.rating > 0 &&
      typeof theirs.rating === "number" &&
      theirs.rating > 0
    ) {
      sharedRatedCount++;
      const gap = Number(Math.abs(mine.rating - theirs.rating).toFixed(1));
      diffSum += gap;

      if (gap <= 1.0) {
        similarRatings.push({
          mediaId: mine.mediaId,
          title: mine.title,
          myRating: mine.rating,
          friendRating: theirs.rating,
        });
      } else if (gap >= 1.5) {
        opinionDifferences.push({
          mediaId: mine.mediaId,
          title: mine.title,
          myRating: mine.rating,
          friendRating: theirs.rating,
          gap,
        });
      }
    }
  }

  const topGenresOf = (list: ComparableMediaRecord[]) => {
    const counts = new Map<string, number>();
    for (const r of list) {
      for (const g of r.genres || []) counts.set(g, (counts.get(g) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([g]) => g);
  };

  const myGenres = topGenresOf(myRecords);
  const friendGenres = topGenresOf(friendRecords);
  const myGenreSet = new Set(myGenres);
  const friendGenreSet = new Set(friendGenres);

  const sharedGenres = myGenres.filter((g) => friendGenreSet.has(g));
  const mineOnly = myGenres.filter((g) => !friendGenreSet.has(g));
  const friendOnly = friendGenres.filter((g) => !myGenreSet.has(g));

  const intersectNames = (extract: (r: ComparableMediaRecord) => string[]) => {
    const s1 = new Set(myRecords.flatMap(extract));
    const s2 = new Set(friendRecords.flatMap(extract));
    return Array.from(s1).filter((x) => s2.has(x)).slice(0, 8);
  };

  const commonDirectors = intersectNames((r) => r.directors || []);
  const commonActors = intersectNames((r) => r.actors || []);

  if (sharedRatedCount < 3) {
    return {
      sufficientEvidence: false,
      compatibilityScore: null,
      statusMessage: "Not enough shared ratings yet.",
      calculationBreakdown: null,
      sharedRatedCount,
      sharedFavorites: sharedFavorites.slice(0, 8),
      similarRatings: similarRatings.slice(0, 8),
      opinionDifferences: opinionDifferences.slice(0, 8),
      sharedGenres,
      differentGenres: { mineOnly, friendOnly },
      commonDirectors,
      commonActors,
    };
  }

  const avgDiff = diffSum / sharedRatedCount;
  const ratingSimilarity = Math.max(0, Math.min(1, 1 - avgDiff / 4));
  const unionSize = new Set([...myGenres, ...friendGenres]).size || 1;
  const genreSimilarity = sharedGenres.length / unionSize;

  const compatibilityScore = Math.round(
    (ratingSimilarity * 0.7 + genreSimilarity * 0.3) * 100
  );

  return {
    sufficientEvidence: true,
    compatibilityScore,
    statusMessage: `Based on ${sharedRatedCount} shared rated titles and ${sharedGenres.length} shared top genres.`,
    calculationBreakdown: `70% rating agreement (avg gap ${avgDiff.toFixed(2)}★ across ${sharedRatedCount} shared titles) + 30% genre overlap (${sharedGenres.length}/${unionSize} top genres).`,
    sharedRatedCount,
    sharedFavorites: sharedFavorites.slice(0, 8),
    similarRatings: similarRatings.sort((a, b) => b.myRating - a.myRating).slice(0, 8),
    opinionDifferences: opinionDifferences.sort((a, b) => b.gap - a.gap).slice(0, 8),
    sharedGenres,
    differentGenres: { mineOnly, friendOnly },
    commonDirectors,
    commonActors,
  };
}
