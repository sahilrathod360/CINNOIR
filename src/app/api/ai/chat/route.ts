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
      // Gracefully handle unapplied migration
      return NextResponse.json({ conversations: [], messages: [], authenticated: true, migrationRequired: true });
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

    // 1. Gather real authenticated user taste & watched history from Supabase
    const watchedIds = new Set<string>();
    const watchedTmdbIds = new Set<number>();
    const favoriteTitles: string[] = [];
    const dislikedTitles: string[] = [];
    const genreFrequency = new Map<string, number>();

    if (user) {
      const [ratingsRes, libraryRes, watchlistRes, trackedShowsRes, trackedMoviesRes] = await Promise.all([
        supabase.from("user_ratings").select("media_id, rating").eq("user_id", user.id),
        supabase
          .from("user_library_items")
          .select("media_id, tmdb_id, title, rating, is_watched, genres")
          .eq("user_id", user.id),
        supabase.from("watchlist_items").select("media_id, status").eq("user_id", user.id),
        supabase.from("tracked_shows").select("media_id").eq("user_id", user.id),
        supabase.from("tracked_movies").select("media_id, is_watched").eq("user_id", user.id),
      ]);

      (ratingsRes.data || []).forEach((r) => {
        watchedIds.add(r.media_id);
        const num = Number(r.media_id.replace(/\D+/g, ""));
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
          const num = Number(w.media_id.replace(/\D+/g, ""));
          if (num) watchedTmdbIds.add(num);
        }
      });

      (trackedShowsRes.data || []).forEach((s) => {
        watchedIds.add(s.media_id);
      });

      (trackedMoviesRes.data || []).forEach((m) => {
        if (m.is_watched) watchedIds.add(m.media_id);
      });
    }

    const topGenres = Array.from(genreFrequency.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([g]) => g);

    // 2. Select AI Provider based on user choice
    let activeService = aiService;
    if (provider === "gemini") {
      activeService = new UnifiedAIService(new GeminiProvider(), new GroqProvider());
    } else if (provider === "groq") {
      activeService = new UnifiedAIService(new GroqProvider(), new GeminiProvider());
    }

    // 3. Interpret intent from user message
    const targetType: MediaType =
      mediaType === "tv"
        ? "tv"
        : mediaType === "movie"
        ? "movie"
        : /\b(tv|show|series|season|episode)\b/i.test(message)
        ? "tv"
        : "movie";

    const intent = await activeService.parseQuery(message, targetType);

    // 4. Query verified TMDB catalogue
    const discoverRes = await MediaDataService.getDiscoverCategory(
      intent.hiddenGemsPreference ? "hidden_gems" : "all",
      intent.interpretedMediaType,
      1,
      {
        genreId: intent.primaryGenreIds.length > 0 ? intent.primaryGenreIds[0] : undefined,
        language: intent.languageCode,
        minRating: 7.0,
      }
    );

    let candidates: MediaItem[] = discoverRes?.results || [];

    // Fallback search if user named a specific reference title (e.g. "like Oldboy" or "after Parasite")
    const titleRefMatch = message.match(/(?:like|after|similar to|as intense as)\s+([A-Za-z0-9\s:'-]{2,40})/i);
    if (titleRefMatch && titleRefMatch[1]) {
      const refQuery = titleRefMatch[1].trim();
      const refSearch = await MediaDataService.search(refQuery, intent.interpretedMediaType);
      if (refSearch.length > 0) {
        const refItem = refSearch[0];
        if (refItem.tmdbId) {
          if (refItem.type === "tv") {
            const details = await MediaDataService.getTVDetails(String(refItem.tmdbId));
            if (details?.related?.length) {
              candidates = [...details.related, ...candidates];
            }
          } else {
            const details = await MediaDataService.getMovieDetails(String(refItem.tmdbId));
            if (details?.related?.length) {
              candidates = [...details.related, ...candidates];
            }
          }
        }
      }
    }

    // 5. Strict watched exclusion & Movie/TV separation
    const seenIds = new Set<string>();
    const filteredCandidates = candidates.filter((item) => {
      if (item.type !== intent.interpretedMediaType) return false;
      if (seenIds.has(item.id)) return false;
      seenIds.add(item.id);
      if (!includeWatched) {
        if (watchedIds.has(item.id) || (item.tmdbId && watchedTmdbIds.has(item.tmdbId))) {
          return false;
        }
      }
      return Boolean(item.posterUrl);
    });

    const recommendations = filteredCandidates.slice(0, 6);

    // 6. Craft grounded conversational assistant reply
    const tasteNote =
      favoriteTitles.length > 0
        ? `Based on your high ratings for ${favoriteTitles.slice(0, 3).join(", ")}${
            topGenres.length > 0 ? ` and your affinity for ${topGenres.join(", ")}` : ""
          }, `
        : "";

    const exclusionNote =
      !includeWatched && watchedIds.size > 0
        ? ` I have filtered out all ${watchedIds.size} titles from your watched history.`
        : "";

    let assistantReply = `${tasteNote}${intent.explanation}${exclusionNote}`;
    if (recommendations.length > 0) {
      const firstReason = await activeService.explainRecommendation(
        recommendations[0],
        intent.themes,
        intent.storytellingPreferences,
        message
      );
      assistantReply += `\n\n**Top Pick — ${recommendations[0].title} (${recommendations[0].releaseYear}):** ${firstReason.whyItMatches}`;
    } else {
      assistantReply +=
        "\n\nNo unwatched TMDB matches were found for that exact combination. Try broadening your language or genre constraints.";
    }

    // Include conversation history awareness note if multi-turn
    if (history.length > 0 && /why|explain|taste/i.test(message) && favoriteTitles.length > 0) {
      assistantReply = `Looking at your actual CINNOIR rating archive (${favoriteTitles.slice(0, 4).join(", ")}), your strongest gravitational pull is toward ${
        topGenres.length > 0 ? topGenres.join(" & ") : "character-driven cinema"
      } with intense narrative payoffs.${
        dislikedTitles.length > 0 ? ` You tend to rate down titles like ${dislikedTitles.slice(0, 2).join(", ")}.` : ""
      }\n\nHere are verified ${intent.interpretedMediaType === "tv" ? "series" : "films"} aligned with that profile:`;
    }

    // 7. Persist to Supabase if authenticated & tables exist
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
              provider: intent.providerName,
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
              provider: intent.providerName,
            },
          ]);
        }
      } catch {
        // Tables pending migration; chat still responds cleanly
      }
    }

    return NextResponse.json({
      success: true,
      conversationId: activeConversationId,
      reply: assistantReply,
      provider: intent.providerName,
      recommendations,
      excludedCount: watchedIds.size,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "AI assistant encountered an error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
