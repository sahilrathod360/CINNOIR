"use client";

import { useEffect, useRef, useState, useCallback, useMemo } from "react";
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

function isToday(iso: string): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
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
  const [filterTab, setFilterTab] = useState<"all" | "unread">("all");

  const viewer = currentUser?.id;
  const pending = useRef(new Map<number, Promise<void>>());
  const fetchNotifications = useCallback((offset = 0, append = false) => {
    if (!viewer) return Promise.resolve();
    const previous = pending.current.get(offset);
    if (previous) return previous;
    const request = fetch(`/api/notifications?limit=20&offset=${offset}`, {
      cache: "no-store", signal: AbortSignal.timeout(12000),
    }).then(res => res.ok ? res.json() : null).then(data => {
      const state = useCinnoirStore.getState();
      if (state.currentUser?.id !== viewer || !Array.isArray(data?.notifications)) return;
      if (pending.current.get(offset) !== request) return;
      const mapped: NotificationItem[] = data.notifications.map(mapDbNotification);
      const seen = new Set(state.notifications.map(n => n.id));
      setNotifications(append
        ? [...state.notifications, ...mapped.filter(item => !seen.has(item.id))]
        : mapped);
      setHasMore(Boolean(data.hasMore));
    }).catch(() => {}).finally(() => {
      if (pending.current.get(offset) === request) pending.current.delete(offset);
    });
    pending.current.set(offset, request);
    return request;
  }, [viewer, setNotifications]);

  useEffect(() => {
    if (!viewer) return;
    const requests = pending.current;
    void fetchNotifications(0, false);

    let channel: ReturnType<ReturnType<typeof createClient>["channel"]> | null = null;
    try {
      const supabase = createClient();
      channel = supabase
        .channel(`notifications:${viewer}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${viewer}`,
          },
          (payload) => {
            const row = payload.new as DbNotificationRow;
            if (row?.id && useCinnoirStore.getState().currentUser?.id === viewer) {
              const item = mapDbNotification(row);
              upsertNotification(item);
              showToast(item.title, item.message, "gold");
            }
          }
        )
        .subscribe();
    } catch {
      // Realtime unavailable
    }

    const pollInterval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        void fetchNotifications(0, false);
      }
    }, 45_000);

    return () => {
      requests.clear();
      clearInterval(pollInterval);
      if (channel) {
        try {
          const supabase = createClient();
          void supabase.removeChannel(channel);
        } catch {
          // Ignore cleanup
        }
      }
    };
  }, [viewer, fetchNotifications, upsertNotification, showToast]);

  useEffect(() => {
    if (isNotificationsOpen && currentUser?.id) {
      void fetchNotifications(0, false);
    }
  }, [isNotificationsOpen, currentUser?.id, fetchNotifications]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isNotificationsOpen) closeNotifications();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isNotificationsOpen, closeNotifications]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const visibleNotifications = useMemo(
    () => (filterTab === "unread" ? notifications.filter((n) => !n.read) : notifications),
    [notifications, filterTab]
  );

  const todayList = useMemo(
    () => visibleNotifications.filter((n) => isToday(n.timestamp)),
    [visibleNotifications]
  );
  const earlierList = useMemo(
    () => visibleNotifications.filter((n) => !isToday(n.timestamp)),
    [visibleNotifications]
  );

  if (!isNotificationsOpen) return null;

  const handleMarkOneRead = async (id: string) => {
    markNotificationRead(id);
    if (currentUser && !id.startsWith("notif-")) {
      fetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: "POST" }).catch(() => {});
    }
  };

  const handleMarkAllRead = async () => {
    markAllNotificationsRead();
    if (currentUser) {
      fetch("/api/notifications/mark-all-read", { method: "POST" }).catch(() => {});
    }
  };

  const handleLoadMore = async () => {
    if (isLoadingMore) return;
    setIsLoadingMore(true);
    await fetchNotifications(notifications.length, true);
    setIsLoadingMore(false);
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "release":
        return <Film className="w-4 h-4 text-[#A62633]" />;
      case "episode":
        return <Tv className="w-4 h-4 text-[#A62633]" />;
      case "review_like":
        return <Heart className="w-4 h-4 text-[#A62633]" />;
      case "comment":
      case "reply":
        return <MessageSquare className="w-4 h-4 text-[#A62633]" />;
      case "social":
      case "follow":
        return <UserPlus className="w-4 h-4 text-[#A62633]" />;
      default:
        return <Sparkles className="w-4 h-4 text-[#A62633]" />;
    }
  };

  const renderItem = (notif: NotificationItem) => (
    <div
      key={notif.id}
      className={`p-3.5 rounded-xl border transition-colors ${
        notif.read
          ? "bg-[#0C0D0F] border-white/[0.05]"
          : "bg-[#151619] border-[#A62633]/35"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-[#181A1E] border border-white/[0.08] overflow-hidden shrink-0 flex items-center justify-center">
          {notif.actorAvatar ? (
            <Image
              src={notif.actorAvatar}
              alt={notif.actorUsername || "User"}
              width={36}
              height={36}
              className="object-cover w-full h-full"
            />
          ) : (
            getIcon(notif.type)
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold text-[#E4E5E7] leading-snug">{notif.title}</p>
            {!notif.read && (
              <span className="w-2 h-2 rounded-full bg-[#A62633] shrink-0 mt-1" />
            )}
          </div>
          <p className="text-xs text-[#92979E] leading-relaxed">{notif.message}</p>
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] font-mono text-[#92979E]/80">
              {new Date(notif.timestamp).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
            <div className="flex items-center gap-2">
              {notif.link && (
                <Link
                  href={notif.link}
                  onClick={() => {
                    void handleMarkOneRead(notif.id);
                    closeNotifications();
                  }}
                  className="text-[11px] font-medium text-[#E4E5E7] hover:underline"
                >
                  View →
                </Link>
              )}
              {!notif.read && (
                <button
                  type="button"
                  onClick={() => handleMarkOneRead(notif.id)}
                  title="Mark as read"
                  className="p-1 rounded text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => deleteNotification(notif.id)}
                title="Dismiss"
                className="p-1 rounded text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className="fixed inset-0 z-[120] flex justify-end bg-black/75 backdrop-blur-sm"
      onClick={closeNotifications}
    >
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        className="w-full max-w-md h-full bg-[#111214] border-l border-white/10 flex flex-col text-[#E4E5E7]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-[#A62633]" />
            <h2 className="text-base font-semibold">Activity Inbox</h2>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded bg-[#791B24] text-[11px] font-mono text-white">
                {unreadCount}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={closeNotifications}
            aria-label="Close notifications"
            className="p-1.5 rounded-lg text-[#92979E] hover:text-[#E4E5E7] hover:bg-[#181A1E] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Controls */}
        <div className="px-5 py-2.5 border-b border-white/[0.06] flex items-center justify-between gap-2 bg-[#0C0D0F]">
          <div className="inline-flex items-center p-0.5 rounded-lg bg-[#111214] border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setFilterTab("all")}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                filterTab === "all" ? "bg-[#24272B] text-[#E4E5E7]" : "text-[#92979E]"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilterTab("unread")}
              className={`px-3 py-1 rounded-md text-xs font-medium cursor-pointer ${
                filterTab === "unread" ? "bg-[#24272B] text-[#E4E5E7]" : "text-[#92979E]"
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="text-xs text-[#92979E] hover:text-[#E4E5E7] inline-flex items-center gap-1 cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
            {notifications.length > 0 && (
              <button
                type="button"
                onClick={clearAllNotifications}
                className="text-xs text-[#92979E] hover:text-[#E4E5E7] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {visibleNotifications.length === 0 ? (
            <div className="py-20 text-center space-y-2.5">
              <Inbox className="w-8 h-8 text-[#92979E]/40 mx-auto" />
              <p className="text-sm font-medium text-[#E4E5E7]">
                {filterTab === "unread" ? "No unread notifications" : "No activity yet"}
              </p>
              <p className="text-xs text-[#92979E] max-w-xs mx-auto">
                Friend requests, review likes, replies, and tracked release alerts will appear here.
              </p>
            </div>
          ) : (
            <>
              {todayList.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-[11px] font-mono uppercase tracking-widest text-[#92979E]">
                    Today
                  </h3>
                  <div className="space-y-2">{todayList.map(renderItem)}</div>
                </section>
              )}

              {earlierList.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-[11px] font-mono uppercase tracking-widest text-[#92979E]">
                    Earlier
                  </h3>
                  <div className="space-y-2">{earlierList.map(renderItem)}</div>
                </section>
              )}

              {hasMore && (
                <button
                  type="button"
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                  className="w-full py-2.5 rounded-lg bg-[#181A1E] hover:bg-[#24272B] text-xs font-medium text-[#E4E5E7] flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isLoadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isLoadingMore ? "Loading..." : "Load Earlier"}</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
