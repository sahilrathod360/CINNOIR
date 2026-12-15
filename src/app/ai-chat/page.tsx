"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Sparkles,
  Plus,
  MessageSquare,
  Trash2,
  ArrowLeft,
  History,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import CinematicChatAssistant from "@/components/ai/CinematicChatAssistant";

interface ConversationSummary {
  id: string;
  title: string;
  updated_at: string;
}

export default function AIChatPage() {
  const accountId = useCinnoirStore((state) => state.currentUser?.id);
  return <AccountChatPage key={accountId ?? "guest"} />;
}

function AccountChatPage() {
  const { currentUser, openAuth } = useCinnoirStore();
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);

  const loadConversations = useCallback(async (signal?: AbortSignal) => {
    if (!currentUser) return null;
    try {
      const res = await fetch("/api/ai/chat", { signal, cache: "no-store" });
      if (!res.ok) return null;
      const data: { conversations?: ConversationSummary[] } = await res.json();
      return data.conversations ?? [];
    } catch {
      return null;
    }
  }, [currentUser]);

  useEffect(() => {
    const controller = new AbortController();
    void loadConversations(controller.signal).then((conversations) => {
      if (!controller.signal.aborted && conversations) setConversations(conversations);
    });
    return () => controller.abort();
  }, [loadConversations]);

  const handleDeleteConversation = async (id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (selectedId === id) setSelectedId(null);
    try {
      await fetch(`/api/ai/chat?conversationId=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    } catch {
      // Ignore
    }
  };

  return (
    <div className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/8">
        <div>
          <Link
            href="/find-my-type"
            className="inline-flex items-center gap-1.5 text-xs text-[#77777F] hover:text-[#C5A46D] mb-3 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Find My Type</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-5 h-5 text-[#C5A46D]" />
            <h1 className="font-cinzel text-2xl sm:text-4xl font-bold text-[#EDEAE3]">
              ASK CINNOIR AI
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-[#77777F] mt-1.5 max-w-2xl">
            Conversational cinema curator powered by Gemini & Groq, strictly grounded in your personal watch history and verified TMDB catalogue.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedId(null);
            setResetKey((k) => k + 1);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs uppercase tracking-wider cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Conversation</span>
        </button>
      </div>

      {/* Layout: Sidebar History + Chat Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Conversation History Sidebar */}
        <aside className="lg:col-span-1 p-4 rounded-2xl bg-[#17171B] border border-white/8 space-y-3 min-w-0">
          <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider text-[#77777F] pb-2 border-b border-white/5">
            <span className="flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-[#C5A46D]" />
              <span>History</span>
            </span>
            <span>{conversations.length}</span>
          </div>

          {!currentUser ? (
            <div className="py-4 text-center space-y-2">
              <p className="text-xs text-[#77777F]">
                Sign in to save and revisit your AI consultations across devices.
              </p>
              <button
                type="button"
                onClick={() => openAuth("signin")}
                className="px-3 py-1.5 rounded-lg bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] text-xs font-semibold cursor-pointer transition-colors"
              >
                Sign In
              </button>
            </div>
          ) : conversations.length === 0 ? (
            <p className="text-xs text-[#77777F] py-3">No saved conversations yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-60 lg:max-h-[480px] overflow-y-auto">
              {conversations.map((c) => {
                const isActive = selectedId === c.id;
                return (
                  <div
                    key={c.id}
                    className={`group flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs transition-all ${
                      isActive
                        ? "bg-[#C5A46D]/15 border-[#C5A46D]/40 text-[#EDEAE3]"
                        : "bg-[#09090B]/50 border-white/5 text-[#77777F] hover:text-[#EDEAE3]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5 shrink-0 text-[#C5A46D]" />
                      <span className="truncate">{c.title}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteConversation(c.id)}
                      className="p-1 text-[#77777F] hover:text-red-400 opacity-70 group-hover:opacity-100 cursor-pointer shrink-0"
                      title="Delete conversation"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </aside>

        {/* Main Chat Area */}
        <div className="lg:col-span-3 min-w-0">
          <CinematicChatAssistant
            key={resetKey}
            externalConversationId={selectedId}
            onConversationIdChange={(newId) => {
              setSelectedId(newId);
              if (newId) void loadConversations().then((conversations) => {
                if (conversations) setConversations(conversations);
              });
            }}
          />
        </div>
      </div>
    </div>
  );
}
