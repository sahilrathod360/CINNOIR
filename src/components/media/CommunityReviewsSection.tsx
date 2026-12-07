"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Star, Heart, Flag, AlertTriangle } from "lucide-react";
import { UserReview } from "@/types";
import { SafeReviewMarkdown } from "@/components/media/RichReviewEditor";
import ReactionPicker from "@/components/community/ReactionPicker";
import ReviewCommentsSection from "@/components/community/ReviewCommentsSection";

interface CommunityReviewsSectionProps {
  title: string;
  reviews: UserReview[];
  onWriteReview: () => void;
  onToggleLike: (reviewId: string) => void;
  onReport: (reviewId: string) => void;
}

export default function CommunityReviewsSection({
  title,
  reviews,
  onWriteReview,
  onToggleLike,
  onReport,
}: CommunityReviewsSectionProps) {
  const [sortBy, setSortBy] = useState<"recent" | "popular">("recent");
  const [revealedSpoilers, setRevealedSpoilers] = useState<Record<string, boolean>>({});

  const stats = useMemo(() => {
    const valid = reviews.filter((r) => typeof r.rating === "number" && r.rating >= 1 && r.rating <= 5);
    const total = valid.length;
    const avg =
      total > 0
        ? Number((valid.reduce((acc, r) => acc + Number(r.rating), 0) / total).toFixed(1))
        : null;
    const dist = [5, 4, 3, 2, 1].map((star) => {
      const count = valid.filter((r) => Math.round(r.rating) === star).length;
      const pct = total > 0 ? Math.round((count / total) * 100) : 0;
      return { star, count, pct };
    });
    return { total, avg, dist };
  }, [reviews]);

  const sortedReviews = useMemo(() => {
    const copy = [...reviews];
    if (sortBy === "popular") {
      copy.sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0));
    } else {
      copy.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return copy;
  }, [reviews, sortBy]);

  return (
    <section id="reviews" className="pt-8 border-t border-[#24272B] space-y-6 scroll-mt-28">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#E4E5E7]">
            Community Ratings &amp; Reviews ({reviews.length})
          </h2>
          <p className="text-xs text-[#92979E] mt-0.5">
            Authentic member ratings and spoiler-protected critiques for {title}.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {reviews.length > 1 && (
            <div className="inline-flex rounded-lg bg-[#111214] border border-[#24272B] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSortBy("recent")}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  sortBy === "recent" ? "bg-[#24272B] text-[#E4E5E7] font-semibold" : "text-[#92979E]"
                }`}
              >
                Recent
              </button>
              <button
                type="button"
                onClick={() => setSortBy("popular")}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  sortBy === "popular" ? "bg-[#24272B] text-[#E4E5E7] font-semibold" : "text-[#92979E]"
                }`}
              >
                Popular
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onWriteReview}
            className="text-xs font-semibold text-[#E4E5E7] hover:text-white underline underline-offset-4 cursor-pointer"
          >
            Write Review
          </button>
        </div>
      </div>

      {/* Genuine Rating Distribution (only shown when real ratings exist) */}
      {stats.total > 0 && stats.avg !== null && (
        <div className="p-4 rounded-xl bg-[#111214] border border-[#24272B] grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          <div className="sm:col-span-4 flex items-center gap-4">
            <div className="text-3xl font-bold font-mono text-[#E4E5E7]">{stats.avg.toFixed(1)}</div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-1 text-[#E4E5E7]">
                <Star className="w-3.5 h-3.5 fill-[#E4E5E7]" />
                <span className="text-xs font-semibold">CINNOIR Average</span>
              </div>
              <div className="text-[11px] text-[#92979E]">
                Based on {stats.total} {stats.total === 1 ? "review" : "reviews"}
              </div>
            </div>
          </div>

          <div className="sm:col-span-8 space-y-1.5">
            {stats.dist.map((row) => (
              <div key={row.star} className="flex items-center gap-2.5 text-[11px] font-mono">
                <span className="w-6 text-[#92979E]">{row.star}★</span>
                <div className="flex-1 h-1.5 rounded-full bg-[#08090A] overflow-hidden">
                  <div
                    className="h-full bg-[#791B24]"
                    style={{ width: `${row.pct}%` }}
                  />
                </div>
                <span className="w-7 text-right text-[#92979E]">{row.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {sortedReviews.length === 0 ? (
        <p className="text-xs text-[#92979E] py-3">
          No community reviews yet for {title}. Be the first to share your thoughts.
        </p>
      ) : (
        <div className="divide-y divide-[#24272B]">
          {sortedReviews.map((review) => {
            const isSpoilerRevealed = revealedSpoilers[review.id];
            return (
              <article key={review.id} className="py-5 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#111214] border border-[#24272B] flex items-center justify-center text-xs font-bold text-[#E4E5E7] shrink-0">
                      {review.authorName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <Link
                        href={`/profile/${review.authorUsername}`}
                        className="text-sm font-semibold text-[#E4E5E7] hover:underline truncate block"
                      >
                        {review.authorName}
                      </Link>
                      <div className="text-[11px] text-[#92979E]">
                        @{review.authorUsername} · {new Date(review.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-1 text-xs font-mono text-[#E4E5E7] shrink-0">
                    <Star className="w-3.5 h-3.5 fill-[#E4E5E7]" />
                    <span>{review.rating}.0</span>
                  </div>
                </div>

                {review.containsSpoilers && !isSpoilerRevealed ? (
                  <div className="p-3 rounded-lg bg-[#111214] border border-[#24272B] flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-xs text-[#92979E]">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#791B24]" />
                      Contains plot spoilers
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedSpoilers((prev) => ({ ...prev, [review.id]: true }))
                      }
                      className="text-xs font-semibold text-[#E4E5E7] hover:underline cursor-pointer"
                    >
                      Reveal
                    </button>
                  </div>
                ) : (
                  <div className="text-sm text-[#E4E5E7]/85 leading-relaxed">
                    <SafeReviewMarkdown content={review.reviewText} />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => onToggleLike(review.id)}
                      className="inline-flex items-center gap-1.5 text-xs text-[#92979E] hover:text-[#E4E5E7] transition-colors cursor-pointer"
                    >
                      <Heart className="w-3.5 h-3.5" />
                      <span>{review.likesCount}</span>
                    </button>
                    <ReactionPicker targetType="review" targetId={review.id} />
                  </div>
                  <button
                    type="button"
                    onClick={() => onReport(review.id)}
                    className="inline-flex items-center gap-1 text-[11px] text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                  >
                    <Flag className="w-3 h-3" />
                    <span>Report</span>
                  </button>
                </div>
                <ReviewCommentsSection reviewId={review.id} />
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
