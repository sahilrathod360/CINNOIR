import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MediaDataService } from "@/services/tmdb";
import { aiService, GeminiProvider, GroqProvider, UnifiedAIService } from "@/services/aiProvider";
import { MediaItem, MediaType } from "@/types";
import { z } from "zod";

const ChatRequestSchema = z.object({
  message: z.string().min(1).max(2000),
  conversationId: z.string().uuid().optional().nullable(),
  mediaType: z.enum(["all", "movie", "tv"]).optional().default("all"),
  provider: z.enum(["auto", "gemini", "groq"]).optional().default("auto"),
  includeWatched: z.boolean().optional().default(false),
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
    /\b(suggest|recommend|recommendations?|what should i watch|find me|give me|show me|looking for|movies? like|shows? like|series like|similar to|something as|haven't watched|unwatched|to watch tonight|pick a movie|pick a show)\b/i.test(
      lower
    );
  if (explicitRec) return true;

  const conversationalOnly =
    /\b(explain|ending of|meaning of|compare|versus|\bvs\b|who directed|who starred|who plays|tell me about|what is my taste|analyze my taste|my taste|why did|how did|worth watching|filmography|difference between)\b/i.test(
      lower
    );
  if (conversationalOnly) return false;

  // Short genre/language requests like "Korean crime thriller"
  const hasCinemaFilter =
    /\b(thriller|crime|horror|sci-fi|drama|mystery|noir|comedy|action|romance|korean|japanese|french|spanish|indian|hindi|90s|80s)\b/i.test(
      lower
    );
  return hasCinemaFilter && lower.split(/\s+/).length <= 12;
}

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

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

    const { message, conversationId, mediaType, provider, includeWatched, history } = parsed.data;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    // 1. Gather authenticated user's complete CINNOIR taste & watched history
    const watchedIds = new Set<string>();
    const watchedTmdbIds = new Set<number>();
    const favoriteTitles: string[] = [];
    const dislikedTitles: string[] = [];
    const watchlistTitles: string[] = [];
    const genreFrequency = new Map<string, number>();
    let reviewCount = 0;

    if (user) {
      const [ratingsRes, libraryRes, watchlistRes, trackedShowsRes, trackedMoviesRes, reviewsRes] =
        await Promise.all([
          supabase.from("user_ratings").select("media_id, rating").eq("user_id", user.id),
          supabase
            .from("user_library_items")
            .select("media_id, tmdb_id, title, rating, is_watched, genres")
            .eq("user_id", user.id),
          supabase.from("watchlist_items").select("media_id, status").eq("user_id", user.id),
          supabase.from("tracked_shows").select("media_id").eq("user_id", user.id),
          supabase.from("tracked_movies").select("media_id, is_watched").eq("user_id", user.id),
          supabase.from("reviews").select("media_id, rating").eq("user_id", user.id),
        ]);

      (ratingsRes.data || []).forEach((r) => {
        watchedIds.add(r.media_id);
        const num = Number(String(r.media_id).replace(/\D+/g, ""));
        if (num) watchedTmdbIds.add(num);
      });

      (libraryRes.data || []).forEach((item) => {
        if (item.is_watched || (item.rating && Number(item.rating) > 0)) {
          watchedIds.add(item.media_id);
          if (item.tmdb_id) watchedTmdbIds.add(item.tmdb_id);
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
          watchedIds.add(w.media_id);
          const num = Number(String(w.media_id).replace(/\D+/g, ""));
          if (num) watchedTmdbIds.add(num);
        } else {
          watchlistTitles.push(w.media_id);
        }
      });

      (trackedShowsRes.data || []).forEach((s) => {
        watchedIds.add(s.media_id);
        const num = Number(String(s.media_id).replace(/\D+/g, ""));
        if (num) watchedTmdbIds.add(num);
      });

      (trackedMoviesRes.data || []).forEach((m) => {
        if (m.is_watched) {
          watchedIds.add(m.media_id);
          const num = Number(String(m.media_id).replace(/\D+/g, ""));
          if (num) watchedTmdbIds.add(num);
        }
      });

      (reviewsRes.data || []).forEach((rev) => {
        reviewCount++;
        watchedIds.add(rev.media_id);
        const num = Number(String(rev.media_id).replace(/\D+/g, ""));
        if (num) watchedTmdbIds.add(num);
      });
    }

    const topGenres = Array.from(genreFrequency.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([g]) => g);

    // 2. Select AI Provider based on user choice
    let activeService = aiService;
    if (provider === "gemini") {
      activeService = new UnifiedAIService(new GeminiProvider(), new GroqProvider());
    } else if (provider === "groq") {
      activeService = new UnifiedAIService(new GroqProvider(), new GeminiProvider());
    }

    const userTasteContext = user
      ? `Authenticated user CINNOIR profile:
- Watched/Logged titles count: ${watchedIds.size}
- Written reviews count: ${reviewCount}
- Watchlist items count: ${watchlistTitles.length}
- Top loved genres: ${topGenres.length > 0 ? topGenres.join(", ") : "Not yet established"}
- High-rated favorites (4★+): ${favoriteTitles.length > 0 ? favoriteTitles.slice(0, 8).join(", ") : "None recorded yet"}
- Lower-rated titles (≤2★): ${dislikedTitles.length > 0 ? dislikedTitles.slice(0, 5).join(", ") : "None recorded"}`
      : "User is currently browsing as a guest (not signed in).";

    const wantsRecommendations = isRecommendationIntent(message);
    let recommendations: MediaItem[] = [];
    let assistantReply = "";
    let respondingProvider: "gemini" | "groq" | "deterministic" =
      provider === "groq" ? "groq" : "gemini";

    if (wantsRecommendations) {
      // 3A. Recommendation Pipeline with multi-page + fallback relaxation
      const targetType: MediaType =
        mediaType === "tv"
          ? "tv"
          : mediaType === "movie"
          ? "movie"
          : /\b(tv|show|series|season|episode)\b/i.test(message)
          ? "tv"
          : "movie";

      const intent = await activeService.parseQuery(message, targetType);
      respondingProvider = intent.providerName;

      const explicitHiddenGem = /\b(hidden gem|underrated|obscure|lesser[- ]known)\b/i.test(message);
      const primaryCategory = explicitHiddenGem ? "hidden_gems" : "all";

      const filterUniqueUnwatched = (list: MediaItem[]) => {
        const seen = new Set<string>();
        return list.filter((item) => {
          if (item.type !== intent.interpretedMediaType) return false;
          if (seen.has(item.id)) return false;
          seen.add(item.id);
          if (!includeWatched) {
            if (watchedIds.has(item.id) || (item.tmdbId && watchedTmdbIds.has(item.tmdbId))) {
              return false;
            }
          }
          return Boolean(item.posterUrl);
        });
      };

      // Query page 1 & page 2 concurrently for primary genre
      const [p1, p2] = await Promise.all([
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
      ]);

      let candidates: MediaItem[] = [...(p1?.results || []), ...(p2?.results || [])];

      // Also check secondary genre if multiple genres detected (e.g., Crime + Thriller)
      if (intent.primaryGenreIds.length > 1) {
        const secondary = await MediaDataService.getDiscoverCategory("all", intent.interpretedMediaType, 1, {
          genreId: intent.primaryGenreIds[1],
          language: intent.languageCode,
          minRating: 6.8,
        });
        candidates = [...candidates, ...(secondary?.results || [])];
      }

      // Check reference title (e.g. "like Oldboy" or "after Parasite")
      const titleRefMatch = message.match(
        /(?:like|after|similar to|as intense as)\s+([A-Za-z0-9\s:'-]{2,40})/i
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

      let filtered = filterUniqueUnwatched(candidates);

      // Relax constraints if too few results (e.g., lower minRating or drop hidden_gems)
      if (filtered.length < 4) {
        const relaxed = await MediaDataService.getDiscoverCategory("all", intent.interpretedMediaType, 1, {
          genreId: intent.primaryGenreIds[0],
          language: intent.languageCode,
          minRating: 6.0,
        });
        filtered = filterUniqueUnwatched([...candidates, ...(relaxed?.results || [])]);
      }

      if (filtered.length === 0 && intent.languageCode) {
        const langOnly = await MediaDataService.getDiscoverCategory("all", intent.interpretedMediaType, 1, {
          language: intent.languageCode,
          minRating: 6.5,
        });
        filtered = filterUniqueUnwatched(langOnly?.results || []);
      }

      recommendations = filtered.slice(0, 6);

      if (recommendations.length > 0) {
        const candidateSummary = recommendations
          .map(
            (r, idx) =>
              `${idx + 1}. "${r.title}" (${r.releaseYear}, ${r.type.toUpperCase()}, TMDB ${r.communityRating}/10, Genres: ${r.genres.join(", ")}) — ${r.synopsis.slice(0, 150)}`
          )
          .join("\n");

        const recPrompt = `You are CINNOIR AI, an eloquent cinema curator.
${userTasteContext}

STRICT RULES:
- Only recommend or reference the verified TMDB candidates listed below. NEVER invent titles, years, cast, or ratings.
- Mention why the top 2-3 picks fit the user's request and taste profile.
- ${!includeWatched && watchedIds.size > 0 ? `Confirm that ${watchedIds.size} watched titles from their CINNOIR archive were excluded.` : ""}
- Keep the response concise (2-3 short paragraphs, markdown bold for titles).

Verified Unwatched TMDB Candidates:
${candidateSummary}`;

        const chatRes = await activeService.chat(recPrompt, history, message);
        if (chatRes) {
          assistantReply = chatRes.text;
          respondingProvider = chatRes.providerName;
        } else {
          const firstReason = await activeService.explainRecommendation(
            recommendations[0],
            intent.themes,
            intent.storytellingPreferences,
            message
          );
          respondingProvider = firstReason.providerName;
          assistantReply = `${
            favoriteTitles.length > 0
              ? `Based on your ratings for ${favoriteTitles.slice(0, 3).join(", ")}, `
              : ""
          }${intent.explanation}${
            !includeWatched && watchedIds.size > 0
              ? ` Filtered out ${watchedIds.size} watched titles from your archive.`
              : ""
          }\n\n**Top Pick — ${recommendations[0].title} (${recommendations[0].releaseYear}):** ${firstReason.whyItMatches}`;
        }
      } else {
        // Zero TMDB matches even after relaxation — explain clearly & offer broader options conversationally
        const emptyPrompt = `You are CINNOIR AI. We searched TMDB for "${message}" (excluding ${watchedIds.size} watched titles) and found no exact matches under those strict filters. Politely explain this limitation and suggest 2-3 ways the user can broaden their filters (e.g., relaxing language, switching Movie/TV, or enabling Include Watched). Keep it concise.`;
        const chatRes = await activeService.chat(emptyPrompt, history, message);
        if (chatRes) {
          assistantReply = chatRes.text;
          respondingProvider = chatRes.providerName;
        } else {
          assistantReply =
            "TMDB didn't return any unwatched matches for that exact filter combination. Try broadening the language or genre, or toggle **Include Watched** if you're open to rewatches.";
        }
      }
    } else {
      // 3B. General Conversational Cinema Q&A (actors, directors, explanations, comparisons, taste analysis, follow-ups)
      const tmdbContextSearch = await MediaDataService.universalSearch(message.slice(0, 60), "all", 1);
      const tmdbFacts = [
        ...tmdbContextSearch.results.slice(0, 3).map(
          (m) => `Title: "${m.title}" (${m.releaseYear}, ${m.type}, ${m.communityRating}/10, Dir: ${m.director || "N/A"}) — ${m.synopsis.slice(0, 140)}`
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
- Never fabricate obscure release dates, box office numbers, or fake CINNOIR ratings.
- If the user asks about their taste or ratings, rely strictly on the CINNOIR profile above.
- Keep responses well-structured, insightful, and concise.`;

      const chatRes = await activeService.chat(convPrompt, history, message);
      if (chatRes) {
        assistantReply = chatRes.text;
        respondingProvider = chatRes.providerName;
      } else {
        respondingProvider = "deterministic";
        assistantReply =
          favoriteTitles.length > 0
            ? `Based on your CINNOIR archive (${watchedIds.size} logged titles, top genres: ${
                topGenres.join(", ") || "various"
              }, favorites including ${favoriteTitles.slice(0, 4).join(", ")}), our live AI providers are momentarily busy. Try again in a moment or switch provider between Gemini and Groq above.`
            : "Live AI providers are momentarily unavailable. Please try again in a moment or switch between Gemini and Groq in the selector above.";
      }
    }

    // 4. Persist to Supabase if authenticated & tables exist (non-blocking)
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
        // Tables pending migration; live chat still responds cleanly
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
