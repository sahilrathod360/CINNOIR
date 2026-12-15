"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Star,
  Calendar,
  Trash2,
  Pencil,
  ThumbsUp,
  MessageSquare,
  AlertTriangle,
  Loader2,
  Send,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { TVSeason } from "@/types";
import MediaImage from "@/components/media/MediaImage";

interface SeasonRatingRecord {
  season_number: number;
  rating: number | null;
  watched_date: string | null;
}

interface SeasonReviewRecord {
  id: string;
  user_id: string;
  tv_tmdb_id: number;
  season_number: number;
  rating: number | null;
  review_text: string;
  contains_spoilers: boolean;
  watched_date: string | null;
  likes_count: number;
  is_liked_by_current_user?: boolean;
  comments_count?: number;
  created_at: string;
  profiles?: {
    username?: string;
    display_name?: string;
    avatar_url?: string | null;
  };
}

interface SeasonCommentItem {
  id: string;
  user_id: string;
  content: string;
  is_deleted: boolean;
  created_at: string;
  profiles?: {
    username?: string;
    display_name?: string;
  };
}

interface SeasonRatingReviewPanelProps {
  tvTmdbId: number;
  showTitle: string;
  overallSeriesRating?: number;
  activeSeason: TVSeason | null;
  watchedEpisodeCount: number;
  totalEpisodeCount: number;
}

export default function SeasonRatingReviewPanel(props: SeasonRatingReviewPanelProps) {
  const viewer = useCinnoirStore(state => state.currentUser?.id);
  if (!props.activeSeason) return null;
  const identity = JSON.stringify([viewer, props.tvTmdbId, props.activeSeason.seasonNumber]);
  return <SeasonPanel key={identity} {...props} />;
}

