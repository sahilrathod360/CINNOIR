import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  fetchFromTMDB,
  normalizeTMDBMovie,
  MediaDataService,
} from "@/services/tmdb";
import { loadUserTasteContext } from "@/lib/supabase/userTasteContext";
import { MediaItem } from "@/types";

interface TMDBMovieDTO {
  id: number;
  title: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  vote_average?: number;
  vote_count?: number;
  genre_ids?: number[];
  original_language?: string;
}

const GENRE_TO_ID: Record<string, number> = {
  Action: 28,
  Adventure: 12,
  Animation: 16,
  Comedy: 35,
  Crime: 80,
  Documentary: 99,
  Drama: 18,
  Fantasy: 14,
  History: 36,
  Horror: 27,
  Mystery: 9648,
  Romance: 10749,
  "Science Fiction": 878,
  Thriller: 53,
  War: 10752,
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const seed = Math.max(0, Number(searchParams.get("seed") || 0));
    const includeWatched = searchParams.get("includeWatched") === "true";
    const excludeParam = searchParams.get("excludeIds") || "";
    const recentExcludedIds = new Set(
      excludeParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    );

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let topGenres: string[] = [];
    let dislikedGenres: string[] = [];
    let preferredDirectors: string[] = [];
    let preferredCountries: string[] = [];
    let totalSignals = 0;
    let thisOrThatCount = 0;
    let exclusionEngine:
      | Awaited<ReturnType<typeof loadUserTasteContext>>["exclusionEngine"]
      | null = null;

    if (user) {
      const ctx = await loadUserTasteContext(supabase, user.id, {
        enrichMetadataLimit: 12,
      });
      topGenres = ctx.tasteDna.genreDistribution
        .map((g) => g.genre)
        .filter((g) => Boolean(GENRE_TO_ID[g]))
        .slice(0, 3);
      dislikedGenres = ctx.tasteDna.dislikedGenres || [];
      preferredDirectors = ctx.tasteDna.favoriteDirectors.map((d) => d.name);
      preferredCountries = ctx.tasteDna.countryPreferences.map((c) => c.country);
      totalSignals = ctx.tasteDna.evidence.totalSignals;
      thisOrThatCount = ctx.tasteDna.evidence.thisOrThatCount;
      exclusionEngine = ctx.exclusionEngine;
    }

    const primaryGenre = topGenres[0] || "Thriller";
    const secondaryGenre = topGenres[1] || "Drama";
    const primaryGenreId = GENRE_TO_ID[primaryGenre] || 53;
    const secondaryGenreId = GENRE_TO_ID[secondaryGenre] || 18;
    const withoutGenres = dislikedGenres
      .filter((g) => g !== "Drama" && !topGenres.includes(g))
      .map((g) => GENRE_TO_ID[g])
      .filter((id): id is number => Boolean(id) && id !== primaryGenreId && id !== secondaryGenreId)
      .slice(0, 2)
      .join(",");

    const page = 1 + (Math.floor(seed / 3) % 3);
    const mode = seed % 3;

    let poolA: MediaItem[] = [];
    let poolB: MediaItem[] = [];
    let pairingTheme = "";
    let sharedThemes: string[] = [];
    let differences = "";
    let viewingOrderNote = "";

    const baseFilter: Record<string, string | number | boolean> = {
      "vote_average.gte": 7.1,
      "vote_count.gte": 120,
      include_adult: false,
      page,
    };
    if (withoutGenres) baseFilter.without_genres = withoutGenres;

    if (mode === 0) {
      // Classic vs Modern interpretation of user's top genre
      const [classicRes, modernRes] = await Promise.all([
        fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/discover/movie", {
          ...baseFilter,
          with_genres: primaryGenreId,
          "primary_release_date.lte": "1999-12-31",
          sort_by: "vote_average.desc",
        }),
        fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/discover/movie", {
          ...baseFilter,
          with_genres: primaryGenreId,
          "primary_release_date.gte": "2010-01-01",
          sort_by: "vote_average.desc",
        }),
      ]);
      poolA = (classicRes?.results || []).filter((m) => m.poster_path).map((m) => normalizeTMDBMovie(m as never));
      poolB = (modernRes?.results || []).filter((m) => m.poster_path).map((m) => normalizeTMDBMovie(m as never));
      pairingTheme = `Classic & Modern ${primaryGenre} Mirror`;
      sharedThemes = [primaryGenre, "Moral Stakes", "Generational Contrast"];
      differences = "Pairs a pre-2000 blueprint with a post-2010 structural interpretation.";
      viewingOrderNote = "Watch the classic first to see the tonal foundations, then follow with the modern counterpart.";
    } else if (mode === 1) {
      // Cross-border double bill in user's top genres
      const [intlRes, domesticRes] = await Promise.all([
        fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/discover/movie", {
          ...baseFilter,
          with_genres: `${primaryGenreId}|${secondaryGenreId}`,
          without_original_language: "en",
          sort_by: "vote_average.desc",
        }),
        fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/discover/movie", {
          ...baseFilter,
          with_genres: `${primaryGenreId}|${secondaryGenreId}`,
          with_original_language: "en",
          sort_by: "vote_average.desc",
        }),
      ]);
      poolA = (intlRes?.results || []).filter((m) => m.poster_path).map((m) => normalizeTMDBMovie(m as never));
      poolB = (domesticRes?.results || []).filter((m) => m.poster_path).map((m) => normalizeTMDBMovie(m as never));
      pairingTheme = `Cross-Border ${primaryGenre} & ${secondaryGenre} Pairing`;
      sharedThemes = [primaryGenre, secondaryGenre, "Cross-Cultural Tension"];
      differences = "Contrasts international visual pacing and cultural perspective with an English-language counterpart.";
      viewingOrderNote = "Open with the international feature first, then contrast its structure with the second film.";
    } else {
      // Contrasting storytelling approaches across user's primary & secondary genres
      const [resA, resB] = await Promise.all([
        fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/discover/movie", {
          ...baseFilter,
          with_genres: primaryGenreId,
          sort_by: "vote_average.desc",
        }),
        fetchFromTMDB<{ results: TMDBMovieDTO[] }>("/discover/movie", {
          ...baseFilter,
          with_genres: secondaryGenreId,
          sort_by: "vote_average.desc",
        }),
      ]);
      poolA = (resA?.results || []).filter((m) => m.poster_path).map((m) => normalizeTMDBMovie(m as never));
      poolB = (resB?.results || []).filter((m) => m.poster_path).map((m) => normalizeTMDBMovie(m as never));
      pairingTheme = `${primaryGenre} Meets ${secondaryGenre}`;
      sharedThemes = [primaryGenre, secondaryGenre, "Character Pressure"];
      differences = `Moves from ${primaryGenre}-driven tension into ${secondaryGenre}-focused consequence.`;
      viewingOrderNote = `Start with ${primaryGenre} momentum, then let ${secondaryGenre} deepen the closing act.`;
    }

    const filterEligible = (list: MediaItem[]) =>
      list.filter((m) => {
        if (!includeWatched && exclusionEngine && exclusionEngine.isWatched(m)) {
          return false;
        }
        if (recentExcludedIds.has(m.id)) return false;
        return true;
      });

    const eligibleA = filterEligible(poolA);
    const eligibleB = filterEligible(poolB);

    const firstCandidate = eligibleA[seed % Math.max(1, eligibleA.length)] || null;
    const secondPool = eligibleB.filter((m) => m.id !== firstCandidate?.id);
    const secondCandidate =
      secondPool[(seed + 1) % Math.max(1, secondPool.length)] || null;

    if (!firstCandidate || !secondCandidate) {
      return NextResponse.json({
        pairing: null,
        message:
          "No sufficiently relevant unwatched Double Feature pairing matched your current taste constraints. Try clearing session history or enabling rewatches.",
      });
    }

    // Hydrate full TMDB details for accurate directors/countries/genres
    const [detA, detB] = await Promise.all([
      MediaDataService.getMovieDetails(firstCandidate.id).catch(() => null),
      MediaDataService.getMovieDetails(secondCandidate.id).catch(() => null),
    ]);
    const first = detA?.movie || firstCandidate;
    const second = detB?.movie || secondCandidate;

    const evidenceParts: string[] = [];
    if (topGenres.length > 0) evidenceParts.push(`Top genres: ${topGenres.join(", ")}`);
    if (preferredDirectors.length > 0) evidenceParts.push(`Directors: ${preferredDirectors.slice(0, 2).join(", ")}`);
    if (preferredCountries.length > 0) evidenceParts.push(`Countries: ${preferredCountries.slice(0, 2).join(", ")}`);
    if (thisOrThatCount > 0) evidenceParts.push(`${thisOrThatCount} This-or-That choices`);
    if (dislikedGenres.length > 0) evidenceParts.push(`Excluded lower-rated genres: ${dislikedGenres.join(", ")}`);

    const whyMatchesTaste = user
      ? totalSignals >= 3
        ? `Selected from your ${topGenres.join(" & ") || "core"} taste signals${dislikedGenres.length ? ` while avoiding ${dislikedGenres.join(", ")}` : ""}, with all watched titles excluded.`
        : `Calibrated for an early profile (${totalSignals} signals recorded) using ${primaryGenre} & ${secondaryGenre} while excluding your watched history.`
      : `Sign in for library-personalized pairings. Currently exploring ${primaryGenre} & ${secondaryGenre} from verified TMDB catalogue data.`;

    return NextResponse.json({
      pairing: {
        themeTitle: pairingTheme,
        explanation: `${first.title} (${first.releaseYear}${first.director ? `, dir. ${first.director}` : ""}) and ${second.title} (${second.releaseYear}${second.director ? `, dir. ${second.director}` : ""}) form a complementary double bill.`,
        sharedThemes,
        differences,
        whyMatchesTaste,
        viewingOrderNote,
        evidenceSummary:
          evidenceParts.length > 0
            ? evidenceParts.join(" • ")
            : "Unauthenticated preview mode (sign in to use your ratings, reviews & This-or-That history).",
        first,
        second,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
