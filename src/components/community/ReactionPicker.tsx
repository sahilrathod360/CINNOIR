"use client";

import { useState, useEffect } from "react";
import { Heart, Flame, ThumbsUp, Sparkles } from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";

interface ReactionPickerProps {
  targetType: "review" | "comment" | "list";
  targetId: string;
  initialCounts?: Record<string, number>;
}

const REACTION_CONFIGS = [
  { type: "heart", label: "Heart", icon: Heart, color: "text-[#E05362] hover:text-[#FF6B7D]" },
  { type: "fire", label: "Fire", icon: Flame, color: "text-[#E68A2E] hover:text-[#FFA142]" },
  { type: "like", label: "Approve", icon: ThumbsUp, color: "text-[#C5A46D] hover:text-[#DFCA9F]" },
  { type: "applause", label: "Applause", icon: Sparkles, color: "text-[#4A90E2] hover:text-[#64B5F6]" },
] as const;

export default function ReactionPicker({
  targetType,
  targetId,
  initialCounts,
}: ReactionPickerProps) {
  const { currentUser, openAuth } = useCinnoirStore();
  const [counts, setCounts] = useState<Record<string, number>>(
    initialCounts || { like: 0, fire: 0, heart: 0, applause: 0 }
  );
  const [userReactions, setUserReactions] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);

  // Is targetId a valid UUID (database items vs mock)
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(targetId);

  useEffect(() => {
    if (!isUuid) return;

    fetch(`/api/reactions?targetType=${targetType}&targetId=${encodeURIComponent(targetId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.counts) {
          setCounts(data.counts);
        }
        if (data?.userReactions && Array.isArray(data.userReactions)) {
          setUserReactions(new Set(data.userReactions));
        }
      })
      .catch(() => {});
  }, [targetType, targetId, isUuid]);

  const handleToggleReaction = async (reactionType: "like" | "fire" | "heart" | "applause") => {
    if (!currentUser) {
      openAuth("signin");
      return;
    }

    if (isLoading) return;

    const hasReacted = userReactions.has(reactionType);

    // Optimistic UI update
    setCounts((prev) => ({
      ...prev,
      [reactionType]: Math.max(0, (prev[reactionType] || 0) + (hasReacted ? -1 : 1)),
    }));

    setUserReactions((prev) => {
      const next = new Set(prev);
      if (hasReacted) {
        next.delete(reactionType);
      } else {
        next.add(reactionType);
      }
      return next;
    });

    if (!isUuid) return;

    setIsLoading(true);
    try {
      const res = await fetch("/api/reactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetId,
          reactionType,
        }),
      });

      if (!res.ok) {
        // Rollback on failure
        setCounts((prev) => ({
          ...prev,
          [reactionType]: Math.max(0, (prev[reactionType] || 0) + (hasReacted ? 1 : -1)),
        }));
        setUserReactions((prev) => {
          const next = new Set(prev);
          if (hasReacted) next.add(reactionType);
          else next.delete(reactionType);
          return next;
        });
      }
    } catch {
      // Rollback
      setCounts((prev) => ({
        ...prev,
        [reactionType]: Math.max(0, (prev[reactionType] || 0) + (hasReacted ? 1 : -1)),
      }));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {REACTION_CONFIGS.map(({ type, label, icon: Icon, color }) => {
        const count = counts[type] || 0;
        const isActive = userReactions.has(type);

        return (
          <button
            key={type}
            onClick={() => handleToggleReaction(type as "like" | "fire" | "heart" | "applause")}
            title={`${label} (${count})`}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              isActive
                ? "bg-[#C5A46D]/20 border border-[#C5A46D]/40 text-[#EDEAE3]"
                : "bg-white/5 hover:bg-white/10 border border-white/5 text-[#77777F]"
            }`}
          >
            <Icon
              className={`w-3.5 h-3.5 transition-transform active:scale-125 ${
                isActive ? color.split(" ")[0] + " fill-current" : color
              }`}
            />
            {count > 0 && <span className="text-[11px] tabular-nums">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
