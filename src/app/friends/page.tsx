"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Users,
  UserPlus,
  Search,
  Check,
  X,
  UserMinus,
  Clock,
  Shield,
  Loader2,
  ArrowRight,
  Lock,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";

interface FriendProfile {
  friendshipId?: string;
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  since?: string;
}

interface FriendRequestItem {
  requestId: string;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  createdAt: string;
}

interface SearchUserResult {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  isPrivate: boolean;
}

export default function FriendsPage() {
  const { currentUser, isAuthLoading, openAuth, showToast } = useCinnoirStore();

  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [incoming, setIncoming] = useState<FriendRequestItem[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequestItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [migrationRequired, setMigrationRequired] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchUserResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const loadFriendsData = useCallback(async () => {
    if (!currentUser) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch("/api/social/friends");
      if (res.ok) {
        const data = await res.json();
        setFriends(data.friends || []);
        setIncoming(data.incomingRequests || []);
        setOutgoing(data.outgoingRequests || []);
        setMigrationRequired(Boolean(data.migrationRequired));
      }
    } catch (err) {
      console.error("Failed to fetch friends:", err);
    } finally {
      setIsLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!isAuthLoading) {
      void loadFriendsData();
    }
  }, [isAuthLoading, loadFriendsData]);

  // Debounced user search
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/social/search?q=${encodeURIComponent(trimmed)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.users || []);
        }
      } catch {
        // Aborted or network error
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const handleAction = async (
    payload:
      | { action: "send_request"; targetUserId: string }
      | { action: "accept_request"; requestId: string }
      | { action: "reject_request"; requestId: string }
      | { action: "cancel_request"; requestId: string }
      | { action: "remove_friend"; friendId: string },
    targetId: string
  ) => {
    setActionId(targetId);
    try {
      const res = await fetch("/api/social/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("Action Failed", data.error || "Could not complete social action.", "crimson");
        return;
      }

      const labels: Record<string, string> = {
        send_request: data.status === "accepted" ? "You are now friends!" : "Friend request sent.",
        accept_request: "Friend request accepted!",
        reject_request: "Friend request declined.",
        cancel_request: "Outgoing request cancelled.",
        remove_friend: "Removed from your friends list.",
      };
      showToast("Social Circle Updated", labels[payload.action] || "Updated", "gold");
      await loadFriendsData();
    } catch {
      showToast("Network Error", "Could not connect to server.", "crimson");
    } finally {
      setActionId(null);
    }
  };

  const friendIdSet = new Set(friends.map((f) => f.id));
  const incomingUserMap = new Map(incoming.map((r) => [r.userId, r.requestId]));
  const outgoingUserMap = new Map(outgoing.map((r) => [r.userId, r.requestId]));

  return (
    <div className="w-full min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-10 relative z-1">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/8">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C5A46D]/15 border border-[#C5A46D]/30 text-[#C5A46D] text-[10px] font-semibold tracking-widest uppercase mb-3">
            <Users className="w-3.5 h-3.5" />
            <span>SOCIAL CINNOIR</span>
          </div>
          <h1 className="font-cinzel text-3xl sm:text-5xl font-bold text-[#EDEAE3]">
            FRIENDS & CIRCLE
          </h1>
          <p className="text-sm text-[#77777F] mt-2 max-w-2xl leading-relaxed">
            Connect with fellow cinephiles, explore mutual film libraries, and see your friends&apos; ratings and critiques directly on movie and TV pages.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono text-[#77777F]">
          <div className="px-4 py-2 rounded-xl bg-[#17171B] border border-white/8">
            <span className="text-[#C5A46D] font-bold">{friends.length}</span> Friends
          </div>
          {incoming.length > 0 && (
            <div className="px-4 py-2 rounded-xl bg-[#C5A46D]/15 border border-[#C5A46D]/40 text-[#C5A46D]">
              <span className="font-bold">{incoming.length}</span> Pending
            </div>
          )}
        </div>
      </div>

      {/* Unauthenticated Gate */}
      {!isAuthLoading && !currentUser ? (
        <div className="p-10 rounded-3xl bg-[#17171B] border border-white/8 text-center space-y-4 max-w-xl mx-auto">
          <div className="w-14 h-14 rounded-2xl bg-[#09090B] border border-[#C5A46D]/30 flex items-center justify-center mx-auto text-[#C5A46D]">
            <Lock className="w-6 h-6" />
          </div>
          <h2 className="font-cinzel text-xl font-bold text-[#EDEAE3]">
            Sign In to Connect with Friends
          </h2>
          <p className="text-xs text-[#77777F] leading-relaxed">
            Your CINNOIR social circle requires an authenticated account so friend requests, privacy settings, and ratings remain strictly isolated.
          </p>
          <button
            onClick={() => openAuth("signin")}
            className="px-6 py-2.5 rounded-xl bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] font-semibold text-xs uppercase tracking-wider cursor-pointer transition-all"
          >
            Sign In / Create Account
          </button>
        </div>
      ) : (
        <div className="space-y-10">
          {migrationRequired && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-3">
              <Shield className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
              <div>
                <span className="font-semibold block">Social Database Tables Pending Migration</span>
                <p className="text-amber-200/80 mt-0.5">
                  The new additive migration <code className="text-amber-300">20261125000001_social_friends_ai_and_ratings.sql</code> must be applied in Supabase to enable friend requests and mutual friendships. User search works immediately.
                </p>
              </div>
            </div>
          )}

          {/* User Discovery Search */}
          <section className="space-y-4">
            <h2 className="font-cinzel text-lg font-semibold text-[#EDEAE3] flex items-center gap-2">
              <Search className="w-4 h-4 text-[#C5A46D]" />
              <span>Discover Cinephiles</span>
            </h2>

            <div className="relative max-w-xl">
              <Search className="w-4 h-4 text-[#77777F] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by @username or display name (min. 2 characters)..."
                className="w-full pl-11 pr-10 py-3 rounded-xl bg-[#17171B] border border-white/10 text-sm text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
              />
              {isSearching && (
                <Loader2 className="w-4 h-4 text-[#C5A46D] animate-spin absolute right-4 top-1/2 -translate-y-1/2" />
              )}
            </div>

            {searchQuery.trim().length >= 2 && !isSearching && searchResults.length === 0 && (
              <p className="text-xs text-[#77777F]">No matching cinephiles found for &quot;{searchQuery}&quot;.</p>
            )}

            {searchResults.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {searchResults.map((u) => {
                  const isFriend = friendIdSet.has(u.id);
                  const incomingReqId = incomingUserMap.get(u.id);
                  const outgoingReqId = outgoingUserMap.get(u.id);
                  const busy = actionId === u.id || actionId === incomingReqId || actionId === outgoingReqId;

                  return (
                    <div
                      key={u.id}
                      className="p-4 rounded-2xl bg-[#17171B] border border-white/8 flex items-center justify-between gap-3"
                    >
                      <Link
                        href={`/profile/${u.username}`}
                        className="flex items-center gap-3 min-w-0 group"
                      >
                        <div className="w-11 h-11 rounded-full bg-[#09090B] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center relative">
                          {u.avatarUrl ? (
                            <Image src={u.avatarUrl} alt={u.displayName} fill className="object-cover" />
                          ) : (
                            <span className="font-cinzel text-sm font-bold text-[#C5A46D]">
                              {u.displayName.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] truncate transition-colors">
                            {u.displayName}
                          </div>
                          <div className="text-[11px] font-mono text-[#77777F] truncate">
                            @{u.username}
                          </div>
                        </div>
                      </Link>

                      <div className="shrink-0">
                        {isFriend ? (
                          <span className="px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-semibold">
                            Friends
                          </span>
                        ) : incomingReqId ? (
                          <button
                            disabled={busy}
                            onClick={() => handleAction({ action: "accept_request", requestId: incomingReqId }, incomingReqId)}
                            className="px-3 py-1.5 rounded-lg bg-[#C5A46D] hover:bg-[#DFCA9F] text-[#09090B] text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            Accept
                          </button>
                        ) : outgoingReqId ? (
                          <button
                            disabled={busy}
                            onClick={() => handleAction({ action: "cancel_request", requestId: outgoingReqId }, outgoingReqId)}
                            className="px-3 py-1.5 rounded-lg bg-[#222228] text-[#77777F] hover:text-[#EDEAE3] text-[11px] cursor-pointer disabled:opacity-50"
                          >
                            Pending
                          </button>
                        ) : (
                          <button
                            disabled={busy || migrationRequired}
                            onClick={() => handleAction({ action: "send_request", targetUserId: u.id }, u.id)}
                            className="px-3 py-1.5 rounded-lg bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] border border-white/10 text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Add</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Pending Requests (Incoming & Outgoing) */}
          {(incoming.length > 0 || outgoing.length > 0) && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {incoming.length > 0 && (
                <section className="p-6 rounded-2xl bg-[#17171B] border border-[#C5A46D]/30 space-y-4">
                  <h3 className="font-cinzel text-sm font-bold text-[#C5A46D] uppercase tracking-wider">
                    Incoming Friend Requests ({incoming.length})
                  </h3>
                  <div className="space-y-3">
                    {incoming.map((req) => (
                      <div
                        key={req.requestId}
                        className="p-3 rounded-xl bg-[#09090B]/70 border border-white/5 flex items-center justify-between gap-3"
                      >
                        <Link href={`/profile/${req.username}`} className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#17171B] border border-white/10 flex items-center justify-center text-xs font-bold text-[#C5A46D] shrink-0">
                            {req.displayName.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#EDEAE3] truncate">{req.displayName}</div>
                            <div className="text-[10px] font-mono text-[#77777F]">@{req.username}</div>
                          </div>
                        </Link>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            disabled={actionId === req.requestId}
                            onClick={() => handleAction({ action: "accept_request", requestId: req.requestId }, req.requestId)}
                            className="p-2 rounded-lg bg-[#C5A46D] text-[#09090B] hover:bg-[#DFCA9F] cursor-pointer disabled:opacity-50"
                            title="Accept Request"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            disabled={actionId === req.requestId}
                            onClick={() => handleAction({ action: "reject_request", requestId: req.requestId }, req.requestId)}
                            className="p-2 rounded-lg bg-[#222228] text-[#77777F] hover:text-red-400 cursor-pointer disabled:opacity-50"
                            title="Decline Request"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {outgoing.length > 0 && (
                <section className="p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4">
                  <h3 className="font-cinzel text-sm font-bold text-[#EDEAE3] uppercase tracking-wider flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#77777F]" />
                    <span>Sent Requests ({outgoing.length})</span>
                  </h3>
                  <div className="space-y-3">
                    {outgoing.map((req) => (
                      <div
                        key={req.requestId}
                        className="p-3 rounded-xl bg-[#09090B]/70 border border-white/5 flex items-center justify-between gap-3"
                      >
                        <Link href={`/profile/${req.username}`} className="flex items-center gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-full bg-[#17171B] border border-white/10 flex items-center justify-center text-xs font-bold text-[#C5A46D] shrink-0">
                            {req.displayName.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#EDEAE3] truncate">{req.displayName}</div>
                            <div className="text-[10px] font-mono text-[#77777F]">@{req.username}</div>
                          </div>
                        </Link>
                        <button
                          disabled={actionId === req.requestId}
                          onClick={() => handleAction({ action: "cancel_request", requestId: req.requestId }, req.requestId)}
                          className="px-3 py-1.5 rounded-lg bg-[#222228] text-[#77777F] hover:text-[#EDEAE3] text-[11px] cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* Friends List */}
          <section className="space-y-4">
            <h2 className="font-cinzel text-lg font-semibold text-[#EDEAE3]">
              Your Friends ({friends.length})
            </h2>

            {isLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-24 rounded-2xl bg-[#17171B] border border-white/5 animate-pulse" />
                ))}
              </div>
            ) : friends.length === 0 ? (
              <div className="p-10 rounded-2xl bg-[#17171B]/60 border border-white/5 text-center space-y-2">
                <Users className="w-8 h-8 text-[#77777F] mx-auto" />
                <p className="text-sm font-semibold text-[#EDEAE3]">No Friends Added Yet</p>
                <p className="text-xs text-[#77777F] max-w-md mx-auto">
                  Search for cinephiles above to send friend requests and compare film tastes.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {friends.map((f) => (
                  <div
                    key={f.id}
                    className="p-5 rounded-2xl bg-[#17171B] border border-white/8 hover:border-[#C5A46D]/30 transition-all flex flex-col justify-between gap-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <Link href={`/profile/${f.username}`} className="flex items-center gap-3 min-w-0 group">
                        <div className="w-12 h-12 rounded-full bg-[#09090B] border border-[#C5A46D]/30 overflow-hidden shrink-0 flex items-center justify-center relative">
                          {f.avatarUrl ? (
                            <Image src={f.avatarUrl} alt={f.displayName} fill className="object-cover" />
                          ) : (
                            <span className="font-cinzel text-base font-bold text-[#C5A46D]">
                              {f.displayName.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] truncate transition-colors">
                            {f.displayName}
                          </div>
                          <div className="text-[11px] font-mono text-[#77777F] truncate">
                            @{f.username}
                          </div>
                        </div>
                      </Link>
                      <button
                        disabled={actionId === f.id}
                        onClick={() => handleAction({ action: "remove_friend", friendId: f.id }, f.id)}
                        className="p-1.5 rounded-lg text-[#77777F] hover:text-red-400 hover:bg-white/5 transition-colors cursor-pointer"
                        title="Remove Friend"
                      >
                        <UserMinus className="w-4 h-4" />
                      </button>
                    </div>

                    {f.bio && (
                      <p className="text-xs text-[#77777F] line-clamp-2 leading-relaxed">{f.bio}</p>
                    )}

                    <Link
                      href={`/profile/${f.username}`}
                      className="text-xs text-[#C5A46D] hover:underline font-medium flex items-center gap-1 pt-2 border-t border-white/5"
                    >
                      <span>View Library & Ratings</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
