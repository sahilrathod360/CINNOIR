"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { MessageSquare, Send, Trash2, Pencil, ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";

interface CommentItem {
  id: string;
  user_id: string;
  target_id: string;
  content: string;
  is_deleted: boolean;
  created_at: string;
  profiles?: {
    username: string;
    display_name: string;
    avatar_url: string | null;
  };
}

interface ReviewCommentsSectionProps {
  reviewId: string;
  initialCount?: number;
}

export default function ReviewCommentsSection({ reviewId, initialCount = 0 }: ReviewCommentsSectionProps) {
  const { currentUser, openAuth, showToast } = useCinnoirStore();
  const [isOpen, setIsOpen] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState("");

  // Check if reviewId is a valid UUID
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reviewId);

  const fetchComments = async () => {
    if (!isUuid) return;
    setIsLoading(true);
    try {
      const res = await fetch(`/api/comments?targetType=review&targetId=${reviewId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.comments && Array.isArray(data.comments)) {
          setComments(data.comments);
        }
      }
    } catch {
      // Graceful fallback
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const idRaf = requestAnimationFrame(() => {
      void fetchComments();
    });
    return () => cancelAnimationFrame(idRaf);
  }, [isOpen, reviewId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      openAuth("signin");
      return;
    }

    if (!newComment.trim()) return;

    if (!isUuid) {
      // Optimistic local add for mock reviews
      const localComment: CommentItem = {
        id: `mock-c-${Date.now()}`,
        user_id: currentUser.id,
        target_id: reviewId,
        content: newComment.trim(),
        is_deleted: false,
        created_at: new Date().toISOString(),
        profiles: {
          username: currentUser.username || "cinephile",
          display_name: currentUser.username || "Curator",
          avatar_url: null,
        },
      };
      setComments((prev) => [...prev, localComment]);
      setNewComment("");
      showToast("Comment Recorded", undefined, "gold");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType: "review",
          targetId: reviewId,
          content: newComment.trim(),
        }),
      });

      if (res.ok) {
        setNewComment("");
        fetchComments();
        showToast("Comment Published", undefined, "gold");
      }
    } catch {
      showToast("Comment failed to submit", undefined, "crimson");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!confirm("Are you sure you want to remove your comment?")) return;

    // Optimistic remove
    setComments((prev) =>
      prev.map((c) => (c.id === commentId ? { ...c, is_deleted: true, content: "[Comment deleted by curator]" } : c))
    );

    if (isUuid && !commentId.startsWith("mock-")) {
      try {
        await fetch(`/api/comments/${commentId}`, { method: "DELETE" });
      } catch {
        // Optimistic
      }
    }
  };

  return (
    <div className="w-full mt-3 pt-3 border-t border-white/5 space-y-3">
      {/* Toggle Bar */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setIsOpen((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs text-[#77777F] hover:text-[#EDEAE3] transition-colors cursor-pointer"
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>
            {(comments.length > 0 ? comments.length : initialCount) > 0
              ? `${comments.length > 0 ? comments.length : initialCount} Discussion${(comments.length > 0 ? comments.length : initialCount) > 1 ? "s" : ""}`
              : "Discuss"}
          </span>
          {isOpen ? <ChevronUp className="w-3.5 h-3.5 ml-0.5" /> : <ChevronDown className="w-3.5 h-3.5 ml-0.5" />}
        </button>
      </div>

      {isOpen && (
        <div className="space-y-3 pl-2 sm:pl-4 border-l border-white/10 pt-2 animate-fade-in">
          {isLoading ? (
            <div className="flex items-center gap-2 text-xs text-[#77777F] py-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#C5A46D]" />
              <span>Fetching discussions...</span>
            </div>
          ) : comments.length > 0 ? (
            <div className="space-y-3">
              {comments.map((comment) => {
                const isAuthor = currentUser?.id === comment.user_id;
                const authorUsername = comment.profiles?.username || "curator";
                const authorName = comment.profiles?.display_name || authorUsername;
                const avatar = comment.profiles?.avatar_url || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80";

                return (
                  <div key={comment.id} className="p-2.5 rounded-xl bg-[#17171B]/60 border border-white/5 space-y-1.5 group">
                    <div className="flex items-center justify-between">
                      <Link
                        href={`/profile/${authorUsername}`}
                        className="flex items-center gap-2 hover:opacity-80 transition-opacity"
                      >
                        <div className="w-5 h-5 rounded-full overflow-hidden relative bg-[#222228] shrink-0">
                          <Image src={avatar} alt={authorName} fill className="object-cover" />
                        </div>
                        <span className="text-[11px] font-semibold text-[#EDEAE3]">
                          {authorName}
                        </span>
                        <span className="text-[10px] text-[#77777F]">
                          @{authorUsername}
                        </span>
                      </Link>

                      <div className="flex items-center gap-2 text-[10px] text-[#77777F]">
                        <span>
                          {new Date(comment.created_at).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                        {isAuthor && !comment.is_deleted && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(comment.id);
                                setEditingText(comment.content);
                              }}
                              className="p-1 hover:text-[var(--accent)] transition-colors cursor-pointer"
                              title="Edit comment"
                            >
                              <Pencil className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(comment.id)}
                              className="p-1 hover:text-[#9C323D] transition-colors cursor-pointer"
                              title="Delete comment"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {editingId === comment.id ? (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={editingText}
                          onChange={(e) => setEditingText(e.target.value)}
                          className="flex-1 bg-[#09090B] border border-white/15 rounded-lg px-2.5 py-1 text-xs text-[#EDEAE3] focus:outline-none focus:border-[var(--accent)]"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const trimmed = editingText.trim();
                            if (!trimmed) return;
                            if (isUuid && !comment.id.startsWith("mock-")) {
                              const res = await fetch(`/api/comments/${comment.id}`, {
                                method: "PATCH",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({ content: trimmed }),
                              });
                              if (!res.ok) {
                                showToast("Edit Failed", "Could not update comment.", "crimson");
                                return;
                              }
                            }
                            setComments((prev) =>
                              prev.map((c) => (c.id === comment.id ? { ...c, content: trimmed } : c))
                            );
                            setEditingId(null);
                            showToast("Comment Updated", undefined, "gold");
                          }}
                          className="px-2 py-1 rounded bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-semibold cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2 py-1 rounded bg-white/5 text-[#8E8E98] text-[11px] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <p
                        className={`text-xs leading-relaxed ${
                          comment.is_deleted ? "text-[#77777F] italic" : "text-[#EDEAE3]/80"
                        }`}
                      >
                        {comment.content}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] text-[#77777F] py-1 italic">
              No replies yet. Join the discourse below.
            </p>
          )}

          {/* New Comment Input */}
          <form onSubmit={handleSubmit} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Contribute your critique..."
              className="flex-1 bg-[#09090B] border border-white/10 rounded-xl px-3 py-1.5 text-xs text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
            />
            <button
              type="submit"
              disabled={isSubmitting || !newComment.trim()}
              className="px-3 py-1.5 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] text-xs font-semibold uppercase tracking-wider transition-all disabled:opacity-40 cursor-pointer flex items-center gap-1 shrink-0"
            >
              {isSubmitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <>
                  <span>Reply</span>
                  <Send className="w-3 h-3" />
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
