"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Sparkles,
  Send,
  Loader2,
  Film,
  Tv,
  Cpu,
  RotateCcw,
  Star,
  ArrowRight,
  MessageSquare,
} from "lucide-react";
import { MediaItem } from "@/types";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { SafeReviewMarkdown } from "@/components/media/RichReviewEditor";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  provider?: string;
  recommendations?: MediaItem[];
}

const PROMPT_SUGGESTIONS = [
  "Recommend something as intense as Oldboy",
  "I want a dark psychological thriller tonight",
  "Suggest a Korean crime thriller I haven't watched",
  "Find a TV show with morally grey characters",
  "What should I watch after Parasite?",
];

interface CinematicChatAssistantProps {
  externalConversationId?: string | null;
  onConversationIdChange?: (id: string | null) => void;
}

export default function CinematicChatAssistant(props: CinematicChatAssistantProps) {
  const viewer = useCinnoirStore(state => state.currentUser?.id);
  return <ChatSession key={JSON.stringify([viewer, props.externalConversationId])} {...props} />;
}

function ChatSession({
  externalConversationId,
  onConversationIdChange,
}: CinematicChatAssistantProps) {
  const { currentUser, cacheMultipleMedia } = useCinnoirStore();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(externalConversationId ?? null);
  const [provider, setProvider] = useState<"auto" | "gemini" | "groq">("auto");
  const [mediaType, setMediaType] = useState<"all" | "movie" | "tv">("all");
  const [includeWatched, setIncludeWatched] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [lastRecQuery, setLastRecQuery] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const endRef = useRef<HTMLDivElement>(null);

  const pending = useRef<AbortController | null>(null);
  const viewerId = currentUser?.id;
  useEffect(() => {
    const controller = new AbortController();
    pending.current = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
    async function restore() {
      if (!viewerId || externalConversationId === null) return;
      let id = externalConversationId;
      if (id === undefined) {
        const list = await fetch("/api/ai/chat", { signal, cache: "no-store" });
        if (!list.ok) return;
        id = (await list.json()).conversations?.[0]?.id;
      }
      if (!id || signal.aborted) return;
      const res = await fetch(`/api/ai/chat?conversationId=${encodeURIComponent(id)}`, { signal, cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!signal.aborted && Array.isArray(data.messages)) {
        setConversationId(id);
        setMessages(data.messages);
      }
    }
    void restore().catch(() => {
      if (!controller.signal.aborted) setErrorMsg("Could not load this conversation.");
    });
    return () => pending.current?.abort();
  }, [viewerId, externalConversationId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const sendMessage = async (textOverride?: string) => {
    const query = (textOverride ?? input).trim();
    if (!query || isLoading) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;

    setErrorMsg(null);
    if (!textOverride) setInput("");

    const userMsg: ChatMessage = {
      id: `u-${crypto.randomUUID()}`,
      role: "user",
      content: query,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setIsLoading(true);

    const previousRecIds = Array.from(
      new Set([
        ...dismissedIds,
        ...messages.flatMap((m) => (m.recommendations || []).map((r) => r.id)),
      ])
    );

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(55000)]),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: query,
          conversationId,
          provider,
          mediaType,
          includeWatched,
          excludeIds: previousRecIds,
          history: nextHistory.slice(-6).map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await res.json();
      if (controller.signal.aborted) return;
      if (!res.ok) {
        throw new Error(data.error || "AI assistant failed to respond.");
      }

      if (data.conversationId) {
        setConversationId(data.conversationId);
        onConversationIdChange?.(data.conversationId);
      }
      if (Array.isArray(data.recommendations) && data.recommendations.length > 0) {
        cacheMultipleMedia(data.recommendations);
        if (!query.toLowerCase().startsWith("refresh picks")) {
          setLastRecQuery(query);
        }
      }

      const assistantMsg: ChatMessage = {
        id: `a-${crypto.randomUUID()}`,
        role: "assistant",
        content: data.reply,
        provider: data.provider,
        recommendations: data.recommendations || [],
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: unknown) {
      if (!controller.signal.aborted) setErrorMsg(err instanceof Error ? err.message : "Failed to reach AI concierge.");
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  };

  const handleNewChat = () => {
    pending.current?.abort();
    setIsLoading(false);
    setLastRecQuery("");
    setConversationId(null);
    onConversationIdChange?.(null);
    setMessages([]);
    setDismissedIds([]);
    setErrorMsg(null);
  };

  const handleCardFeedback = async (item: MediaItem, action: "watched" | "not_interested") => {
    setDismissedIds((prev) => Array.from(new Set([...prev, item.id])));
    try {
      await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: "__feedback__",
          feedbackAction: action,
          feedbackMediaId: item.id,
        }),
      });
    } catch {
      // Non-blocking feedback
    }
  };

  return (
    <div className="rounded-3xl bg-[#17171B] border border-[#C5A46D]/25 overflow-hidden flex flex-col shadow-2xl">
      {/* Header Bar */}
      <div className="p-4 sm:p-5 border-b border-white/8 bg-[#09090B]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#C5A46D]/15 border border-[#C5A46D]/40 flex items-center justify-center text-[#C5A46D]">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-cinzel text-sm sm:text-base font-bold text-[#EDEAE3]">
              CINNOIR CONVERSATIONAL CURATOR
            </h2>
            <p className="text-[11px] text-[#77777F]">
              Grounded in your real watch history & verified TMDB catalogue
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Format Filter */}
          <select
            value={mediaType}
            onChange={(e) => setMediaType(e.target.value as "all" | "movie" | "tv")}
            className="px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-white/10 text-[11px] text-[#EDEAE3] focus:outline-none focus:border-[#C5A46D]"
          >
            <option value="all">Movies & TV</option>
            <option value="movie">Movies Only</option>
            <option value="tv">TV Shows Only</option>
          </select>

          {/* AI Provider Selector */}
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as "auto" | "gemini" | "groq")}
            className="px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-white/10 text-[11px] text-[#C5A46D] font-mono focus:outline-none focus:border-[#C5A46D]"
          >
            <option value="auto">Auto (Gemini → Groq)</option>
            <option value="gemini">Gemini Primary</option>
            <option value="groq">Groq Primary</option>
          </select>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#09090B] border border-white/10 text-[11px] text-[#77777F] cursor-pointer">
            <input
              type="checkbox"
              checked={includeWatched}
              onChange={(e) => setIncludeWatched(e.target.checked)}
              className="accent-[#C5A46D]"
            />
            <span>Include Watched</span>
          </label>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleNewChat}
              className="p-1.5 rounded-lg bg-[#09090B] border border-white/10 text-[#77777F] hover:text-[#EDEAE3] cursor-pointer"
              title="Start new conversation"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Messages Viewport */}
      <div className="p-4 sm:p-6 space-y-6 max-h-[540px] overflow-y-auto min-h-[300px]">
        {messages.length === 0 ? (
          <div className="py-8 text-center space-y-5">
            <MessageSquare className="w-8 h-8 text-[#C5A46D]/60 mx-auto" />
            <div className="space-y-1.5">
              <p className="font-cinzel text-base font-semibold text-[#EDEAE3]">
                Ask for Any Mood, Director, Twist, or Comparison
              </p>
              <p className="text-xs text-[#77777F] max-w-md mx-auto">
                Every recommendation is verified against TMDB, separated cleanly between films and series, and filtered against your watched titles.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 max-w-2xl mx-auto">
              {PROMPT_SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void sendMessage(s)}
                  className="px-3 py-1.5 rounded-full bg-[#09090B] hover:bg-[#C5A46D]/15 border border-white/10 hover:border-[#C5A46D]/40 text-xs text-[#EDEAE3]/85 hover:text-[#C5A46D] transition-all cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col gap-3 ${msg.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[90%] sm:max-w-[80%] rounded-2xl p-4 text-xs sm:text-sm ${
                  msg.role === "user"
                    ? "bg-[#C5A46D] text-[#09090B] font-medium"
                    : "bg-[#09090B]/80 border border-white/10 text-[#EDEAE3]"
                }`}
              >
                {msg.role === "user" ? (
                  <p>{msg.content}</p>
                ) : (
                  <div className="space-y-2">
                    <SafeReviewMarkdown content={msg.content} />
                    {msg.provider && (
                      <div className="pt-2 border-t border-white/5 flex items-center gap-1.5 text-[10px] font-mono text-[#77777F] uppercase">
                        <Cpu className="w-3 h-3 text-[#C5A46D]" />
                        <span>Engine: {msg.provider}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Verified TMDB Recommendation Cards */}
              {msg.recommendations && msg.recommendations.length > 0 && (
                <div className="w-full space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 w-full">
                    {msg.recommendations
                      .filter((item) => !dismissedIds.includes(item.id))
                      .map((item) => (
                        <div
                          key={item.id}
                          className="p-3 rounded-xl bg-[#09090B]/70 border border-white/10 hover:border-[#C5A46D]/50 transition-all flex flex-col justify-between gap-2.5 group"
                        >
                          <Link href={`/${item.type}/${item.slug}`} className="flex gap-3">
                            <div className="relative w-14 h-20 rounded-lg overflow-hidden shrink-0 bg-[#17171B]">
                              {item.posterUrl ? (
                                <Image src={item.posterUrl} alt={item.title} fill className="object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  {item.type === "tv" ? <Tv className="w-4 h-4 text-[#77777F]" /> : <Film className="w-4 h-4 text-[#77777F]" />}
                                </div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1 flex flex-col justify-between">
                              <div>
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[10px] font-mono uppercase text-[#C5A46D]">
                                    {item.type} • {item.releaseYear}
                                  </span>
                                  {item.communityRating > 0 && (
                                    <span className="text-[10px] font-mono text-[#EDEAE3] flex items-center gap-0.5">
                                      <Star className="w-2.5 h-2.5 fill-[#C5A46D] text-[#C5A46D]" />
                                      {(item.communityRating * 2).toFixed(1)}
                                    </span>
                                  )}
                                </div>
                                <h4 className="text-xs font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] truncate mt-0.5">
                                  {item.title}
                                </h4>
                                <p className="text-[10px] text-[#77777F] line-clamp-2 mt-1">
                                  {item.synopsis}
                                </p>
                              </div>
                              <span className="text-[10px] text-[#C5A46D] flex items-center gap-1 mt-1">
                                <span>Inspect</span>
                                <ArrowRight className="w-2.5 h-2.5" />
                              </span>
                            </div>
                          </Link>

                          <div className="pt-2 border-t border-white/5 flex flex-wrap items-center gap-1.5 text-[10px]">
                            <button
                              type="button"
                              onClick={() => void handleCardFeedback(item, "watched")}
                              className="px-2 py-0.5 rounded bg-white/5 hover:bg-emerald-500/15 text-[#A1A1AA] hover:text-emerald-300 cursor-pointer"
                            >
                              Already Watched
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCardFeedback(item, "not_interested")}
                              className="px-2 py-0.5 rounded bg-white/5 hover:bg-rose-500/15 text-[#A1A1AA] hover:text-rose-300 cursor-pointer"
                            >
                              Not Interested
                            </button>
                            <button
                              type="button"
                              onClick={() => void sendMessage(`Show me more unwatched titles like ${item.title}`)}
                              className="px-2 py-0.5 rounded bg-white/5 hover:bg-[#C5A46D]/15 text-[#C5A46D] cursor-pointer ml-auto"
                            >
                              More Like This
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() =>
                      void sendMessage(
                        lastRecQuery || "Refresh picks with different titles I haven't seen"
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#09090B] hover:bg-[#222228] border border-white/10 text-[11px] text-[#C5A46D] cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Refresh Picks</span>
                  </button>
                </div>
              )}
            </div>
          ))
        )}

        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-[#C5A46D] font-mono">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Consulting taste profile & verifying TMDB catalogue...</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs">
            {errorMsg}
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="p-3 sm:p-4 border-t border-white/8 bg-[#09090B]/80 flex items-center gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask CINNOIR: 'Recommend a mind-bending thriller like Oldboy'..."
          className="flex-1 px-4 py-2.5 rounded-xl bg-[#17171B] border border-white/10 text-xs sm:text-sm text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
        />
        <button
          type="submit"
          disabled={isLoading || !input.trim()}
          className="px-4 py-2.5 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Ask</span>
        </button>
      </form>
    </div>
  );
}