function SeasonPanel({
  tvTmdbId,
  showTitle,
  overallSeriesRating,
  activeSeason,
  watchedEpisodeCount,
  totalEpisodeCount,
}: SeasonRatingReviewPanelProps) {
  const { currentUser, openAuth, showToast } = useCinnoirStore();
  const seasonNum = activeSeason?.seasonNumber ?? 1;

  const [seasonRatings, setSeasonRatings] = useState<SeasonRatingRecord[]>([]);
  const [seasonReviews, setSeasonReviews] = useState<SeasonReviewRecord[]>([]);
  const [migrationPending, setMigrationPending] = useState(false);

  // Active season rating form state
  const [ratingDraft, setRatingInput] = useState<number | null>(null);
  const [dateDraft, setWatchedDateInput] = useState<string | null>(null);
  const [isSavingRating, setIsSavingRating] = useState(false);

  // Season review form state
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewText, setReviewText] = useState("");
  const [containsSpoilers, setContainsSpoilers] = useState(false);
  const [isSavingReview, setIsSavingReview] = useState(false);
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});

  // Comments per review
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentsByReview, setCommentsByReview] = useState<Record<string, SeasonCommentItem[]>>({});
  const [newCommentText, setNewCommentText] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");

  const viewerId = currentUser?.id;
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
    async function read(url: string) {
      const res = await fetch(url, { signal, cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      return signal.aborted ? null : data;
    }
    if (viewerId) {
      void read(`/api/user/season-ratings?show=${tvTmdbId}`).then(data => {
        if (!data) return;
        if (data.migrationRequired) setMigrationPending(true);
        setSeasonRatings(data.ratings || []);
      }).catch(() => {});
    }
    void read(`/api/user/season-reviews?show=${tvTmdbId}&season=${seasonNum}`).then(data => {
      if (!data) return;
      if (data.migrationRequired) setMigrationPending(true);
      setSeasonReviews(data.reviews || []);
    }).catch(() => {});
    return () => controller.abort();
  }, [tvTmdbId, seasonNum, viewerId, revision]);

  const ratedValues = seasonRatings
    .map((r) => Number(r.rating))
    .filter((n) => Number.isFinite(n) && n > 0);
  const averageSeasonRating =
    ratedValues.length > 0
      ? (ratedValues.reduce((a, b) => a + b, 0) / ratedValues.length).toFixed(2)
      : null;

  const existingSeasonRating = seasonRatings.find((r) => r.season_number === seasonNum);
  const ratingInput = ratingDraft ?? Number(existingSeasonRating?.rating ?? 0);
  const watchedDateInput = dateDraft ?? existingSeasonRating?.watched_date ?? "";

  const handleSaveSeasonRating = async (nextRating: number, nextDate: string) => {
    if (!currentUser) {
      openAuth("signin");
      return;
    }
    setIsSavingRating(true);
    try {
      const res = await fetch("/api/user/season-ratings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          show: tvTmdbId,
          season: seasonNum,
          rating: nextRating > 0 ? nextRating : null,
          watchedDate: nextDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRatingInput(null);
        setWatchedDateInput(null);
        if (data.migrationRequired) setMigrationPending(true);
        showToast("Season Rating Unavailable", data.error || "Could not save season rating.", "crimson");
        return;
      }
      showToast("Season Rating Saved", `${showTitle} · Season ${seasonNum}`, "gold");
      setRevision(n => n + 1);
    } catch {
      setRatingInput(null);
      setWatchedDateInput(null);
      showToast("Season Rating Unavailable", "Could not save season rating.", "crimson");
    } finally {
      setIsSavingRating(false);
    }
  };

  const handleDeleteSeasonRating = async () => {
    if (!currentUser) return;
    setIsSavingRating(true);
    try {
      const res = await fetch(`/api/user/season-ratings?show=${tvTmdbId}&season=${seasonNum}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setRatingInput(0);
        setWatchedDateInput("");
        showToast("Season Rating Removed", undefined, "default");
        setRevision(n => n + 1);
      }
    } finally {
      setIsSavingRating(false);
    }
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      openAuth("signin");
      return;
    }
    if (reviewText.trim().length < 3) return;
    setIsSavingReview(true);
    try {
      const res = await fetch("/api/user/season-reviews", {
        method: editingReviewId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingReviewId
            ? {
                id: editingReviewId,
                rating: ratingInput > 0 ? ratingInput : null,
                reviewText: reviewText.trim(),
                containsSpoilers,
                watchedDate: watchedDateInput || null,
              }
            : {
                show: tvTmdbId,
                season: seasonNum,
                rating: ratingInput > 0 ? ratingInput : null,
                reviewText: reviewText.trim(),
                containsSpoilers,
                watchedDate: watchedDateInput || null,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.migrationRequired) setMigrationPending(true);
        showToast("Season Review Unavailable", data.error || "Could not save review.", "crimson");
        return;
      }
      setShowReviewForm(false);
      setEditingReviewId(null);
      setReviewText("");
      setContainsSpoilers(false);
      showToast("Season Review Saved", `${showTitle} · Season ${seasonNum}`, "gold");
      setRevision(n => n + 1);
    } finally {
      setIsSavingReview(false);
    }
  };

  const handleDeleteReview = async (id: string) => {
    const res = await fetch(`/api/user/season-reviews?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      showToast("Season Review Deleted", undefined, "default");
      setRevision(n => n + 1);
    }
  };

  const handleToggleLike = async (reviewId: string) => {
    if (!currentUser) {
      openAuth("signin");
      return;
    }
    const res = await fetch(`/api/user/season-reviews/${reviewId}/like`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setSeasonReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? { ...r, is_liked_by_current_user: data.liked, likes_count: data.likesCount }
            : r
        )
      );
    }
  };

  const loadComments = async (reviewId: string) => {
    const res = await fetch(`/api/user/season-reviews/${reviewId}/comments`);
    if (res.ok) {
      const data = await res.json();
      setCommentsByReview((prev) => ({ ...prev, [reviewId]: data.comments || [] }));
    }
  };

  const handlePostComment = async (reviewId: string) => {
    if (!currentUser) {
      openAuth("signin");
      return;
    }
    if (!newCommentText.trim()) return;
    const res = await fetch(`/api/user/season-reviews/${reviewId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: newCommentText.trim() }),
    });
    if (res.ok) {
      setNewCommentText("");
      await loadComments(reviewId);
      setSeasonReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId ? { ...r, comments_count: (r.comments_count || 0) + 1 } : r
        )
      );
    }
  };

  if (!activeSeason) return null;

  return (
    <div className="rounded-xl bg-[var(--bg-surface)] border border-white/10 p-5 space-y-5">
      {migrationPending && (
        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>
            Season ratings &amp; reviews require running{" "}
            <code className="text-amber-300">supabase/migrations/20261207000001_season_ratings.sql</code> in Supabase SQL Editor.
          </span>
        </div>
      )}

      {/* Season Metadata & Distinct Average vs Overall Series Rating */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between">
        <div className="flex gap-4">
          {activeSeason.posterUrl && (
            <div className="relative w-16 aspect-[2/3] rounded-md overflow-hidden border border-white/10 shrink-0 bg-black/40">
              <MediaImage
                src={activeSeason.posterUrl}
                alt={`Season ${seasonNum}`}
                fill
                className="object-cover"
                sizes="64px"
              />
            </div>
          )}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-cinzel text-base sm:text-lg font-bold text-[#EDEAE3]">
                {activeSeason.title || `Season ${seasonNum}`}
              </h3>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/5 text-[#A1A1AA]">
                {watchedEpisodeCount}/{totalEpisodeCount} episodes watched
              </span>
            </div>
            {activeSeason.overview && (
              <p className="text-xs text-[#A1A1AA] line-clamp-2 max-w-2xl">{activeSeason.overview}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap sm:flex-col items-start sm:items-end gap-1.5 text-xs shrink-0">
          <div className="px-2.5 py-1 rounded bg-[var(--bg-primary)] border border-white/10">
            <span className="text-[#8E8E98]">Your Avg Season Rating: </span>
            <span className="font-semibold text-[var(--accent)] tabular-nums">
              {averageSeasonRating ? `${averageSeasonRating} ★` : "—"}
            </span>
          </div>
          <div className="px-2.5 py-1 rounded bg-[var(--bg-primary)] border border-white/10">
            <span className="text-[#8E8E98]">Your Overall Series Rating: </span>
            <span className="font-semibold text-[#EDEAE3] tabular-nums">
              {overallSeriesRating ? `${overallSeriesRating} ★` : "Not rated"}
            </span>
          </div>
        </div>
      </div>

      {/* Independent Season Rating & Watched Date Controls */}
      <div className="pt-4 border-t border-white/8 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-mono uppercase tracking-wider text-[#8E8E98]">
            Rate Season {seasonNum}:
          </span>
          <div className="flex items-center gap-1">
            {[0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((val) => {
              const active = ratingInput >= val;
              return (
                <button
                  key={val}
                  type="button"
                  disabled={isSavingRating}
                  onClick={() => {
                    setRatingInput(val);
                    void handleSaveSeasonRating(val, watchedDateInput);
                  }}
                  title={`${val} stars`}
                  className={`px-1.5 py-1 rounded text-[11px] font-mono border transition-colors cursor-pointer ${
                    active
                      ? "bg-[var(--accent)] text-[var(--accent-fg)] border-[var(--accent)] font-bold"
                      : "bg-[var(--bg-primary)] text-[#8E8E98] border-white/10 hover:border-white/30"
                  }`}
                >
                  {val}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs text-[#8E8E98]">
            <Calendar className="w-3.5 h-3.5" />
            <input
              type="date"
              value={watchedDateInput}
              onChange={(e) => {
                setWatchedDateInput(e.target.value);
                if (ratingInput > 0 || e.target.value) {
                  void handleSaveSeasonRating(ratingInput, e.target.value);
                }
              }}
              className="px-2 py-1 rounded bg-[var(--bg-primary)] border border-white/10 text-xs text-[#EDEAE3]"
            />
          </label>

          {existingSeasonRating && (
            <button
              type="button"
              disabled={isSavingRating}
              onClick={handleDeleteSeasonRating}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-white/10 text-xs text-[#8E8E98] hover:text-rose-400 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                openAuth("signin");
                return;
              }
              setEditingReviewId(null);
              setReviewText("");
              setContainsSpoilers(false);
              setShowReviewForm((v) => !v);
            }}
            className="px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer"
          >
            Write Season {seasonNum} Review
          </button>
        </div>
      </div>

      {/* Season Review Composer */}
      {showReviewForm && (
        <form onSubmit={handleSaveReview} className="p-4 rounded-lg bg-[var(--bg-primary)] border border-white/10 space-y-3">
          <textarea
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            rows={3}
            placeholder={`Share your thoughts on ${showTitle} Season ${seasonNum}...`}
            className="w-full rounded-lg bg-[var(--bg-surface)] border border-white/10 p-3 text-xs text-[#EDEAE3] focus:outline-none focus:border-[var(--accent)]"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#A1A1AA] cursor-pointer">
              <input
                type="checkbox"
                checked={containsSpoilers}
                onChange={(e) => setContainsSpoilers(e.target.checked)}
              />
              <span>Contains Season {seasonNum} spoilers</span>
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowReviewForm(false)}
                className="px-3 py-1.5 rounded text-xs text-[#8E8E98] hover:text-[#EDEAE3] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingReview || reviewText.trim().length < 3}
                className="px-4 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {isSavingReview && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>{editingReviewId ? "Update Review" : "Publish Review"}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Season Reviews List */}
      {seasonReviews.length > 0 && (
        <div className="space-y-3 pt-2">
          <h4 className="text-xs font-mono uppercase tracking-wider text-[#8E8E98]">
            Season {seasonNum} Reviews ({seasonReviews.length})
          </h4>
          {seasonReviews.map((rev) => {
            const isAuthor = currentUser?.id === rev.user_id;
            const authorUser = rev.profiles?.username || "curator";
            const authorName = rev.profiles?.display_name || authorUser;
            const isBlurred = rev.contains_spoilers && !revealedSpoilers[rev.id] && !isAuthor;
            const commentsOpen = openCommentsId === rev.id;
            const comments = commentsByReview[rev.id] || [];

            return (
              <div key={rev.id} className="p-3.5 rounded-lg bg-[var(--bg-primary)]/80 border border-white/8 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <Link href={`/profile/${authorUser}`} className="font-semibold text-[#EDEAE3] hover:text-[var(--accent)]">
                      {authorName}
                    </Link>
                    {rev.rating && (
                      <span className="inline-flex items-center gap-1 text-[var(--accent)] font-mono">
                        <Star className="w-3 h-3 fill-current" />
                        {rev.rating}
                      </span>
                    )}
                    {rev.watched_date && (
                      <span className="text-[11px] text-[#77777F]">Watched {rev.watched_date}</span>
                    )}
                  </div>

                  {isAuthor && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReviewId(rev.id);
                          setReviewText(rev.review_text);
                          setContainsSpoilers(rev.contains_spoilers);
                          setShowReviewForm(true);
                        }}
                        className="text-[#8E8E98] hover:text-[var(--accent)] cursor-pointer"
                        title="Edit season review"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteReview(rev.id)}
                        className="text-[#8E8E98] hover:text-rose-400 cursor-pointer"
                        title="Delete season review"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {isBlurred ? (
                  <div className="p-3 rounded bg-white/5 border border-white/10 flex items-center justify-between gap-2 text-xs">
                    <span className="text-amber-300">Contains Season {seasonNum} spoilers</span>
                    <button
                      type="button"
                      onClick={() => setRevealedSpoilers((p) => ({ ...p, [rev.id]: true }))}
                      className="text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Reveal Review
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-[#EDEAE3]/85 leading-relaxed whitespace-pre-line">
                    {rev.review_text}
                  </p>
                )}

                <div className="flex items-center gap-4 pt-1 text-xs text-[#8E8E98]">
                  <button
                    type="button"
                    onClick={() => void handleToggleLike(rev.id)}
                    className={`inline-flex items-center gap-1 cursor-pointer ${
                      rev.is_liked_by_current_user ? "text-[var(--accent)] font-semibold" : "hover:text-[#EDEAE3]"
                    }`}
                  >
                    <ThumbsUp className="w-3.5 h-3.5" />
                    <span>{rev.likes_count || 0}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const next = commentsOpen ? null : rev.id;
                      setOpenCommentsId(next);
                      if (next && !commentsByReview[rev.id]) {
                        void loadComments(rev.id);
                      }
                    }}
                    className="inline-flex items-center gap-1 hover:text-[#EDEAE3] cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>{rev.comments_count || 0} Comments</span>
                  </button>
                </div>

                {commentsOpen && (
                  <div className="pt-2 pl-3 border-l border-white/10 space-y-2">
                    {comments.map((c) => (
                      <div key={c.id} className="text-xs space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#EDEAE3]">
                            {c.profiles?.display_name || c.profiles?.username || "Curator"}
                          </span>
                          {currentUser?.id === c.user_id && !c.is_deleted && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCommentId(c.id);
                                  setEditingCommentText(c.content);
                                }}
                                className="text-[#8E8E98] hover:text-[var(--accent)] cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await fetch(`/api/user/season-reviews/${rev.id}/comments?commentId=${c.id}`, {
                                    method: "DELETE",
                                  });
                                  await loadComments(rev.id);
                                }}
                                className="text-[#8E8E98] hover:text-rose-400 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                        {editingCommentId === c.id ? (
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={editingCommentText}
                              onChange={(e) => setEditingCommentText(e.target.value)}
                              className="flex-1 px-2 py-1 rounded bg-[var(--bg-surface)] border border-white/15 text-xs text-[#EDEAE3]"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch(`/api/user/season-reviews/${rev.id}/comments`, {
                                  method: "PATCH",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({ commentId: c.id, content: editingCommentText }),
                                });
                                setEditingCommentId(null);
                                await loadComments(rev.id);
                              }}
                              className="px-2 py-1 rounded bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-semibold cursor-pointer"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <p className={c.is_deleted ? "text-[#77777F] italic" : "text-[#A1A1AA]"}>
                            {c.content}
                          </p>
                        )}
                      </div>
                    ))}

                    <div className="flex gap-2 pt-1">
                      <input
                        type="text"
                        value={newCommentText}
                        onChange={(e) => setNewCommentText(e.target.value)}
                        placeholder="Add a comment..."
                        className="flex-1 px-2.5 py-1.5 rounded bg-[var(--bg-surface)] border border-white/10 text-xs text-[#EDEAE3]"
                      />
                      <button
                        type="button"
                        onClick={() => void handlePostComment(rev.id)}
                        className="px-3 py-1.5 rounded bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>Post</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
