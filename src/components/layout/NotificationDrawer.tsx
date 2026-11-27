"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  X,
  Tv,
  Film,
  Sparkles,
  ArrowRight,
  Inbox,
  Heart,
  MessageSquare,
  UserPlus,
  Loader2,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";
import { createClient } from "@/lib/supabase/client";
import { NotificationItem } from "@/types";

interface DbNotificationRow {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at: string;
  link?: string | null;
  data?: { actorUsername?: string } | null;
  profiles?: {
    username?: string;
    display_name?: string;
    avatar_url?: string;
  } | null;
}

function mapDbNotification(n: DbNotificationRow): NotificationItem {
  const validTypes = new Set([
    "reminder",
    "release",
    "episode",
    "system",
    "social",
    "review_like",
    "comment",
    "reply",
    "follow",
  ]);
  const mappedType = validTypes.has(n.type)
    ? (n.type as NotificationItem["type"])
    : "system";

  return {
    id: n.id,
    title: n.title,
    message: n.message,
    timestamp: n.created_at,
    read: Boolean(n.is_read),
    type: mappedType,
    link: n.link || undefined,
    actorUsername: n.profiles?.username || n.data?.actorUsername || undefined,
    actorAvatar: n.profiles?.avatar_url || undefined,
  };
}

export default function NotificationDrawer() {
  const {
    currentUser,
    notifications,
    setNotifications,
    upsertNotification,
    isNotificationsOpen,
    closeNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearAllNotifications,
    showToast,
  } = useCinnoirStore();

  const drawerRef = useRef<HTMLDivElement>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const fetchNotifications = useCallback(
    async (offset = 0, append = false) => {
      if (!currentUser) return;
      try {
        const res = await fetch(`/api/notifications?limit=20&offset=${offset}`);
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data.notifications)) {
          const mapped = data.notifications.map(mapDbNotification);
          if (append) {
            const existingIds = new Set(useCinnoirStore.getState().notifications.map((n) => n.id));
            const merged = [
              ...useCinnoirStore.getState().notifications,
              ...mapped.filter((m: NotificationItem) => !existingIds.has(m.id)),
            ];
            setNotifications(merged);
          } else {
            setNotifications(mapped);
          }
          setHasMore(Boolean(data.hasMore));
        }
      } catch {
        // Ignore transient network errors
      }
    },
    [currentUser, setNotifications]
  );

  // Initial fetch + Supabase Realtime subscription + controlled visible-tab fallback polling
  useEffect(() => {
    if (!currentUser?.id) return;

    void fetchNotifications(0, false);

    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
    try {
      const supabase = createClient();
      channel = supabase
        .channel(`notifications:${currentUser.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${currentUser.id}`,
          },
          (payload) => {
            const row = payload.new as DbNotificationRow;
            if (row?.id) {
              const item = mapDbNotification(row);
              upsertNotification(item);
              showToast(item.title, item.message, "gold");
            }
          }
        )
        .subscribe();
    } catch {
      // Realtime unavailable; controlled polling fallback handles sync
    }

    const pollInterval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        void fetchNotifications(0, false);
      }
    }, 45_000);

    return () => {
      clearInterval(pollInterval);
      if (channel) {
        try {
          const supabase = createClient();
          void supabase.removeChannel(channel);
        } catch {
          // Ignore cleanup error
        }
      }
    };
  }, [currentUser?.id, fetchNotifications, upsertNotification, showToast]);

  // Refresh when drawer opens
  useEffect(() => {
    if (isNotificationsOpen && currentUser?.id) {
      void fetchNotifications(0, false);
    }
  }, [isNotificationsOpen, currentUser?.id, fetchNotifications]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isNotificationsOpen) {
        closeNotifications();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isNotificationsOpen, closeNotifications]);

  const handleMarkOneRead = async (id: string) => {
    markNotificationRead(id);
    if (currentUser && !id.startsWith("notif-")) {
      fetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "POST" }).catch(() => {});
    }
  };

  const handleMarkAllRead = async () => {
    markAllNotificationsRead();
    if (currentUser) {
      try {
        await fetch("/api/notifications/mark-all-read", { method: "POST" });
      } catch {
        // Local store already updated
      }
    }
  };

  const handleLoadMore = async () => {
    if (isLoadingMore) return;
    setIsLoadingMore(true);
    await fetchNotifications(notifications.length, true);
    setIsLoadingMore(false);
  };

  if (!isNotificationsOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const getIcon = (type: string) => {
    switch (type) {
      case "release":
        return <Film className="w-4 h-4 text-[#C5A46D]" />;
      case "episode":
        return <Tv className="w-4 h-4 text-[#C5A46D]" />;
      case "review_like":
        return <Heart className="w-4 h-4 text-[#C5A46D]" />;
      case "comment":
      case "reply":
        return <MessageSquare className="w-4 h-4 text-[#C5A46D]" />;
      case "social":
      case "follow":
        return <UserPlus className="w-4 h-4 text-[#C5A46D]" />;
      default:
        return <Sparkles className="w-4 h-4 text-[#C5A46D]" />;
    }
  };

  const formatTime = (isoString: string) => {
    try {
      const diffMs = Date.now() - new Date(isoString).getTime();
      const diffMins = Math.floor(diffMs / 60_000);
      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      return `${diffDays}d ago`;
    } catch {
      return "Recent";
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/70 backdrop-blur-md animate-fade-in">
      <div className="absolute inset-0" onClick={closeNotifications} aria-hidden="true" />

      <div
        ref={drawerRef}
        className="relative w-full max-w-md h-full bg-[#121215] border-l border-white/10 shadow-2xl flex flex-col z-10 animate-slide-in-right"
      >
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-white/8 flex items-center justify-between bg-[#17171B]/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#C5A46D]/30 flex items-center justify-center">
              <Bell className="w-4 h-4 text-[#C5A46D]" />
            </div>
            <div>
              <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">NOTIFICATIONS</h3>
              <p className="text-[11px] text-[#77777F]">
                {unreadCount > 0 ? `${unreadCount} unread alerts` : "All notifications caught up"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllRead}
                className="text-[11px] px-2.5 py-1 rounded-lg bg-white/5 hover:bg-[#C5A46D]/20 text-[#C5A46D] transition-colors flex items-center gap-1 font-mono cursor-pointer"
                title="Mark all as read"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Mark read</span>
              </button>
            )}
            <button
              onClick={closeNotifications}
              className="p-1.5 rounded-lg text-[#77777F] hover:text-[#EDEAE3] hover:bg-white/5 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Notification List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {notifications.length > 0 ? (
            <>
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-4 rounded-xl border transition-all ${
                    n.read
                      ? "bg-[#17171B]/30 border-white/5 text-[#77777F]"
                      : "bg-[#17171B] border-[#C5A46D]/25 text-[#EDEAE3] shadow-md"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#09090B] border border-white/10 flex items-center justify-center shrink-0 mt-0.5 overflow-hidden relative">
                        {n.actorAvatar ? (
                          <Image src={n.actorAvatar} alt={n.actorUsername || "User"} fill className="object-cover" />
                        ) : (
                          getIcon(n.type)
                        )}
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h4
                            className={`text-xs font-semibold truncate ${
                              n.read ? "text-[#EDEAE3]/80" : "text-[#EDEAE3]"
                            }`}
                          >
                            {n.title}
                          </h4>
                          {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D] shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[#77777F] leading-relaxed break-words">
                          {n.message}
                        </p>
                        <div className="flex items-center gap-3 pt-1 text-[10px] text-[#77777F] font-mono">
                          <span>{formatTime(n.timestamp)}</span>
                          {n.link && (
                            <Link
                              href={n.link}
                              onClick={() => {
                                void handleMarkOneRead(n.id);
                                closeNotifications();
                              }}
                              className="text-[#C5A46D] hover:underline flex items-center gap-0.5"
                            >
                              <span>View</span>
                              <ArrowRight className="w-2.5 h-2.5" />
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!n.read && (
                        <button
                          onClick={() => void handleMarkOneRead(n.id)}
                          className="p-1 rounded text-[#77777F] hover:text-[#C5A46D] hover:bg-white/5 transition-colors cursor-pointer"
                          title="Mark as read"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => deleteNotification(n.id)}
                        className="p-1 rounded text-[#77777F] hover:text-[#9C323D] hover:bg-white/5 transition-colors cursor-pointer"
                        title="Delete notification"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {hasMore && (
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className="w-full py-2.5 rounded-xl bg-[#17171B] border border-white/10 hover:border-[#C5A46D]/40 text-xs text-[#C5A46D] font-mono flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isLoadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isLoadingMore ? "Loading..." : "Load older notifications"}</span>
                </button>
              )}
            </>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#17171B] border border-white/10 flex items-center justify-center text-[#77777F]">
                <Inbox className="w-6 h-6" />
              </div>
              <h4 className="font-cinzel text-sm font-semibold text-[#EDEAE3]">NO NOTIFICATIONS</h4>
              <p className="text-xs text-[#77777F] max-w-xs leading-relaxed">
                Likes on your reviews, comments, friend requests, and release alerts will appear here in real time.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        {notifications.length > 0 && (
          <div className="p-4 border-t border-white/8 bg-[#17171B]/30 flex items-center justify-between text-xs text-[#77777F]">
            <span>{notifications.length} total entries</span>
            <button
              onClick={clearAllNotifications}
              className="text-[#77777F] hover:text-[#9C323D] transition-colors cursor-pointer"
            >
              Clear all history
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
