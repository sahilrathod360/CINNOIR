import { mediaMatchKey } from "@/lib/mediaIdentity";
import { createHistoryReader } from "@/lib/supabase/historyReader";
import { compilePlotFilter } from "@/services/plotFilter";
import { WatchedExclusionEngine } from "@/services/watchedExclusion";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/api-headers";
import { checkDurableRateLimit } from "@/lib/rateLimit";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MediaDataService, TMDB_GENRES_MAP } from "@/services/tmdb";
import { aiService, GeminiProvider, GroqProvider, UnifiedAIService } from "@/services/aiProvider";
import { MediaItem, MediaType } from "@/types";
import { z } from "zod";

const ChatRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  conversationId: z.string().uuid().optional().nullable(),
  mediaType: z.enum(["all", "movie", "tv"]).optional().default("all"),
  provider: z.enum(["auto", "gemini", "groq"]).optional().default("auto"),
  includeWatched: z.boolean().optional().default(false),
  excludeIds: z.array(z.string()).optional().default([]),
  feedbackAction: z.enum(["watched", "not_interested"]).optional(),
  feedbackMediaId: z.string().optional(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string(),
      })
    )
    .optional()
    .default([]),
});

function isRecommendationIntent(message: string): boolean {
  const lower = message.toLowerCase();
  const explicitRec =
    /\b(suggest|recommend|recommendations?|what should i watch|find me|give me|show me|looking for|movies? like|shows? like|series like|similar to|something like|something as|underrated|hidden gem|haven't watched|unwatched|to watch tonight|pick a movie|pick a show|refresh picks|more like)\b/i.test(
      lower
    );
  if (explicitRec) return true;

  const conversationalOnly =
    /\b(explain|ending of|meaning of|compare|versus|\bvs\b|who directed|who starred|who plays|tell me about|what is my taste|analyze my taste|my taste|why did|how did|worth watching|filmography|difference between)\b/i.test(
      lower
    );
  if (conversationalOnly) return false;

  const hasCinemaFilter =
    /\b(thriller|crime|horror|sci-fi|drama|mystery|noir|comedy|action|romance|korean|japanese|french|spanish|indian|hindi|90s|80s|mind-bending|shocking ending|series|miniseries|slow burn)\b/i.test(
      lower
    );
  return hasCinemaFilter && lower.split(/\s+/).length <= 14;
}

function tmdbRatingText(item: MediaItem) {
  return item.tmdbVoteAverage && item.tmdbVoteAverage > 0 ? `${item.tmdbVoteAverage}/10` : "rating unavailable";
}

