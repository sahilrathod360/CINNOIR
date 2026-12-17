import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { FindMyTypeEngine, RecommendationCatalogueUnavailable, UserTasteIntelligence } from "@/services/findMyTypeEngine";
import { MediaDataService } from "@/services/tmdb";
import { FindMyTypeFilters } from "@/services/mediaFilters";
import { UserViewingHistory } from "@/services/watchedExclusion";
import { loadUserTasteContext } from "@/lib/supabase/userTasteContext";
import { parseTmdbNumericId } from "@/lib/supabase/watchlistRules";
import { inferMediaTypeFromId } from "@/lib/mediaIdentity";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/api-headers";
import { checkDurableRateLimit } from "@/lib/rateLimit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const filters: FindMyTypeFilters = {
      mediaType: body.mediaType === "tv" ? "tv" : "movie",
      language: body.language || undefined,
      country: body.country || undefined,
      genreId: body.genreId ? Number(body.genreId) : undefined,
      genreIds: Array.isArray(body.genreIds) ? body.genreIds.map(Number) : undefined,
      yearMin: body.yearMin ? Number(body.yearMin) : undefined,
      yearMax: body.yearMax ? Number(body.yearMax) : undefined,
      minRating: body.minRating ? Number(body.minRating) : undefined,
      maxRating: body.maxRating ? Number(body.maxRating) : undefined,
      hiddenGemsOnly: Boolean(body.hiddenGemsOnly),
      runtimeCategory: body.runtimeCategory === "medium" ? "standard" : body.runtimeCategory === "long" ? "epic" : body.runtimeCategory || "any",
      naturalQuery: body.naturalQuery || undefined,
      mood: typeof body.mood === "string" && body.mood.trim() ? body.mood.trim() : undefined,
      rewatchMode: Boolean(body.rewatchMode),
      excludeIds: Array.isArray(body.excludeIds) ? body.excludeIds.map(String) : undefined,
      page: body.page ? Math.max(1, Number(body.page)) : 1,
      sortBy: body.sortBy || undefined,
    };

    const viewingHistory: UserViewingHistory = body.viewingHistory || {};
    let accountExclusion: Awaited<ReturnType<typeof loadUserTasteContext>>["exclusionEngine"] | undefined;
    let tasteIntelligence: UserTasteIntelligence | undefined = body.tasteIntelligence || undefined;

    // Load authoritative server-side watched history & taste signals for authenticated users
    // so ALL watched/rated/Letterboxd/journal/tracker records are strictly excluded.
    try {
      const supabase = await createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError && authError.name !== "AuthSessionMissingError") throw authError;
      if ("accountId" in body && body.accountId !== (user?.id ?? null)) {
        return NextResponse.json({ error: "Your session changed. Please retry." }, { status: 409, headers: PRIVATE_NO_STORE_HEADERS });
      }

      const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
      const rl = await checkDurableRateLimit(
        supabase,
        user ? `fmt:u:${user.id}` : `fmt:ip:${clientIp}`,
        30,
        60_000
      );
      if (!rl.allowed) {
        return NextResponse.json(
          { error: "Discovery rate limit reached. Please wait a moment." },
          { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, "Retry-After": String(rl.retryAfterSec) } }
        );
      }

      if (user) {
        const [ctx, tasteRes, choicesRes, profileRes, seasonRatingsRes] = await Promise.all([
          loadUserTasteContext(supabase, user.id, { enrichMetadataLimit: 12, requireViewingHistory: true }),
          supabase
            .from("user_taste_profiles")
            .select("top_genres, favorite_themes, disliked_themes")
            .eq("user_id", user.id)
            .maybeSingle(),
          supabase
            .from("this_or_that_choices")
            .select("category, media_type")
            .eq("user_id", user.id)
            .eq("media_type", filters.mediaType)
            .order("chosen_at", { ascending: false })
            .limit(30),
          supabase
            .from("profiles")
            .select("favorite_movie_ids, favorite_tv_ids")
            .eq("id", user.id)
            .maybeSingle(),
          filters.mediaType === "tv"
            ? supabase
                .from("user_season_ratings")
                .select("tv_tmdb_id, rating")
                .eq("user_id", user.id)
                .gte("rating", 4.5)
                .limit(10)
            : Promise.resolve({ data: [] }),
        ]);

        accountExclusion = ctx.exclusionEngine;
        const watchedItems = ctx.libraryItems.filter((i) => i.isWatched);
        viewingHistory.watchedMediaIds = Array.from(
          new Set([
            ...(viewingHistory.watchedMediaIds || []),
            ...watchedItems.filter((i) => !i.tmdbId).map((i) => i.mediaId),
            ...watchedItems
              .filter((i) => i.mediaType === filters.mediaType && i.tmdbId)
              .map((i) => `tmdb-${i.mediaType}-${i.tmdbId}`),
          ])
        );
        viewingHistory.letterboxdWatched = [
          ...(viewingHistory.letterboxdWatched || []),
          ...watchedItems
            .filter((i) => i.title && i.title !== i.mediaId)
            .map((i) => ({
              title: i.title,
              year: i.releaseYear,
              tmdbId: i.tmdbId,
              mediaType: i.mediaType,
            })),
        ];

        const choiceCategories = Array.from(
          new Set((choicesRes.data || []).map((c) => c.category).filter(Boolean))
        );
        const dbGenres = Array.isArray(tasteRes.data?.top_genres)
          ? (tasteRes.data!.top_genres as { name?: string }[])
              .map((g) => (typeof g === "string" ? g : g?.name))
              .filter(Boolean) as string[]
          : [];
        const dnaGenres = ctx.tasteDna.genreDistribution
          .slice(0, 4)
          .map((g) => g.genre);

        const evidenceTitles = watchedItems
          .filter((i) => i.mediaType === filters.mediaType && (i.rating || 0) >= 4.5 && i.title !== i.mediaId)
          .sort((a, b) => (b.rating || 0) - (a.rating || 0))
          .slice(0, 5)
          .map((i) => i.title);

        const favIds =
          filters.mediaType === "tv"
            ? ((profileRes.data?.favorite_tv_ids as string[]) || [])
            : ((profileRes.data?.favorite_movie_ids as string[]) || []);
        const favAnchorItemsRaw = await Promise.all(
          favIds.map(async (fid) => {
            const id = String(fid);
            if (inferMediaTypeFromId(id, filters.mediaType) !== filters.mediaType) return null;
            const match = ctx.libraryItems.find((w) => w.mediaId === id && w.mediaType === filters.mediaType && w.tmdbId);
            const num = match?.tmdbId || parseTmdbNumericId(id);
            if (!num) return null;
            let resolvedTitle = match?.title && !match.title.startsWith("tmdb-") ? match.title : "";
            if (!resolvedTitle) {
              try {
                if (filters.mediaType === "tv") {
                  const det = await MediaDataService.getTVDetails(String(num), false);
                  resolvedTitle = det?.show?.title || "";
                } else {
                  const det = await MediaDataService.getMovieDetails(String(num));
                  resolvedTitle = det?.movie?.title || "";
                }
              } catch {
                resolvedTitle = "";
              }
            }
            if (!resolvedTitle) return null;
            return {
              id: `tmdb-${filters.mediaType}-${num}`,
              tmdbId: num,
              title: resolvedTitle,
              type: filters.mediaType,
            };
          })
        );
        const favAnchorItems = favAnchorItemsRaw.filter(
          (x): x is { id: string; tmdbId: number; title: string; type: "movie" | "tv" } => Boolean(x)
        );

        const seasonAnchorsRaw = await Promise.all(
          (seasonRatingsRes.data || []).map(async (sr: { tv_tmdb_id: number }) => {
            const knownTitle = ctx.libraryItems.find(
              (w) => w.mediaType === "tv" && w.tmdbId === sr.tv_tmdb_id && w.title !== w.mediaId
            )?.title;
            let resolvedTitle = knownTitle || "";
            if (!resolvedTitle) {
              try {
                const det = await MediaDataService.getTVDetails(String(sr.tv_tmdb_id), false);
                resolvedTitle = det?.show?.title || "";
              } catch {
                resolvedTitle = "";
              }
            }
            if (!resolvedTitle) return null;
            return {
              id: `tmdb-tv-${sr.tv_tmdb_id}`,
              tmdbId: sr.tv_tmdb_id,
              title: resolvedTitle,
              type: "tv" as const,
            };
          })
        );
        const seasonAnchors = seasonAnchorsRaw.filter(
          (x): x is { id: string; tmdbId: number; title: string; type: "tv" } => Boolean(x)
        );

        const ratedAnchors = watchedItems
          .filter((i) => i.mediaType === filters.mediaType && i.tmdbId && (i.rating || 0) >= 4.5)
          .sort((a, b) => (b.rating || 0) - (a.rating || 0))
          .map((i) => ({
            id: i.mediaId,
            tmdbId: i.tmdbId!,
            title: i.title,
            type: i.mediaType,
          }));

        const seenAnchorIds = new Set<number>();
        const allCandidateAnchors = [...favAnchorItems, ...seasonAnchors, ...ratedAnchors].filter((a) => {
          if (!a.tmdbId || seenAnchorIds.has(a.tmdbId)) return false;
          seenAnchorIds.add(a.tmdbId);
          return true;
        });
        // Rotate secondary anchors by page/day seed so large 400+ libraries explore beyond the same 4 titles
        const rotationOffset = allCandidateAnchors.length > 6 ? ((filters.page || 1) - 1) * 2 : 0;
        const autoAnchors = [
          ...allCandidateAnchors.slice(0, 2),
          ...allCandidateAnchors.slice(2 + (rotationOffset % Math.max(1, allCandidateAnchors.length - 2))),
          ...allCandidateAnchors.slice(2),
        ]
          .filter((a, idx, arr) => arr.findIndex((x) => x.tmdbId === a.tmdbId) === idx)
          .slice(0, 6);

        const highRatedSameType = watchedItems.filter(
          (i) => i.mediaType === filters.mediaType && (i.rating || 0) >= 4.0
        );
        const countTop = (values: Array<string | undefined>, limit = 3): string[] => {
          const freq = new Map<string, number>();
          for (const v of values) {
            if (!v) continue;
            freq.set(v, (freq.get(v) || 0) + 1);
          }
          return Array.from(freq.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, limit)
            .map(([k]) => k);
        };

        const prefCountries = countTop(highRatedSameType.map((i) => i.country), 3);
        const prefLanguages = countTop(highRatedSameType.map((i) => i.language), 3);
        const favDirectors = countTop(highRatedSameType.flatMap((i) => i.directors || []), 5);

        const sameTypeHighRated = watchedItems.filter(
          (i) => i.mediaType === filters.mediaType && (i.rating || 0) >= 4.0
        );
        const sameTypeGenres = countTop(
          sameTypeHighRated.flatMap((i) => i.genres || []),
          5
        );
        const sameTypeDislikedGenres = countTop(
          watchedItems
            .filter(
              (i) =>
                i.mediaType === filters.mediaType &&
                typeof i.rating === "number" &&
                i.rating > 0 &&
                i.rating <= 2.0
            )
            .flatMap((i) => i.genres || []),
          4
        );

        // Extract thematic & storytelling signals from high-rated titles' synopses & reviews
        const inferredThemes = new Set<string>();
        const inferredTraits = new Set<string>();
        const THEME_MATCHERS: Array<[RegExp, string]> = [
          [/\b(revenge|vengeance|retaliat|aveng)/i, "Revenge"],
          [/\b(psycholog|obsession|paranoia|delusion|insomnia|split|identity|trauma)/i, "Psychological tension"],
          [/\b(corrupt|morally|antihero|cartel|criminal|betray|crime|mob|gangster)/i, "Moral ambiguity"],
          [/\b(secret|hidden|conspiracy|truth|mystery|unravel|disappear)/i, "Dark secrets"],
          [/\b(tragic|grief|loss|heartbreak|forbidden|doomed)/i, "Tragic romance"],
          [/\b(twist|shocking|unpredictable|deception|con)/i, "Unpredictable revelations"],
        ];
        for (const item of highRatedSameType.slice(0, 40)) {
          const corpus = `${item.overview || ""} ${item.reviewText || ""}`;
          if (!corpus.trim()) continue;
          for (const [rx, label] of THEME_MATCHERS) {
            if (rx.test(corpus)) inferredThemes.add(label);
          }
          if (/\b(character|study|slow|quiet|brooding|intimate)\b/i.test(corpus)) {
            inferredTraits.add("Character-driven");
          }
          if (/\b(twist|shocking|revelation|non-linear|unreliable)\b/i.test(corpus)) {
            inferredTraits.add("Plot twists");
          }
        }

        tasteIntelligence = {
          ...(tasteIntelligence || {}),
          primaryGenres: Array.from(
            new Set([
              ...sameTypeGenres,
              ...(sameTypeGenres.length < 3 ? dnaGenres : []),
              ...(tasteIntelligence?.primaryGenres || []),
              ...dbGenres,
              ...choiceCategories,
            ])
          ).slice(0, 6),
          secondaryGenres: tasteIntelligence?.secondaryGenres || [],
          avoidedGenres: Array.from(
            new Set([
              ...sameTypeDislikedGenres,
              ...(tasteIntelligence?.avoidedGenres || []),
              ...(ctx.tasteDna.dislikedGenres || []),
            ])
          ),
          favoriteThemes: Array.from(
            new Set([
              ...(tasteIntelligence?.favoriteThemes || []),
              ...((tasteRes.data?.favorite_themes as string[]) || []),
              ...Array.from(inferredThemes),
            ])
          ).slice(0, 8),
          preferredStorytellingTraits: Array.from(
            new Set([
              ...(tasteIntelligence?.preferredStorytellingTraits || []),
              ...Array.from(inferredTraits),
            ])
          ).slice(0, 6),
          avoidedTropes: tasteIntelligence?.avoidedTropes || [],
          preferredCountries: prefCountries,
          preferredLanguages: prefLanguages,
          favoriteDirectors: favDirectors,
          evidenceTitles,
          evidenceStrength: ctx.tasteDna.evidence.level,
          tasteAnchors:
            tasteIntelligence?.tasteAnchors && tasteIntelligence.tasteAnchors.length > 0
              ? tasteIntelligence.tasteAnchors
              : autoAnchors,
        };
      }
    } catch {
      return NextResponse.json({ error: "Viewing history is temporarily unavailable. Please retry." }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });
    }

    const response = await FindMyTypeEngine.execute(filters, viewingHistory, tasteIntelligence, accountExclusion);

    return NextResponse.json(response, { headers: PRIVATE_NO_STORE_HEADERS });
  } catch (err: unknown) {
    if (err instanceof RecommendationCatalogueUnavailable) {
      return NextResponse.json({ error: "The media catalogue is temporarily unavailable. Please retry." }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });
    }
    console.error("Find My Type Engine Error:", err);
    return NextResponse.json({ error: "Unable to load recommendations." }, { status: 500, headers: PRIVATE_NO_STORE_HEADERS });
  }
}
