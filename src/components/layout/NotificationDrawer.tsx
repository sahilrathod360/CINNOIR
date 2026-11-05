"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  X,
  Calendar,
  Tv,
  Film,
  Sparkles,
  ArrowRight,
  Inbox,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";

export default function NotificationDrawer() {
  const {
    notifications,
    isNotificationsOpen,
    closeNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearAllNotifications,
  } = useCinnoirStore();

  const drawerRef = useRef<HTMLDivElement>(null);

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

  // Sync real notifications from backend on open
  useEffect(() => {
    if (isNotificationsOpen) {
      fetch("/api/notifications")
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.notifications && Array.isArray(data.notifications)) {
            data.notifications.forEach((n: { id: string; title: string; message: string; type: string; is_read: boolean; created_at: string; link?: string }) => {
              if (!notifications.some((existing) => existing.id === n.id)) {
                useCinnoirStore.getState().addNotification({
                  title: n.title,
                  message: n.message,
                  type: (["system", "release", "episode", "reminder"].includes(n.type) ? n.type : "system") as "system" | "release" | "episode" | "reminder",
                  link: n.link,
                });
              }
            });
          }
        })
        .catch(() => {});
    }
  }, [isNotificationsOpen, notifications]);

  const handleMarkAllRead = async () => {
    markAllNotificationsRead();
    try {
      await fetch("/api/notifications/mark-all-read", { method: "POST" });
    } catch {
      // Local store already updated
    }
  };

  if (!isNotificationsOpen) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  const getIcon = (type: string) => {
    switch (type) {
      case "release":
        return <Film className="w-4 h-4 text-[#C5A46D]" />;
      case "episode":
        return <Tv className="w-4 h-4 text-[#C5A46D]" />;
      default:
        return <Sparkles className="w-4 h-4 text-[#C5A46D]" />;
    }
  };

  const formatTime = (isoString: string) => {
    try {
      const diffMs = Date.now() - new Date(isoString).getTime();
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      if (diffHours < 1) return "Just now";
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      return `${diffDays}d ago`;
    } catch {
      return "Recent";
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-black/70 backdrop-blur-md animate-fade-in">
      {/* Click outside to close */}
      <div
        className="absolute inset-0"
        onClick={closeNotifications}
        aria-hidden="true"
      />

      {/* Drawer Container */}
      <div
        ref={drawerRef}
        className="relative w-full max-w-md h-full bg-[#121215] border-l border-white/10 shadow-2xl flex flex-col z-10 animate-slide-in-right"
      >
        {/* Header */}
        <div className="p-6 border-b border-white/8 flex items-center justify-between bg-[#17171B]/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-[#C5A46D]/30 flex items-center justify-center">
              <Bell className="w-4 h-4 text-[#C5A46D]" />
            </div>
            <div>
              <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
                NOTIFICATIONS
              </h3>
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
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 rounded-xl border transition-all ${
                  n.read
                    ? "bg-[#17171B]/30 border-white/5 text-[#77777F]"
                    : "bg-[#17171B] border-[#C5A46D]/20 text-[#EDEAE3] shadow-md"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#09090B] border border-white/10 flex items-center justify-center shrink-0 mt-0.5">
                      {getIcon(n.type)}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4
                          className={`text-xs font-semibold ${
                            n.read ? "text-[#EDEAE3]/80" : "text-[#EDEAE3]"
                          }`}
                        >
                          {n.title}
                        </h4>
                        {!n.read && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
                        )}
                      </div>
                      <p className="text-[11px] text-[#77777F] leading-relaxed">
                        {n.message}
                      </p>
                      <div className="flex items-center gap-3 pt-1 text-[10px] text-[#77777F] font-mono">
                        <span>{formatTime(n.timestamp)}</span>
                        {n.link && (
                          <Link
                            href={n.link}
                            onClick={closeNotifications}
                            className="text-[#C5A46D] hover:underline flex items-center gap-0.5"
                          >
                            <span>View</span>
                            <ArrowRight className="w-2.5 h-2.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-1 shrink-0">
                    {!n.read && (
                      <button
                        onClick={() => markNotificationRead(n.id)}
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
            ))
          ) : (
            /* Empty State */
            <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-[#17171B] border border-white/10 flex items-center justify-center text-[#77777F]">
                <Inbox className="w-6 h-6" />
              </div>
              <h4 className="font-cinzel text-sm font-semibold text-[#EDEAE3]">
                NO NOTIFICATIONS
              </h4>
              <p className="text-xs text-[#77777F] max-w-xs leading-relaxed">
                When you activate release reminders in NOIRTRACKER or your tracked series air new episodes, alerts will appear here.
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
