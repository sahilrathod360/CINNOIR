"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Users, Star, MessageSquare } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { SafeReviewMarkdown } from "./RichReviewEditor";

interface FriendTitleActivityItem {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  rating: number | null;
  ratedAt: string | null;
  review: {
    id: string;
    title: string;
    text: string;
    containsSpoilers: boolean;
    createdAt: string;
  } | null;
}

export default function FriendsTitleActivity({ mediaId }: { mediaId: string }) {
  const { currentUser, userRatings } = useCinnoirStore();
  const activityKey = currentUser && mediaId ? JSON.stringify([currentUser.id, mediaId]) : null;
  const [activity, setActivity] = useState<{ key: string; items: FriendTitleActivityItem[] } | null>(null);
  const friendsActivity = activity?.key === activityKey ? activity?.items ?? [] : [];
  const loading = Boolean(activityKey && activity?.key !== activityKey);

  const localRating = userRatings[mediaId]?.rating;

  useEffect(() => {
    if (!activityKey) return;
    const controller = new AbortController();
    fetch(`/api/social/title-activity?mediaId=${encodeURIComponent(mediaId)}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!controller.signal.aborted) {
          setActivity({ key: activityKey, items: Array.isArray(data?.friendsActivity) ? data.friendsActivity : [] });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setActivity({ key: activityKey, items: [] });
      });

    return () => controller.abort();
  }, [activityKey, mediaId]);

  if (!currentUser) return null;

  return (
    <section className="p-5 sm:p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#C5A46D]" />
          <h3 className="font-cinzel text-sm sm:text-base font-bold text-[#EDEAE3]">
            FRIENDS & YOUR CIRCLE
          </h3>
        </div>
        {localRating ? (
          <div className="text-xs font-mono text-[#C5A46D] flex items-center gap-1.5">
            <span>Your Rating:</span>
            <span className="font-bold">{Number(localRating).toFixed(1)}/5</span>
          </div>
        ) : (
          <Link href="/friends" className="text-[11px] text-[#77777F] hover:text-[#C5A46D] transition-colors">
            Manage Friends →
          </Link>
        )}
      </div>

      {loading ? (
        <div className="text-xs text-[#77777F] py-2">Checking friends&apos; ratings...</div>
      ) : friendsActivity.length === 0 ? (
        <div className="text-xs text-[#77777F] py-2 flex items-center justify-between gap-3">
          <span>None of your friends have rated or reviewed this title yet.</span>
          <Link href="/friends" className="text-[#C5A46D] hover:underline shrink-0">
            Find Friends
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {friendsActivity.map((item) => (
            <div
              key={item.userId}
              className="p-3.5 rounded-xl bg-[#09090B]/60 border border-white/5 space-y-2"
            >
              <div className="flex items-center justify-between gap-3">
                <Link
                  href={`/profile/${item.username}`}
                  className="flex items-center gap-2.5 group min-w-0"
                >
                  <div className="w-8 h-8 rounded-full bg-[#17171B] border border-white/10 overflow-hidden relative flex items-center justify-center shrink-0">
                    {item.avatarUrl ? (
                      <Image src={item.avatarUrl} alt={item.displayName} fill className="object-cover" />
                    ) : (
                      <span className="font-cinzel text-xs font-bold text-[#C5A46D]">
                        {item.displayName.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] block truncate">
                      {item.displayName}
                    </span>
                    <span className="text-[10px] font-mono text-[#77777F]">@{item.username}</span>
                  </div>
                </Link>

                {item.rating !== null && (
                  <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-xs font-mono font-bold shrink-0">
                    <Star className="w-3 h-3 fill-[#C5A46D]" />
                    <span>{item.rating.toFixed(1)}/5</span>
                  </div>
                )}
              </div>

              {item.review && (
                <div className="pt-2 border-t border-white/5 text-xs">
                  {item.review.containsSpoilers ? (
                    <span className="text-[11px] text-amber-400 flex items-center gap-1">
                      <MessageSquare className="w-3 h-3" />
                      Published a spoiler-tagged critique (view below)
                    </span>
                  ) : (
                    <SafeReviewMarkdown content={item.review.text} />
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