function deterministicRankCandidates(
  candidates: MediaItem[],
  requestedGenreIds: number[],
  userTopGenres: string[],
  preferLessViolent: boolean
): MediaItem[] {
  const topGenreLower = new Set(userTopGenres.map((g) => g.toLowerCase()));
  return [...candidates].sort((a, b) => {
    const score = (item: MediaItem) => {
      let s = (item.communityRating || 0) * 4;
      s += Math.min((item.tmdbVoteCount || 0) / 1000, 8);
      for (const g of item.genres || []) {
        if (topGenreLower.has(g.toLowerCase())) s += 8;
        if (preferLessViolent && (g.toLowerCase() === "horror" || g.toLowerCase() === "war")) {
          s -= 15;
        }
      }
      if (requestedGenreIds.length > 0) {
        s += requestedGenreIds.filter(id => item.genres.includes(TMDB_GENRES_MAP[id])).length * 6;
      }
      return s;
    };
    return score(b) - score(a);
  });
}

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError && authError.name !== "AuthSessionMissingError") {
      return NextResponse.json({ error: "Your session could not be verified." }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });
    }

    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
    const rl = await checkDurableRateLimit(
      supabase,
      user ? `ai-chat:u:${user.id}` : `ai-chat:ip:${clientIp}`,
      20,
      60_000
    );
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "AI Chat rate limit reached. Please wait a moment." },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    if (!user) {
      return NextResponse.json({ conversations: [], messages: [], authenticated: false });
    }

    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get("conversationId");

    const { data: conversations, error: convErr } = await supabase
      .from("ai_conversations")
      .select("id, title, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(15);

    if (convErr) {
      return NextResponse.json({ conversations: [], messages: [], authenticated: true });
    }

    let messages: unknown[] = [];
    if (conversationId) {
      const { data: msgData } = await supabase
        .from("ai_messages")
        .select("id, role, content, recommendations, provider, created_at")
        .eq("conversation_id", conversationId)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });
      messages = msgData || [];
    }

    return NextResponse.json({
      authenticated: true,
      conversations: conversations || [],
      messages,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to load AI conversations";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const conversationId = searchParams.get("conversationId");
    if (!conversationId) {
      return NextResponse.json({ error: "conversationId is required" }, { status: 400 });
    }

    const { error } = await supabase
      .from("ai_conversations")
      .delete()
      .eq("id", conversationId)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to delete conversation";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ChatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid chat request" },
        { status: 400 }
      );
    }

    const {
      message,
      conversationId,
      mediaType,
      provider,
      includeWatched,
      excludeIds,
      feedbackAction,
      feedbackMediaId,
      history,
    } = parsed.data;

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError && authError.name !== "AuthSessionMissingError") {
      return NextResponse.json({ error: "Your session could not be verified." }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });
    }

    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anon";
    const rl = await checkDurableRateLimit(
      supabase,
      user ? `ai-chat:u:${user.id}` : `ai-chat:ip:${clientIp}`,
      20,
      60_000
    );
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "AI Chat rate limit reached. Please wait a moment." },
        { status: 429, headers: { ...PRIVATE_NO_STORE_HEADERS, "Retry-After": String(rl.retryAfterSec) } }
      );
    }

    // Persist user feedback ("watched" or "not_interested") cleanly into user_settings.preferences
    if (user && feedbackAction && feedbackMediaId) {
      try {
        const { data: existingSettings } = await supabase
          .from("user_settings")
          .select("preferences")
          .eq("user_id", user.id)
          .maybeSingle();

        const prefs = (existingSettings?.preferences as Record<string, unknown>) || {};
        const key = feedbackAction === "watched" ? "aiWatchedIds" : "aiNotInterestedIds";
        const prevArr = Array.isArray(prefs[key]) ? (prefs[key] as string[]) : [];
        const nextArr = Array.from(new Set([...prevArr, feedbackMediaId])).slice(-200);

        await supabase
          .from("user_settings")
          .upsert(
            {
              user_id: user.id,
              preferences: { ...prefs, [key]: nextArr },
            },
            { onConflict: "user_id" }
          );
      } catch {
        // Non-blocking feedback persistence
      }
      if (message === "__feedback__") {
        return NextResponse.json({ success: true, recorded: feedbackAction, mediaId: feedbackMediaId });
      }
    }

    // 1. Gather authenticated user's complete CINNOIR taste, watched history & AI feedback
    const watchedIds = new Set<string>();
    const unmatchedImports = new WatchedExclusionEngine();
    const notInterestedIds = new Set<string>();
    const sessionExcludedIds = new Set(excludeIds.map((id) => mediaMatchKey(id)));
    const wantsRecommendations = isRecommendationIntent(message);
    const favoriteTitles: string[] = [];
    const dislikedTitles: string[] = [];
    const watchlistTitles: string[] = [];
    const pairwiseCategories: string[] = [];
    let tasteArchetype = "";
    const genreFrequency = new Map<string, number>();
    let reviewCount = 0;

    if (user) {
      const read = createHistoryReader(supabase, user.id, wantsRecommendations && !includeWatched);
      const [
        ratingsRes,
        libraryRes,
        watchlistRes,
        trackedShowsRes,
        trackedMoviesRes,
        reviewsRes, journalRes, episodesRes, seasonsRes,
        settingsRes,
        prevMsgsRes,
        tasteProfileRes,
        thisOrThatRes,
      ] = await Promise.all([
        read("user_ratings", "media_id, rating", ["media_id"]),
        read("user_library_items", "media_id, media_type, tmdb_id, title, release_year, rating, is_watched, watched_date, genres"),
        read("watchlist_items", "media_id, status"),
        read("tracked_shows", "media_id"),
        read("tracked_movies", "media_id, is_watched"),
        read("reviews", "media_id, rating"),
        read("cinema_journal_entries", "media_id"),
        read("tracked_episodes", "media_id"),
        read("user_season_ratings", "tv_tmdb_id, rating, is_watched, watched_date", ["tv_tmdb_id", "season_number"]),
        supabase.from("user_settings").select("preferences").eq("user_id", user.id).maybeSingle(),
        conversationId
          ? supabase
              .from("ai_messages")
              .select("recommendations")
              .eq("conversation_id", conversationId)
              .eq("user_id", user.id)
          : Promise.resolve({ data: [] }),
        supabase
          .from("user_taste_profiles")
          .select("archetype, favorite_themes")
          .eq("user_id", user.id)
          .maybeSingle(),
        supabase
          .from("this_or_that_choices")
          .select("category, media_type")
          .eq("user_id", user.id)
          .order("chosen_at", { ascending: false })
          .limit(25),
      ]);

      if (wantsRecommendations && !includeWatched && [
        ratingsRes, libraryRes, watchlistRes, trackedShowsRes, trackedMoviesRes, reviewsRes, settingsRes, journalRes, episodesRes, seasonsRes,
      ].some(({ error }) => Boolean(error))) {
        return NextResponse.json({ error: "Viewing history is temporarily unavailable." }, { status: 503, headers: PRIVATE_NO_STORE_HEADERS });
      }
      for (const row of journalRes.data) watchedIds.add(mediaMatchKey(row.media_id));
      for (const row of episodesRes.data) watchedIds.add(mediaMatchKey(row.media_id, "tv"));
      for (const row of seasonsRes.data) {
        if (row.is_watched || row.watched_date || Number(row.rating) > 0) watchedIds.add(`tmdb-tv-${row.tv_tmdb_id}`);
      }

      if (tasteProfileRes.data?.archetype) {
        tasteArchetype = tasteProfileRes.data.archetype;
      }
      (thisOrThatRes.data || []).forEach((c) => {
        if (c.category && !pairwiseCategories.includes(c.category)) {
          pairwiseCategories.push(c.category);
          genreFrequency.set(c.category, (genreFrequency.get(c.category) || 0) + 1);
        }
      });

      (ratingsRes.data || []).forEach((r) => {
        if (Number(r.rating) > 0) watchedIds.add(mediaMatchKey(r.media_id));
      });

      (libraryRes.data || []).forEach((item) => {
        if (item.is_watched || item.watched_date || Number(item.rating) > 0) {
          watchedIds.add(mediaMatchKey(item.media_id, item.media_type, item.tmdb_id));
            if (!item.tmdb_id && item.title) {
              unmatchedImports.ingestHistory({ letterboxdWatched: [{
                title: item.title, year: item.release_year, mediaType: item.media_type,
              }] });
            }
        }
        if (item.rating && Number(item.rating) >= 4 && item.title) {
          favoriteTitles.push(item.title);
          if (Array.isArray(item.genres)) {
            item.genres.forEach((g: string) => genreFrequency.set(g, (genreFrequency.get(g) || 0) + 1));
          }
        } else if (item.rating && Number(item.rating) <= 2 && item.title) {
          dislikedTitles.push(item.title);
        }
      });

      (watchlistRes.data || []).forEach((w) => {
        if (w.status === "watched" || w.status === "completed") {
          watchedIds.add(mediaMatchKey(w.media_id));
        } else {
          watchlistTitles.push(w.media_id);
        }
      });

      (trackedShowsRes.data || []).forEach((s) => {
        watchedIds.add(mediaMatchKey(s.media_id, "tv"));
      });

      (trackedMoviesRes.data || []).forEach((m) => {
        if (m.is_watched) {
          watchedIds.add(mediaMatchKey(m.media_id, "movie"));
        }
      });

      (reviewsRes.data || []).forEach((rev) => {
        reviewCount++;
        watchedIds.add(mediaMatchKey(rev.media_id));
      });

      const prefs = (settingsRes.data?.preferences as Record<string, unknown>) || {};
      if (Array.isArray(prefs.aiWatchedIds)) {
        (prefs.aiWatchedIds as string[]).forEach((id) => watchedIds.add(mediaMatchKey(id)));
      }
      if (Array.isArray(prefs.aiNotInterestedIds)) {
        (prefs.aiNotInterestedIds as string[]).forEach((id) => notInterestedIds.add(mediaMatchKey(id)));
      }

      for (const m of (prevMsgsRes.data || []) as { recommendations?: { id?: string }[] }[]) {
        if (Array.isArray(m.recommendations)) {
          m.recommendations.forEach((r) => {
            if (r?.id) sessionExcludedIds.add(mediaMatchKey(r.id));
          });
        }
      }
    }

    const topGenres = Array.from(genreFrequency.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([g]) => g);

    // 2. Select AI Provider
    let activeService = aiService;
    if (provider === "gemini") {
      activeService = new UnifiedAIService(new GeminiProvider(), new GroqProvider());
    } else if (provider === "groq") {
      activeService = new UnifiedAIService(new GroqProvider(), new GeminiProvider());
    }

    const userTasteContext = user
      ? `Authenticated user CINNOIR profile:
- Taste Archetype: ${tasteArchetype || "Developing"}
- Watched/Logged titles count: ${watchedIds.size}
- Written reviews count: ${reviewCount}
- Watchlist items count: ${watchlistTitles.length}
- Top loved genres: ${topGenres.length > 0 ? topGenres.join(", ") : "Not yet established"}
- This-or-That pairwise comparison signals: ${pairwiseCategories.length > 0 ? pairwiseCategories.join(", ") : "None yet"}
- High-rated favorites (4★+): ${favoriteTitles.length > 0 ? favoriteTitles.slice(0, 8).join(", ") : "None recorded yet"}
- Lower-rated titles (≤2★): ${dislikedTitles.length > 0 ? dislikedTitles.slice(0, 5).join(", ") : "None recorded"}`
      : "User is currently browsing as a guest (not signed in).";

    let recommendations: MediaItem[] = [];
    let assistantReply = "";
    let respondingProvider: "gemini" | "groq" | "deterministic" =
      provider === "groq" ? "groq" : "gemini";

    if (wantsRecommendations) {
      // 3A. Retrieval-First Recommendation Pipeline
      const targetType: MediaType =
        mediaType === "tv"
          ? "tv"
          : mediaType === "movie"
          ? "movie"
          : /\b(tv|show|series|season|episode)\b/i.test(message)
          ? "tv"
          : "movie";

      const intent = await activeService.parseQuery(message, targetType);
      const negatedOrigin = /\b(?:not necessarily|doesn'?t have to be|need not be|outside)\s+(?:korean|japanese|indian|hindi|french|spanish|american|british)\b/i.test(message);
      if (negatedOrigin) {
        intent.languageCode = undefined;
        intent.countryCode = undefined;
      }
      const explicitHiddenGem = /\b(hidden gem|underrated|obscure|lesser[- ]known)\b/i.test(message);
      const preferLessViolent = /\b(less violent|not too violent|less gore|without gore|milder)\b/i.test(message);
      const wantsShortRuntime = intent.runtimePreference === "short" || /\b(under\s+(?:2|two)\s+hours?|under\s+120\s+min)\b/i.test(message);
      const asksDubbing = /\b(dubbed|dubbing|hindi audio|english audio)\b/i.test(message);
      const excludedGenreNames = new Set(
        (intent.excludedGenreIds || []).map((id) => TMDB_GENRES_MAP[id]).filter(Boolean)
      );
      const primaryCategory = explicitHiddenGem ? "hidden_gems" : "all";

      const plotFilter = compilePlotFilter(message);
      const filterCandidates = (list: MediaItem[]) => {
        const seen = new Set<string>();
        return list.filter((item) => {
          if (item.type !== intent.interpretedMediaType) return false;
          if (intent.languageCode && item.language.toLowerCase() !== intent.languageCode.toLowerCase()) return false;
          if (intent.countryCode && item.country && item.country.toUpperCase() !== intent.countryCode.toUpperCase()) return false;
          const yearMin = intent.yearMin ?? intent.yearRange?.min;
          const yearMax = intent.yearMax ?? intent.yearRange?.max;
          if (yearMin && (!item.releaseYear || item.releaseYear < yearMin)) return false;
          if (yearMax && (!item.releaseYear || item.releaseYear > yearMax)) return false;
          if (wantsShortRuntime && item.runtime && item.runtime > 120) return false;
          if (excludedGenreNames.size > 0 && item.genres.some((g) => excludedGenreNames.has(g))) return false;
          const key = mediaMatchKey(item.id, item.type, item.tmdbId);
          if (seen.has(key)) return false;
          seen.add(key);
          if (notInterestedIds.has(key) || notInterestedIds.has(item.id)) return false;
          if (sessionExcludedIds.has(key) || plotFilter(item.synopsis) === null) return false;
          if (!includeWatched) {
            if (watchedIds.has(key) || unmatchedImports.isWatched(item)) {
              return false;
            }
          }
          return Boolean(item.posterUrl);
        });
      };

      // Fetch pages 1, 2, 3 concurrently so repeated requests / refresh always find fresh candidates
      const [p1, p2, p3] = await Promise.all([
        MediaDataService.getDiscoverCategory(primaryCategory, intent.interpretedMediaType, 1, {
          genreId: intent.primaryGenreIds[0],
          language: intent.languageCode,
          minRating: 7.0,
        }),
        MediaDataService.getDiscoverCategory(primaryCategory, intent.interpretedMediaType, 2, {
          genreId: intent.primaryGenreIds[0],
          language: intent.languageCode,
          minRating: 7.0,
        }),
        MediaDataService.getDiscoverCategory(primaryCategory, intent.interpretedMediaType, 3, {
          genreId: intent.primaryGenreIds[0],
          language: intent.languageCode,
          minRating: 6.8,
        }),
      ]);

      let candidates: MediaItem[] = [
        ...(p1?.results || []),
        ...(p2?.results || []),
        ...(p3?.results || []),
      ];

      if (intent.primaryGenreIds.length > 1) {
        const secondary = await MediaDataService.getDiscoverCategory("all", intent.interpretedMediaType, 1, {
          genreId: intent.primaryGenreIds[1],
          language: intent.languageCode,
          minRating: 6.8,
        });
        candidates = [...candidates, ...(secondary?.results || [])];
      }

      const titleRefMatch = message.match(
        /(?:like|after|similar to|as intense as)\s+([A-Za-z0-9\s:'-]{2,40}?)(?:\s+but\b|\s+without\b|$)/i
      );
      if (titleRefMatch?.[1]) {
        const refSearch = await MediaDataService.search(titleRefMatch[1].trim(), intent.interpretedMediaType);
        const refItem = refSearch[0];
        if (refItem?.tmdbId) {
          const details =
            refItem.type === "tv"
              ? await MediaDataService.getTVDetails(String(refItem.tmdbId))
              : await MediaDataService.getMovieDetails(String(refItem.tmdbId));
          if (details?.related?.length) {
            candidates = [...details.related, ...candidates];
          }
        }
      }

      let filtered = filterCandidates(candidates);

      // Relax rating/hidden-gem filter if fewer than 4 fresh candidates
      if (filtered.length < 4) {
        const relaxed = await MediaDataService.getDiscoverCategory("all", intent.interpretedMediaType, 1, {
          genreId: intent.primaryGenreIds[0],
          language: intent.languageCode,
          minRating: 6.0,
        });
        filtered = filterCandidates([...candidates, ...(relaxed?.results || [])]);
      }

      const ranked = deterministicRankCandidates(
        filtered,
        intent.primaryGenreIds,
        topGenres,
        preferLessViolent
      );
      recommendations = ranked.slice(0, 6);

      if (recommendations.length > 0) {
        const candidateSummary = recommendations
          .map(
            (r, idx) =>
              `${idx + 1}. "${r.title}" (${r.releaseYear}, ${r.type.toUpperCase()}, TMDB ${tmdbRatingText(r)}, Genres: ${r.genres.join(", ")}) — ${r.synopsis.slice(0, 150)}`
          )
          .join("\n");

        const recPrompt = `You are CINNOIR AI, an eloquent cinema curator.
${userTasteContext}

STRICT RULES:
- Only recommend or reference the verified TMDB candidates listed below. NEVER invent titles, years, cast, or ratings.
- Clearly distinguish verified TMDB facts from your interpretive recommendation note.
- ${preferLessViolent ? "Do not guarantee low violence. These summaries do not verify graphic content." : ""}
- ${asksDubbing ? "Explicitly inform the user that CINNOIR cannot verify third-party dubbed audio tracks (only original language is verified in TMDB metadata)." : ""}
- ${!includeWatched && watchedIds.size > 0 ? `Do not claim a specific count of filtered titles.` : ""}
- Keep the response concise and complete (2-3 short paragraphs).

Verified TMDB Candidates:
${candidateSummary}`;

        const chatRes = await activeService.chat(recPrompt, history, message);
        if (!chatRes) {
          return NextResponse.json(
            {
              error:
                "Both Gemini and Groq AI providers are currently unavailable. Verified TMDB matches were found, but the AI curator could not generate an explanation. Please retry in a moment.",
              recommendations,
            },
            { status: 503 }
          );
        }
        assistantReply = chatRes.text;
        respondingProvider = chatRes.providerName;
      } else {
        const emptyPrompt = `You are CINNOIR AI. We searched TMDB for "${message}" (excluding ${watchedIds.size} watched titles) and found no matching titles under those exact constraints. Explain this limitation honestly and suggest 2-3 ways to broaden the filters. Do NOT invent any titles.`;
        const chatRes = await activeService.chat(emptyPrompt, history, message);
        if (!chatRes) {
          return NextResponse.json(
            {
              error:
                "No matching TMDB titles were found for those constraints, and both Gemini and Groq AI providers are currently unavailable.",
            },
            { status: 503 }
          );
        }
        assistantReply = chatRes.text;
        respondingProvider = chatRes.providerName;
      }
    } else {
      // 3B. Conversational Cinema Q&A
      const tmdbContextSearch = await MediaDataService.universalSearch(message.slice(0, 60), "all", 1);
      const tmdbFacts = [
        ...tmdbContextSearch.results.slice(0, 3).map(
          (m) => `Title: "${m.title}" (${m.releaseYear}, ${m.type}, TMDB ${tmdbRatingText(m)}, Dir: ${m.director || "N/A"}) — ${m.synopsis.slice(0, 140)}`
        ),
        ...tmdbContextSearch.people.slice(0, 2).map(
          (p) => `Person: ${p.name} (${p.knownForDepartment}; known for: ${p.knownForTitles.join(", ")})`
        ),
      ].join("\n");

      const convPrompt = `You are CINNOIR AI, a knowledgeable film & television companion.
Answer the user's question directly, thoughtfully, and accurately using conversation context.
${userTasteContext}
${tmdbFacts ? `\nVerified TMDB Reference Context:\n${tmdbFacts}` : ""}

Rules:
- Never fabricate release dates, box office numbers, or fake CINNOIR ratings.
- Clearly distinguish verified TMDB/archive facts from your critical interpretation.
- Keep responses concise (under 280 words) and complete.`;

      const chatRes = await activeService.chat(convPrompt, history, message);
      if (!chatRes) {
        return NextResponse.json(
          {
            error:
              "Both Gemini and Groq AI providers are currently unavailable. Please retry in a moment or switch provider above.",
          },
          { status: 503 }
        );
      }
      assistantReply = chatRes.text;
      respondingProvider = chatRes.providerName;
    }

    // 4. Persist to Supabase if authenticated (non-blocking)
    let activeConversationId = conversationId || null;
    if (user) {
      try {
        if (!activeConversationId) {
          const { data: newConv } = await supabase
            .from("ai_conversations")
            .insert({
              user_id: user.id,
              title: message.slice(0, 60),
            })
            .select("id")
            .single();
          if (newConv?.id) activeConversationId = newConv.id;
        } else {
          await supabase
            .from("ai_conversations")
            .update({ updated_at: new Date().toISOString() })
            .eq("id", activeConversationId)
            .eq("user_id", user.id);
        }

        if (activeConversationId) {
          await supabase.from("ai_messages").insert([
            {
              conversation_id: activeConversationId,
              user_id: user.id,
              role: "user",
              content: message,
              recommendations: [],
              provider: respondingProvider,
            },
            {
              conversation_id: activeConversationId,
              user_id: user.id,
              role: "assistant",
              content: assistantReply,
              recommendations: recommendations.map((r) => ({
                id: r.id,
                slug: r.slug,
                title: r.title,
                type: r.type,
                releaseYear: r.releaseYear,
                posterUrl: r.posterUrl,
                genres: r.genres,
                synopsis: r.synopsis,
                communityRating: r.communityRating,
              })),
              provider: respondingProvider,
            },
          ]);
        }
      } catch {
        // Non-blocking DB persistence
      }
    }

    return NextResponse.json({
      success: true,
      conversationId: activeConversationId,
      reply: assistantReply,
      provider: respondingProvider,
      recommendations,
      excludedCount: watchedIds.size,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "AI assistant encountered an error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
