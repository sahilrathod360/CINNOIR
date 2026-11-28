import type {
  EnrichedTasteLibraryItem,
  EvidenceStrength,
  PairwiseChoice,
  TasteDNA2Dimension,
  TasteDNA2Output,
  TasteEngineOutput,
  TasteEvidenceTitle,
  TasteStructuredSection,
} from "./centralTasteEngine";

export function buildTasteDNA2Output(
  base: TasteEngineOutput,
  libraryItems: EnrichedTasteLibraryItem[],
  pairwiseChoices: PairwiseChoice[] = [],
  options?: {
    preferredCountry?: string;
    preferredLanguage?: string;
    pacingPreference?: string;
  }
): TasteDNA2Output {
  const ratedItems = libraryItems.filter(
    (i) => typeof i.rating === "number" && i.rating > 0
  );
  const watchedItems = libraryItems.filter(
    (i) => i.isWatched || (typeof i.rating === "number" && i.rating > 0)
  );
  const movieRatedCount = ratedItems.filter((i) => i.mediaType === "movie").length;
  const tvRatedCount = ratedItems.filter((i) => i.mediaType === "tv").length;
  const reviewItems = libraryItems.filter(
    (i) => Boolean(i.reviewText && i.reviewText.trim().length > 0)
  );
  const letterboxdCount = libraryItems.filter(
    (i) => i.importSource === "letterboxd"
  ).length;
  const thisOrThatCount = pairwiseChoices.length;

  const totalSignals = watchedItems.length + thisOrThatCount;
  const evidenceLevel: EvidenceStrength =
    totalSignals < 5
      ? "insufficient"
      : totalSignals < 15
      ? "emerging"
      : totalSignals < 40
      ? "moderate"
      : "strong";

  const evidenceSummary =
    evidenceLevel === "insufficient"
      ? `Only ${totalSignals} taste signal${totalSignals === 1 ? "" : "s"} recorded so far. Rate or log at least 5 titles or complete This-or-That comparisons to unlock evidence-backed Taste DNA insights.`
      : `Built from ${ratedItems.length} ratings, ${watchedItems.length} watched titles, ${reviewItems.length} written reviews, and ${thisOrThatCount} This-or-That comparisons.`;

  const computeGenreSubset = (subset: EnrichedTasteLibraryItem[]) => {
    const m = new Map<string, { count: number; sum: number; rated: number }>();
    for (const it of subset) {
      for (const g of it.genres || []) {
        const c = m.get(g) || { count: 0, sum: 0, rated: 0 };
        c.count += 1;
        if (typeof it.rating === "number" && it.rating > 0) {
          c.sum += it.rating;
          c.rated += 1;
        }
        m.set(g, c);
      }
    }
    return Array.from(m.entries())
      .map(([genre, st]) => ({
        genre,
        count: st.count,
        averageRating: st.rated > 0 ? Number((st.sum / st.rated).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.count - a.count || b.averageRating - a.averageRating);
  };

  const allGenres = computeGenreSubset(watchedItems);
  const totalGenreMentions = allGenres.reduce((s, v) => s + v.count, 0) || 1;
  const genreDistribution = allGenres.slice(0, 10).map((g) => ({
    ...g,
    sharePercent: Math.round((g.count / totalGenreMentions) * 100),
  }));

  const movieWatched = watchedItems.filter((i) => i.mediaType === "movie");
  const tvWatched = watchedItems.filter((i) => i.mediaType === "tv");
  const movieGenreDistribution = computeGenreSubset(movieWatched).slice(0, 6);
  const tvGenreDistribution = computeGenreSubset(tvWatched).slice(0, 6);

  const movieCount = movieWatched.length;
  const tvCount = tvWatched.length;
  const formatTotal = movieCount + tvCount || 1;
  const movieSharePercent = Math.round((movieCount / formatTotal) * 100);
  const tvSharePercent = 100 - movieSharePercent;
  const formatLabel =
    watchedItems.length < 3
      ? "Not enough viewing history yet"
      : movieSharePercent >= 75
      ? "Strongly Feature-Film Oriented"
      : tvSharePercent >= 65
      ? "Strongly Serialized-TV Oriented"
      : "Balanced Film & Television Viewer";

  const countryMap = new Map<string, { count: number; sum: number; rated: number }>();
  const langMap = new Map<string, { count: number; sum: number; rated: number }>();
  const directorMap = new Map<string, { count: number; sum: number; rated: number }>();
  const actorMap = new Map<string, { count: number; sum: number; rated: number }>();

  const bump = (
    map: Map<string, { count: number; sum: number; rated: number }>,
    key: string | undefined,
    rating?: number
  ) => {
    if (!key || key === "Global" || key === "Unknown") return;
    const cur = map.get(key) || { count: 0, sum: 0, rated: 0 };
    cur.count += 1;
    if (typeof rating === "number" && rating > 0) {
      cur.sum += rating;
      cur.rated += 1;
    }
    map.set(key, cur);
  };

  for (const item of watchedItems) {
    bump(countryMap, item.country, item.rating);
    bump(langMap, item.language, item.rating);
    for (const d of item.directors || []) bump(directorMap, d, item.rating);
    for (const a of item.actors || []) bump(actorMap, a, item.rating);
  }

  const toSorted = (map: Map<string, { count: number; sum: number; rated: number }>) =>
    Array.from(map.entries())
      .map(([name, st]) => ({
        name,
        count: st.count,
        averageRating: st.rated > 0 ? Number((st.sum / st.rated).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.count - a.count || b.averageRating - a.averageRating)
      .slice(0, 8);

  const countryPreferences = toSorted(countryMap).map((x) => ({
    country: x.name,
    count: x.count,
    averageRating: x.averageRating,
  }));
  const languagePreferences = toSorted(langMap).map((x) => ({
    language: x.name,
    count: x.count,
    averageRating: x.averageRating,
  }));
  const favoriteDirectors = toSorted(directorMap);
  const favoriteActors = toSorted(actorMap);

  const activeSources: string[] = [];
  if (ratedItems.length > 0) activeSources.push("ratings");
  if (reviewItems.length > 0) activeSources.push("reviews");
  if (letterboxdCount > 0) activeSources.push("Letterboxd history");
  if (thisOrThatCount > 0) activeSources.push("This-or-That comparisons");
  if (watchedItems.length > 0 && ratedItems.length === 0) activeSources.push("watched history");

  const textCorpus = [
    ...reviewItems.map((r) => (r.reviewText || "").toLowerCase()),
    ...watchedItems.map((w) => (w.overview || "").toLowerCase()),
  ].join(" ");

  const topGenreNames = genreDistribution.slice(0, 3).map((g) => g.genre);
  const dimensions: TasteDNA2Dimension[] = [
    {
      key: "storytelling_style",
      title: "Storytelling Style & Structure",
      summary:
        evidenceLevel === "insufficient"
          ? "Insufficient evidence to classify storytelling structure."
          : base.dominantTraits[0]?.name === "Labyrinthine Plotting" ||
            textCorpus.includes("twist") ||
            textCorpus.includes("nonlinear")
          ? "Drawn to layered, nonlinear, or mystery-driven narrative structures."
          : "Favours grounded character-led arcs with clear thematic progression.",
      evidenceStrength: evidenceLevel,
      sources: activeSources,
    },
    {
      key: "psychological_complexity",
      title: "Psychological Complexity",
      summary:
        evidenceLevel === "insufficient"
          ? "Insufficient evidence to assess psychological complexity preference."
          : textCorpus.includes("revenge") ||
            textCorpus.includes("obsession") ||
            textCorpus.includes("guilt") ||
            topGenreNames.some((g) => ["Thriller", "Mystery", "Crime", "Drama"].includes(g))
          ? "Strong inclination toward morally complex protagonists and psychological tension."
          : "Open to accessible, emotionally direct storytelling alongside darker fare.",
      evidenceStrength: evidenceLevel,
      sources: activeSources,
    },
    {
      key: "pacing_atmosphere",
      title: "Pacing & Atmosphere",
      summary:
        evidenceLevel === "insufficient"
          ? "Insufficient evidence to determine pacing preference."
          : options?.pacingPreference === "slow_burn"
          ? "Explicitly prefers deliberate slow-burn pacing and lingering atmosphere."
          : options?.pacingPreference === "fast_paced"
          ? "Explicitly prefers kinetic, high-momentum pacing."
          : "Balanced pacing appetite across slow-burn dramas and tense genre cinema.",
      evidenceStrength: options?.pacingPreference ? "moderate" : evidenceLevel,
      sources: options?.pacingPreference ? [...activeSources, "explicit preferences"] : activeSources,
    },
    {
      key: "themes_emotion",
      title: "Themes & Emotional Intensity",
      summary:
        evidenceLevel === "insufficient"
          ? "Insufficient evidence to map recurring thematic patterns."
          : base.topThemes.length > 0
          ? `Recurring engagement with ${base.topThemes.slice(0, 3).join(", ").toLowerCase()} across ${topGenreNames.join(", ") || "your library"}.`
          : `Centred around ${topGenreNames.join(", ") || "diverse cinema"}.`,
      evidenceStrength: evidenceLevel,
      sources: activeSources,
    },
  ];

  const datedItems = [...watchedItems]
    .filter((i) => i.watchedDate || i.createdAt)
    .sort((a, b) =>
      String(b.watchedDate || b.createdAt).localeCompare(String(a.watchedDate || a.createdAt))
    );

  let evolvingHistory: TasteDNA2Output["evolvingHistory"] = {
    available: false,
    summary: "Log at least 8 dated titles to observe how your taste evolves over time.",
    recentTopGenres: [],
    earlierTopGenres: [],
    recentAvgRating: null,
    earlierAvgRating: null,
  };

  if (datedItems.length >= 8) {
    const splitIdx = Math.min(10, Math.floor(datedItems.length / 2));
    const recent = datedItems.slice(0, splitIdx);
    const earlier = datedItems.slice(splitIdx);

    const topGenresOf = (arr: EnrichedTasteLibraryItem[]) => {
      const m = new Map<string, number>();
      for (const it of arr) for (const g of it.genres || []) m.set(g, (m.get(g) || 0) + 1);
      return Array.from(m.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([g]) => g);
    };
    const avgOf = (arr: EnrichedTasteLibraryItem[]) => {
      const rs = arr.map((x) => x.rating).filter((r): r is number => typeof r === "number" && r > 0);
      return rs.length > 0 ? Number((rs.reduce((s, r) => s + r, 0) / rs.length).toFixed(2)) : null;
    };

    const recentTopGenres = topGenresOf(recent);
    const earlierTopGenres = topGenresOf(earlier);
    const recentAvgRating = avgOf(recent);
    const earlierAvgRating = avgOf(earlier);

    evolvingHistory = {
      available: true,
      summary:
        recentTopGenres[0] && earlierTopGenres[0] && recentTopGenres[0] !== earlierTopGenres[0]
          ? `Your recent viewing shifted toward ${recentTopGenres.join(", ")}, compared to earlier emphasis on ${earlierTopGenres.join(", ")}.`
          : `Your taste has stayed consistent around ${recentTopGenres.join(", ") || "your core genres"}.`,
      recentTopGenres,
      earlierTopGenres,
      recentAvgRating,
      earlierAvgRating,
    };
  }

  const mapEvidenceTitle = (
    item: EnrichedTasteLibraryItem,
    whySupports: string
  ): TasteEvidenceTitle => ({
    mediaId: item.mediaId,
    tmdbId: item.tmdbId,
    mediaType: item.mediaType,
    title: item.title,
    releaseYear: item.releaseYear,
    posterUrl: item.posterPath,
    userRating: item.rating,
    whySupports,
  });

  const strengthLabel = (count: number): "Limited" | "Moderate" | "Strong" =>
    count >= 6 ? "Strong" : count >= 3 ? "Moderate" : "Limited";

  const highRatedSorted = [...ratedItems]
    .filter((i) => (i.rating || 0) >= 4)
    .sort((a, b) => (b.rating || 0) - (a.rating || 0));

  const lowRatedSorted = [...ratedItems]
    .filter((i) => (i.rating || 0) > 0 && (i.rating || 0) <= 2.5)
    .sort((a, b) => (a.rating || 0) - (b.rating || 0));

  const lowGenreCounts = new Map<string, number>();
  for (const low of lowRatedSorted) {
    for (const g of low.genres || []) {
      lowGenreCounts.set(g, (lowGenreCounts.get(g) || 0) + 1);
    }
  }
  const topThreeGenreSet = new Set(allGenres.slice(0, 3).map((g) => g.genre));
  const genreAvgMap = new Map(allGenres.map((g) => [g.genre, g.averageRating]));
  const dislikedGenres = Array.from(lowGenreCounts.entries())
    .filter(
      ([g, cnt]) =>
        cnt >= 2 &&
        !topThreeGenreSet.has(g) &&
        (genreAvgMap.get(g) === 0 || (genreAvgMap.get(g) ?? 5) <= 2.8)
    )
    .sort((a, b) => b[1] - a[1])
    .map(([g]) => g);

  const highestRatedTitles: TasteEvidenceTitle[] = highRatedSorted
    .slice(0, 8)
    .map((i) =>
      mapEvidenceTitle(
        i,
        `Rated ${i.rating}★ (${i.genres.slice(0, 2).join(", ") || i.mediaType}).`
      )
    );

  const structuredSections: TasteStructuredSection[] = [];

  if (watchedItems.length >= 3) {
    structuredSections.push({
      id: "overview",
      number: 1,
      title: "Overall Taste Overview",
      pattern:
        topGenreNames.length > 0
          ? `Core affinity centred around ${topGenreNames.join(", ")}`
          : "Developing multi-genre cinema profile",
      observedBehaviour: `Logged ${watchedItems.length} watched titles (${movieCount} movies, ${tvCount} TV shows), ${ratedItems.length} ratings, ${reviewItems.length} reviews, and ${thisOrThatCount} This-or-That choices.`,
      calculatedStatistics: `Movies ${movieSharePercent}% • TV ${tvSharePercent}% • Top genre: ${genreDistribution[0]?.genre || "N/A"} (${genreDistribution[0]?.sharePercent || 0}%).`,
      interpretation:
        evidenceLevel === "insufficient"
          ? "Too few titles logged to establish a strong pattern yet."
          : `Your strongest signals converge on ${topGenreNames.join(" and ") || "diverse storytelling"}.`,
      evidenceStrength: strengthLabel(watchedItems.length),
      evidenceTitles: highRatedSorted
        .slice(0, 4)
        .map((i) => mapEvidenceTitle(i, `Rated ${i.rating}★ in your library.`)),
    });
  }

  if (genreDistribution.length >= 2) {
    structuredSections.push({
      id: "favourite-genres",
      number: 2,
      title: "Favourite Genres",
      pattern: `Consistent return to ${genreDistribution.slice(0, 3).map((g) => g.genre).join(", ")}`,
      observedBehaviour: `${genreDistribution[0].genre} appears ${genreDistribution[0].count} times across your watched archive.`,
      calculatedStatistics: genreDistribution
        .slice(0, 4)
        .map((g) => `${g.genre}: ${g.count} (${g.averageRating ? `${g.averageRating}★ avg` : "logged"})`)
        .join(" • "),
      interpretation: `You gravitate toward ${genreDistribution[0].genre}${genreDistribution[1] ? ` and ${genreDistribution[1].genre}` : ""}.`,
      evidenceStrength: strengthLabel(genreDistribution[0].count),
      evidenceTitles: watchedItems
        .filter((i) => (i.genres || []).includes(genreDistribution[0].genre))
        .sort((a, b) => (b.rating || 0) - (a.rating || 0))
        .slice(0, 4)
        .map((i) =>
          mapEvidenceTitle(
            i,
            `Matches ${genreDistribution[0].genre}${i.rating ? ` with ${i.rating}★` : ""}.`
          )
        ),
    });
  }

  const storytellingTitles = highRatedSorted
    .filter((i) => (i.genres || []).some((g) => ["Mystery", "Drama", "Thriller", "Science Fiction"].includes(g)))
    .slice(0, 4);
  if (storytellingTitles.length >= 2) {
    structuredSections.push({
      id: "storytelling",
      number: 3,
      title: "Storytelling Preferences",
      pattern: dimensions[0]?.summary || "Character and plot-driven narratives",
      observedBehaviour: `Supported by ${storytellingTitles.length} highly rated narrative titles and ${reviewItems.length} written reviews.`,
      calculatedStatistics: `${storytellingTitles.length} titles rated ≥ 4★ in Mystery/Drama/Thriller/Sci-Fi.`,
      interpretation: dimensions[0]?.summary || "Favours deliberate narrative structure.",
      evidenceStrength: strengthLabel(storytellingTitles.length),
      evidenceTitles: storytellingTitles.map((i) =>
        mapEvidenceTitle(i, `Rated ${i.rating}★; exemplifies ${i.genres.slice(0, 2).join(" / ")}.`)
      ),
    });
  }

  const psychTitles = highRatedSorted.filter(
    (i) =>
      (i.genres || []).some((g) => ["Thriller", "Drama", "Horror", "Mystery"].includes(g)) ||
      /psych|revenge|guilt|memory|obsess|dark|moral/i.test(`${i.overview || ""} ${i.reviewText || ""}`)
  );
  if (psychTitles.length >= 2) {
    structuredSections.push({
      id: "psychological-themes",
      number: 4,
      title: "Psychological & Emotional Themes",
      pattern: "Psychologically intense and emotionally layered cinema",
      observedBehaviour: `${psychTitles.length} highly rated titles explore moral tension, obsession, or emotional consequence.`,
      calculatedStatistics: `${psychTitles.length} matching titles rated ≥ 4★.`,
      interpretation: "You consistently reward stories with psychological stakes.",
      evidenceStrength: strengthLabel(psychTitles.length),
      evidenceTitles: psychTitles
        .slice(0, 4)
        .map((i) => mapEvidenceTitle(i, `Rated ${i.rating}★ with psychological/emotional stakes.`)),
    });
  }

  const characterTitles = highRatedSorted.filter((i) =>
    (i.genres || []).some((g) => ["Drama", "Crime", "Biography"].includes(g))
  );
  if (characterTitles.length >= 2) {
    structuredSections.push({
      id: "character-types",
      number: 5,
      title: "Preferred Characters & Character Types",
      pattern: "Flawed, morally complex, or deeply human protagonists",
      observedBehaviour: `${characterTitles.length} top-rated entries centre on character studies and ethical dilemmas.`,
      calculatedStatistics: `${characterTitles.length} Drama/Crime titles rated ≥ 4★.`,
      interpretation: "Character psychology is central to your highest ratings.",
      evidenceStrength: strengthLabel(characterTitles.length),
      evidenceTitles: characterTitles
        .slice(0, 4)
        .map((i) => mapEvidenceTitle(i, `Character-led ${i.genres[0] || "work"} rated ${i.rating}★.`)),
    });
  }

  if (options?.pacingPreference || watchedItems.length >= 5) {
    const pacingTitles = highRatedSorted.filter((i) =>
      (i.genres || []).some((g) => ["Drama", "Mystery", "History"].includes(g))
    );
    if (pacingTitles.length >= 2) {
      structuredSections.push({
        id: "pacing",
        number: 6,
        title: "Pacing Preferences",
        pattern:
          options?.pacingPreference === "fast_paced"
            ? "Kinetic, high-momentum pacing"
            : options?.pacingPreference === "slow_burn"
            ? "Deliberate slow-burn pacing"
            : "Adaptable pacing anchored in tension",
        observedBehaviour: options?.pacingPreference
          ? `Explicitly selected ${options.pacingPreference.replace("_", " ")} pacing.`
          : `Inferred from ${pacingTitles.length} high-rated Drama/Mystery titles.`,
        calculatedStatistics: `${pacingTitles.length} supporting high-rated titles.`,
        interpretation: dimensions[2]?.summary || "Balanced pacing tolerance.",
        evidenceStrength: strengthLabel(pacingTitles.length),
        evidenceTitles: pacingTitles
          .slice(0, 3)
          .map((i) => mapEvidenceTitle(i, `Rated ${i.rating}★.`)),
      });
    }
  }

  const crimeThrillerMystery = highRatedSorted.filter((i) =>
    (i.genres || []).some((g) => ["Crime", "Thriller", "Mystery"].includes(g))
  );
  if (crimeThrillerMystery.length >= 2) {
    const avgCrime = Number(
      (
        crimeThrillerMystery.reduce((s, i) => s + (i.rating || 0), 0) /
        crimeThrillerMystery.length
      ).toFixed(2)
    );
    structuredSections.push({
      id: "crime-thriller-mystery",
      number: 7,
      title: "Crime, Thriller & Mystery Preferences",
      pattern: "Strong affinity for Crime, Thriller, and Mystery storytelling",
      observedBehaviour: `Rated ${crimeThrillerMystery.length} Crime/Thriller/Mystery titles at 4★ or higher.`,
      calculatedStatistics: `${avgCrime}★ average rating across ${crimeThrillerMystery.length} top titles.`,
      interpretation: "Suspense and moral tension are reliable pillars of your taste.",
      evidenceStrength: strengthLabel(crimeThrillerMystery.length),
      evidenceTitles: crimeThrillerMystery
        .slice(0, 4)
        .map((i) =>
          mapEvidenceTitle(
            i,
            `Rated ${i.rating}★ in ${i.genres.filter((g) => ["Crime", "Thriller", "Mystery"].includes(g)).join(" / ")}.`
          )
        ),
    });
  }

  const romanceTitles = watchedItems.filter((i) => (i.genres || []).includes("Romance"));
  if (romanceTitles.length >= 2) {
    const ratedRom = romanceTitles.filter((i) => typeof i.rating === "number" && i.rating > 0);
    const avgRom = ratedRom.length
      ? Number((ratedRom.reduce((s, i) => s + (i.rating || 0), 0) / ratedRom.length).toFixed(2))
      : null;
    structuredSections.push({
      id: "romance-relationships",
      number: 8,
      title: "Romance & Relationship Preferences",
      pattern:
        avgRom && avgRom >= 3.8
          ? "Appreciates emotionally resonant romance and relationship arcs"
          : "Selective engagement with Romance",
      observedBehaviour: `${romanceTitles.length} Romance-tagged titles logged.`,
      calculatedStatistics: avgRom
        ? `${avgRom}★ average across ${ratedRom.length} rated Romance titles.`
        : `${romanceTitles.length} logged titles.`,
      interpretation:
        avgRom && avgRom >= 3.8
          ? "You respond positively when relational intimacy is grounded in strong drama."
          : "Romance resonates most when paired with deeper dramatic stakes.",
      evidenceStrength: strengthLabel(romanceTitles.length),
      evidenceTitles: romanceTitles
        .slice(0, 3)
        .map((i) => mapEvidenceTitle(i, `${i.rating ? `Rated ${i.rating}★` : "Logged"} • Romance.`)),
    });
  }

  if (countryPreferences.length >= 2 || languagePreferences.length >= 2) {
    const intlTitles = watchedItems.filter((i) => i.country && i.country !== "Global");
    structuredSections.push({
      id: "countries-languages",
      number: 9,
      title: "Favourite Countries & Languages",
      pattern: `Cross-border viewing led by ${countryPreferences.slice(0, 3).map((c) => c.country).join(", ") || languagePreferences.slice(0, 3).map((l) => l.language.toUpperCase()).join(", ")}`,
      observedBehaviour: `Tracked ${countryPreferences.length} production countries and ${languagePreferences.length} original languages.`,
      calculatedStatistics: countryPreferences
        .slice(0, 3)
        .map((c) => `${c.country}: ${c.count}`)
        .join(" • "),
      interpretation: "Your taste spans multiple national cinemas.",
      evidenceStrength: strengthLabel(intlTitles.length),
      evidenceTitles: intlTitles
        .sort((a, b) => (b.rating || 0) - (a.rating || 0))
        .slice(0, 4)
        .map((i) =>
          mapEvidenceTitle(
            i,
            `${i.country} (${i.language?.toUpperCase() || "—"})${i.rating ? ` • ${i.rating}★` : ""}.`
          )
        ),
    });
  }

  if (favoriteDirectors.length >= 1 && favoriteDirectors[0].count >= 2) {
    const topDir = favoriteDirectors[0];
    const dirTitles = watchedItems.filter((i) => (i.directors || []).includes(topDir.name));
    structuredSections.push({
      id: "favourite-directors",
      number: 10,
      title: "Favourite Directors",
      pattern: `Recurring filmmaker focus led by ${favoriteDirectors.slice(0, 3).map((d) => d.name).join(", ")}`,
      observedBehaviour: `Watched ${topDir.count} titles directed by ${topDir.name}.`,
      calculatedStatistics: favoriteDirectors
        .slice(0, 3)
        .map((d) => `${d.name} (${d.count} titles${d.averageRating ? `, ${d.averageRating}★ avg` : ""})`)
        .join(" • "),
      interpretation: "Returning to specific directors indicates appreciation for consistent authorial style.",
      evidenceStrength: strengthLabel(dirTitles.length),
      evidenceTitles: dirTitles
        .slice(0, 4)
        .map((i) => mapEvidenceTitle(i, `Directed by ${topDir.name}${i.rating ? ` • ${i.rating}★` : ""}.`)),
    });
  }

  if (favoriteActors.length >= 1 && favoriteActors[0].count >= 2) {
    const topAct = favoriteActors[0];
    const actTitles = watchedItems.filter((i) => (i.actors || []).includes(topAct.name));
    structuredSections.push({
      id: "favourite-actors",
      number: 11,
      title: "Favourite Actors",
      pattern: `Frequently watched performers led by ${favoriteActors.slice(0, 3).map((a) => a.name).join(", ")}`,
      observedBehaviour: `Appears across ${topAct.count} titles in your watched library.`,
      calculatedStatistics: favoriteActors
        .slice(0, 4)
        .map((a) => `${a.name} (${a.count})`)
        .join(" • "),
      interpretation: "These performers anchor multiple titles in your archive.",
      evidenceStrength: strengthLabel(actTitles.length),
      evidenceTitles: actTitles
        .slice(0, 4)
        .map((i) => mapEvidenceTitle(i, `Features ${topAct.name}${i.rating ? ` • ${i.rating}★` : ""}.`)),
    });
  }

  if (movieWatched.length >= 2 && tvWatched.length >= 2) {
    structuredSections.push({
      id: "movie-vs-tv",
      number: 12,
      title: "Movie vs TV Taste Comparison",
      pattern: formatLabel,
      observedBehaviour: `Movies lean toward ${movieGenreDistribution.slice(0, 2).map((g) => g.genre).join(", ") || "varied genres"}; TV leans toward ${tvGenreDistribution.slice(0, 2).map((g) => g.genre).join(", ") || "varied genres"}.`,
      calculatedStatistics: `Movies: ${movieWatched.length} (${movieSharePercent}%) • TV Shows: ${tvWatched.length} (${tvSharePercent}%).`,
      interpretation: "Comparing both formats highlights how your appetite shifts between feature films and series.",
      evidenceStrength: strengthLabel(Math.min(movieWatched.length, tvWatched.length)),
      evidenceTitles: [
        ...movieWatched.slice(0, 2).map((i) => mapEvidenceTitle(i, `Movie${i.rating ? ` • ${i.rating}★` : ""}.`)),
        ...tvWatched.slice(0, 2).map((i) => mapEvidenceTitle(i, `TV Show${i.rating ? ` • ${i.rating}★` : ""}.`)),
      ],
    });
  }

  if (highestRatedTitles.length >= 2) {
    structuredSections.push({
      id: "highest-rated",
      number: 13,
      title: "Highest-Rated Titles",
      pattern: "Your personal benchmark films and series",
      observedBehaviour: `Top ${highestRatedTitles.length} titles rated ≥ 4★.`,
      calculatedStatistics: `Highest user rating: ${highRatedSorted[0]?.rating}★.`,
      interpretation: "These titles represent your clearest reference points.",
      evidenceStrength: strengthLabel(highestRatedTitles.length),
      evidenceTitles: highestRatedTitles.slice(0, 4),
    });
  }

  if (lowRatedSorted.length >= 2) {
    structuredSections.push({
      id: "lower-rated-patterns",
      number: 14,
      title: "Disliked or Lower-Rated Patterns",
      pattern:
        dislikedGenres.length > 0
          ? `Lower satisfaction in ${dislikedGenres.join(", ")}`
          : "Titles that missed the mark (≤ 2.5★)",
      observedBehaviour: `${lowRatedSorted.length} titles rated 2.5★ or below.`,
      calculatedStatistics: `Lowest ratings cluster${dislikedGenres.length ? ` around ${dislikedGenres.join(", ")}` : ` across ${lowRatedSorted.length} entries`}.`,
      interpretation: "Double Feature and recommendations use these lower-rated patterns to avoid repeating misfires.",
      evidenceStrength: strengthLabel(lowRatedSorted.length),
      evidenceTitles: lowRatedSorted
        .slice(0, 4)
        .map((i) => mapEvidenceTitle(i, `Rated ${i.rating}★ — lower-rated reference.`)),
    });
  }

  if (evolvingHistory.available) {
    structuredSections.push({
      id: "emerging-changes",
      number: 15,
      title: "Emerging Taste Changes",
      pattern: evolvingHistory.summary,
      observedBehaviour: `Compared your recent ${Math.min(10, Math.floor(datedItems.length / 2))} dated entries against earlier viewing.`,
      calculatedStatistics: `Recent: ${evolvingHistory.recentTopGenres.join(", ") || "—"} (avg ${evolvingHistory.recentAvgRating ?? "—"}★) vs Earlier: ${evolvingHistory.earlierTopGenres.join(", ") || "—"} (avg ${evolvingHistory.earlierAvgRating ?? "—"}★).`,
      interpretation: evolvingHistory.summary,
      evidenceStrength: strengthLabel(datedItems.length),
      evidenceTitles: datedItems
        .slice(0, 3)
        .map((i) => mapEvidenceTitle(i, `Recent log (${i.watchedDate || "recent"})${i.rating ? ` • ${i.rating}★` : ""}.`)),
    });
  }

  const explanations: TasteDNA2Output["explanations"] = [];
  if (evidenceLevel === "insufficient") {
    explanations.push({
      conclusion: "Not enough evidence yet to draw strong taste conclusions.",
      evidenceStrength: "insufficient",
      sources: activeSources,
    });
  } else {
    if (topGenreNames.length > 0) {
      explanations.push({
        conclusion: `Your affinity for ${topGenreNames.join(", ")} is supported by ${watchedItems.length} logged titles${ratedItems.length > 0 ? ` and ${ratedItems.length} ratings` : ""}.`,
        evidenceStrength: evidenceLevel,
        sources: activeSources,
      });
    }
    if (thisOrThatCount > 0) {
      explanations.push({
        conclusion: `${thisOrThatCount} This-or-That head-to-head choice${thisOrThatCount === 1 ? " has" : "s have"} refined your narrative and atmospheric preferences.`,
        evidenceStrength: thisOrThatCount >= 10 ? "strong" : "emerging",
        sources: ["This-or-That comparisons"],
      });
    }
    if (countryPreferences.length > 0) {
      explanations.push({
        conclusion: `Your international footprint includes ${countryPreferences.slice(0, 3).map((c) => `${c.country} (${c.count})`).join(", ")}.`,
        evidenceStrength: evidenceLevel,
        sources: activeSources,
      });
    }
  }

  return {
    ...base,
    archetype:
      evidenceLevel === "insufficient"
        ? {
            title: "Emerging Taste Profile",
            subtitle: "Insufficient evidence yet for a definitive cinema archetype.",
            description: evidenceSummary,
            badge: "Needs 5+ Signals",
          }
        : base.archetype,
    evidence: {
      level: evidenceLevel,
      totalSignals,
      ratedCount: ratedItems.length,
      movieRatedCount,
      tvRatedCount,
      watchedCount: watchedItems.length,
      reviewCount: reviewItems.length,
      letterboxdCount,
      thisOrThatCount,
      summary: evidenceSummary,
    },
    genreDistribution,
    dimensions,
    formatPreference: {
      movieCount,
      tvCount,
      movieSharePercent,
      tvSharePercent,
      label: formatLabel,
    },
    countryPreferences,
    languagePreferences,
    favoriteDirectors,
    favoriteActors,
    evolvingHistory,
    explanations,
    movieGenreDistribution,
    tvGenreDistribution,
    dislikedGenres,
    highestRatedTitles,
    structuredSections,
  };
}
