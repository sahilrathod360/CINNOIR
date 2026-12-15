"use client";

import { useState, useEffect, useRef } from "react";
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
  Sparkles,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";

interface FriendProfile {
  friendshipId?: string;
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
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

interface SuggestedFriend {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bio: string;
  sharedGenres: string[];
  sharedTitles: string[];
  reason: string;
  evidenceLevel: "strong" | "moderate";
}

export default function ProfileFriendsTab() {
  const viewer = useCinnoirStore(state => state.currentUser?.id);
  return <FriendsContent key={viewer ?? "guest"} />;
}

function FriendsContent() {
  const { currentUser, showToast } = useCinnoirStore();
  const viewerId = currentUser?.id;
  const searchVersion = useRef(0);
  const comparisonVersion = useRef(0);

  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [incoming, setIncoming] = useState<FriendRequestItem[]>([]);
  const [outgoing, setOutgoing] = useState<FriendRequestItem[]>([]);
  const [isLoading, setIsLoading] = useState(Boolean(viewerId));
  const [migrationRequired, setMigrationRequired] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchUserResult[]>([]);
  const [hasMoreUsers, setHasMoreUsers] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<SuggestedFriend[]>([]);
  const [suggestionsMessage, setSuggestionsMessage] = useState<string | null>(null);
  const [compatLoading, setCompatLoading] = useState(false);
  const [compatError, setCompatError] = useState("");
  const [compatData, setCompatData] = useState<{
    friend: { id: string; username: string; displayName: string };
    compatibility: {
      sufficientEvidence: boolean;
      compatibilityScore: number | null;
      statusMessage: string;
      calculationBreakdown: string | null;
      sharedRatedCount: number;
      sharedFavorites: Array<{ mediaId: string; title: string }>;
      similarRatings: Array<{ mediaId: string; title: string; myRating: number; friendRating: number }>;
      opinionDifferences: Array<{ mediaId: string; title: string; myRating: number; friendRating: number; gap: number }>;
      sharedGenres: string[];
      differentGenres: { mineOnly: string[]; friendOnly: string[] };
      commonDirectors: string[];
      commonActors: string[];
    };
    unwatchedForBoth: Array<{ id: string; slug: string; title: string; releaseYear: number; communityRating: number }>;
  } | null>(null);

  const handleCompareTaste = async (friendId: string) => {
    const version = ++comparisonVersion.current;
    setCompatData(null);
    setCompatLoading(true);
    setCompatError("");
    try {
      const res = await fetch(`/api/social/compatibility?friendId=${encodeURIComponent(friendId)}`, { cache: "no-store", signal: AbortSignal.timeout(15000) });
      const d = await res.json();
      if (version !== comparisonVersion.current) return;
      if (!res.ok) {
        throw new Error(d?.error || "Could not load compatibility.");
      }
      setCompatData(d);
    } catch (err) {
      if (version !== comparisonVersion.current) return;
      setCompatError(err instanceof Error ? err.message : "Could not compare taste.");
      setCompatData(null);
    } finally {
      if (version === comparisonVersion.current) setCompatLoading(false);
    }
  };

  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!viewerId) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)]);
    const read = async (url: string) => {
      const response = await fetch(url, { signal, cache: "no-store" });
      if (!response.ok) throw new Error("Social data unavailable");
      return response.json();
    };
    void read("/api/social/friends").then(data => {
      if (controller.signal.aborted) return;
      setFriends(data.friends || []);
      setIncoming(data.incomingRequests || []);
      setOutgoing(data.outgoingRequests || []);
      setMigrationRequired(Boolean(data.migrationRequired));
    }).catch(() => {
      if (!controller.signal.aborted) showToast("Network Error", "Could not refresh friends.", "crimson");
    }).finally(() => {
      if (!controller.signal.aborted) setIsLoading(false);
    });
    void read("/api/social/suggestions").then(data => {
      if (controller.signal.aborted) return;
      setSuggestions(data.suggestions || []);
      setSuggestionsMessage(data.message || null);
    }).catch(() => {});
    return () => controller.abort();
  }, [viewerId, revision, showToast]);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;
    const version = searchVersion.current;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/social/search?q=${encodeURIComponent(trimmed)}&limit=15&offset=0`, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
        });
        const data = await res.json();
        if (version !== searchVersion.current || controller.signal.aborted) return;
        if (res.ok) {
          setSearchResults(data.users || []);
          setHasMoreUsers(Boolean(data.hasMore));
        } else {
          setSearchError(data.error || "Unable to search users right now.");
          setSearchResults([]);
        }
      } catch (err) {
        if (version === searchVersion.current && (err as Error)?.name !== "AbortError") {
          setSearchError("Network error while searching users.");
        }
      } finally {
        if (version === searchVersion.current && !controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchQuery]);

  const loadMoreSearch = async () => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2 || isSearching) return;
    const version = searchVersion.current;
    setIsSearching(true);
    try {
      const res = await fetch(
        `/api/social/search?q=${encodeURIComponent(trimmed)}&limit=15&offset=${searchResults.length}`,
        { signal: AbortSignal.timeout(12000), cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        if (version !== searchVersion.current) return;
        setSearchResults((prev) => [...prev, ...(data.users || [])]);
        setHasMoreUsers(Boolean(data.hasMore));
      }
    } catch {
      if (version === searchVersion.current) setSearchError("Network error while searching users.");
    } finally {
      if (version === searchVersion.current) setIsSearching(false);
    }
  };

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
      setRevision(n => n + 1);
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
    <div className="space-y-8 animate-fade-in">
      {migrationRequired && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-3">
          <Shield className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
          <div>
            <span className="font-semibold block">Social Database Tables Pending Migration</span>
            <p className="text-amber-200/80 mt-0.5">
              Apply <code className="text-amber-300">20261125000001_social_friends_ai_and_ratings.sql</code> in Supabase SQL Editor to enable friend requests and mutual friendships.
            </p>
          </div>
        </div>
      )}

      {/* Search Users */}
      <div className="p-5 sm:p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-cinzel text-base font-bold text-[#EDEAE3] flex items-center gap-2">
            <Search className="w-4 h-4 text-[#C5A46D]" />
            <span>Find & Add Friends</span>
          </h3>
          <span className="text-xs font-mono text-[#77777F]">{friends.length} Friends</span>
        </div>

        <div className="relative max-w-xl">
          <Search className="w-4 h-4 text-[#77777F] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              searchVersion.current++;
              setSearchResults([]);
              setHasMoreUsers(false);
              setSearchError(null);
              setIsSearching(e.target.value.trim().length >= 2);
              setSearchQuery(e.target.value);
            }}
            placeholder="Search cinephiles by @username or name (min. 2 chars)..."
            className="w-full pl-11 pr-10 py-2.5 rounded-xl bg-[#09090B] border border-white/10 text-xs sm:text-sm text-[#EDEAE3] placeholder-[#77777F] focus:outline-none focus:border-[#C5A46D]"
          />
          {isSearching && (
            <Loader2 className="w-4 h-4 text-[#C5A46D] animate-spin absolute right-4 top-1/2 -translate-y-1/2" />
          )}
        </div>

        {searchError && (
          <p className="text-xs text-red-400">{searchError}</p>
        )}

        {searchQuery.trim().length >= 2 && !isSearching && !searchError && searchResults.length === 0 && (
          <p className="text-xs text-[#77777F]">No matching users found for &quot;{searchQuery}&quot;.</p>
        )}

        {searchResults.length > 0 && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {searchResults.map((u) => {
                const isFriend = friendIdSet.has(u.id);
                const incomingReqId = incomingUserMap.get(u.id);
                const outgoingReqId = outgoingUserMap.get(u.id);
                const busy = actionId === u.id || actionId === incomingReqId || actionId === outgoingReqId;

                return (
                  <div
                    key={u.id}
                    className="p-3.5 rounded-xl bg-[#09090B]/70 border border-white/8 flex items-center justify-between gap-3 min-w-0"
                  >
                    <Link href={`/profile/${u.username}`} className="flex items-center gap-2.5 min-w-0 group">
                      <div className="w-10 h-10 rounded-full bg-[#17171B] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center relative">
                        {u.avatarUrl ? (
                          <Image src={u.avatarUrl} alt={u.displayName} fill className="object-cover" />
                        ) : (
                          <span className="font-cinzel text-xs font-bold text-[#C5A46D]">
                            {u.displayName.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] truncate">
                          {u.displayName}
                        </div>
                        <div className="text-[10px] font-mono text-[#77777F] truncate">@{u.username}</div>
                      </div>
                    </Link>

                    <div className="shrink-0">
                      {isFriend ? (
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-semibold">
                          Friends
                        </span>
                      ) : incomingReqId ? (
                        <button
                          disabled={busy}
                          onClick={() => void handleAction({ action: "accept_request", requestId: incomingReqId }, incomingReqId)}
                          className="px-2.5 py-1 rounded-lg bg-[#C5A46D] text-[#09090B] text-[10px] font-semibold cursor-pointer"
                        >
                          Accept
                        </button>
                      ) : outgoingReqId ? (
                        <button
                          disabled={busy}
                          onClick={() => void handleAction({ action: "cancel_request", requestId: outgoingReqId }, outgoingReqId)}
                          className="px-2.5 py-1 rounded-lg bg-[#222228] text-[#77777F] hover:text-[#EDEAE3] text-[10px] cursor-pointer"
                        >
                          Pending
                        </button>
                      ) : (
                        <button
                          disabled={busy || migrationRequired}
                          onClick={() => void handleAction({ action: "send_request", targetUserId: u.id }, u.id)}
                          className="px-2.5 py-1 rounded-lg bg-[#222228] hover:bg-[#C5A46D] text-[#EDEAE3] hover:text-[#09090B] border border-white/10 text-[10px] font-semibold flex items-center gap-1 cursor-pointer transition-all disabled:opacity-50"
                        >
                          <UserPlus className="w-3 h-3" />
                          <span>Add</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            {hasMoreUsers && (
              <button
                type="button"
                onClick={loadMoreSearch}
                className="text-xs text-[#C5A46D] hover:underline font-mono cursor-pointer"
              >
                Load more matching users →
              </button>
            )}
          </div>
        )}
      </div>

      {/* Taste-Based Friend Discovery */}
      {currentUser && !migrationRequired && (
        <div className="p-5 sm:p-6 rounded-2xl bg-[#17171B] border border-white/8 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-cinzel text-base font-bold text-[#EDEAE3] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent)]" />
              <span>Taste-Based Friend Suggestions</span>
            </h3>
            <span className="text-[11px] font-mono text-[#77777F]">
              {suggestions.length > 0 ? `${suggestions.length} matches` : "Evidence-based"}
            </span>
          </div>

          {suggestions.length === 0 ? (
            <p className="text-xs text-[#8E8E98]">
              {suggestionsMessage || "Not enough shared public taste evidence across other accounts yet."}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {suggestions
                .filter((s) => !friendIdSet.has(s.id) && !outgoingUserMap.has(s.id))
                .map((s) => {
                  const busy = actionId === s.id;
                  return (
                    <div
                      key={s.id}
                      className="p-3.5 rounded-xl bg-[#09090B]/70 border border-white/8 flex items-start justify-between gap-3"
                    >
                      <Link href={`/profile/${s.username}`} className="flex items-start gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#222228] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center text-xs font-bold text-[var(--accent)]">
                          {s.avatarUrl ? (
                            <Image src={s.avatarUrl} alt={s.displayName} width={40} height={40} className="object-cover w-full h-full" />
                          ) : (
                            s.displayName.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-semibold text-[#EDEAE3] truncate hover:text-[var(--accent)]">
                            {s.displayName}
                          </div>
                          <div className="text-[11px] text-[#77777F] font-mono truncate">@{s.username}</div>
                          <p className="text-[11px] text-[#A1A1AA] line-clamp-2">{s.reason}</p>
                        </div>
                      </Link>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleAction({ action: "send_request", targetUserId: s.id }, s.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#222228] hover:bg-[var(--accent)] text-[#EDEAE3] hover:text-[var(--accent-fg)] border border-white/10 text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer transition-colors disabled:opacity-50"
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>Add</span>
                      </button>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}

      {/* Pending Requests */}
      {(incoming.length > 0 || outgoing.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {incoming.length > 0 && (
            <div className="p-5 rounded-2xl bg-[#17171B] border border-[#C5A46D]/30 space-y-3">
              <h4 className="font-cinzel text-xs font-bold text-[#C5A46D] uppercase tracking-wider">
                Incoming Requests ({incoming.length})
              </h4>
              <div className="space-y-2.5">
                {incoming.map((req) => (
                  <div
                    key={req.requestId}
                    className="p-3 rounded-xl bg-[#09090B]/70 border border-white/5 flex items-center justify-between gap-3"
                  >
                    <Link href={`/profile/${req.username}`} className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[#17171B] border border-white/10 flex items-center justify-center text-xs font-bold text-[#C5A46D] shrink-0">
                        {req.displayName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#EDEAE3] truncate">{req.displayName}</div>
                        <div className="text-[10px] font-mono text-[#77777F]">@{req.username}</div>
                      </div>
                    </Link>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        disabled={actionId === req.requestId}
                        onClick={() => void handleAction({ action: "accept_request", requestId: req.requestId }, req.requestId)}
                        className="p-1.5 rounded-lg bg-[#C5A46D] text-[#09090B] hover:bg-[#DFCA9F] cursor-pointer"
                        title="Accept"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        disabled={actionId === req.requestId}
                        onClick={() => void handleAction({ action: "reject_request", requestId: req.requestId }, req.requestId)}
                        className="p-1.5 rounded-lg bg-[#222228] text-[#77777F] hover:text-red-400 cursor-pointer"
                        title="Decline"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {outgoing.length > 0 && (
            <div className="p-5 rounded-2xl bg-[#17171B] border border-white/8 space-y-3">
              <h4 className="font-cinzel text-xs font-bold text-[#EDEAE3] uppercase tracking-wider flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-[#77777F]" />
                <span>Outgoing Requests ({outgoing.length})</span>
              </h4>
              <div className="space-y-2.5">
                {outgoing.map((req) => (
                  <div
                    key={req.requestId}
                    className="p-3 rounded-xl bg-[#09090B]/70 border border-white/5 flex items-center justify-between gap-3"
                  >
                    <Link href={`/profile/${req.username}`} className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[#17171B] border border-white/10 flex items-center justify-center text-xs font-bold text-[#C5A46D] shrink-0">
                        {req.displayName.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#EDEAE3] truncate">{req.displayName}</div>
                        <div className="text-[10px] font-mono text-[#77777F]">@{req.username}</div>
                      </div>
                    </Link>
                    <button
                      disabled={actionId === req.requestId}
                      onClick={() => void handleAction({ action: "cancel_request", requestId: req.requestId }, req.requestId)}
                      className="px-2.5 py-1 rounded-lg bg-[#222228] text-[#77777F] hover:text-[#EDEAE3] text-[10px] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Friends List */}
      <div className="space-y-3">
        <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">
          Friends List ({friends.length})
        </h3>
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-2xl bg-[#17171B] border border-white/5 animate-pulse" />
            ))}
          </div>
        ) : friends.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#17171B]/60 border border-white/5 text-center space-y-2">
            <Users className="w-7 h-7 text-[#77777F] mx-auto" />
            <p className="text-sm font-semibold text-[#EDEAE3]">No Friends Added Yet</p>
            <p className="text-xs text-[#77777F] max-w-md mx-auto">
              Use the search bar above to discover cinephiles and send friend requests.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {friends.map((f) => (
              <div
                key={f.id}
                className="p-4 rounded-2xl bg-[#17171B] border border-white/8 hover:border-[#C5A46D]/30 transition-all flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/profile/${f.username}`} className="flex items-center gap-3 min-w-0 group">
                    <div className="w-11 h-11 rounded-full bg-[#09090B] border border-[#C5A46D]/30 overflow-hidden shrink-0 flex items-center justify-center relative">
                      {f.avatarUrl ? (
                        <Image src={f.avatarUrl} alt={f.displayName} fill className="object-cover" />
                      ) : (
                        <span className="font-cinzel text-sm font-bold text-[#C5A46D]">
                          {f.displayName.charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] truncate">
                        {f.displayName}
                      </div>
                      <div className="text-[10px] font-mono text-[#77777F] truncate">@{f.username}</div>
                    </div>
                  </Link>
                  <button
                    disabled={actionId === f.id}
                    onClick={() => void handleAction({ action: "remove_friend", friendId: f.id }, f.id)}
                    className="p-1.5 rounded-lg text-[#77777F] hover:text-red-400 hover:bg-white/5 cursor-pointer"
                    title="Remove Friend"
                  >
                    <UserMinus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                  <Link
                    href={`/profile/${f.username}`}
                    className="text-[11px] text-[#C5A46D] hover:underline flex items-center gap-1"
                  >
                    <span>Visit Profile</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleCompareTaste(f.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C5A46D]/15 hover:bg-[#C5A46D]/25 border border-[#C5A46D]/30 text-[11px] text-[#C5A46D] font-medium cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Compare Taste</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Friend Taste Compatibility Panel */}
        {(compatLoading || compatError || compatData) && (
          <div className="mt-4 p-5 sm:p-6 rounded-2xl bg-[#09090B]/80 border border-[#C5A46D]/35 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C5A46D]" />
                <h4 className="font-cinzel text-base font-bold text-[#EDEAE3]">
                  Friend Taste Compatibility
                  {compatData?.friend ? ` — @${compatData.friend.username}` : ""}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCompatData(null);
                  setCompatError("");
                }}
                className="p-1 text-[#77777F] hover:text-[#EDEAE3] cursor-pointer"
                aria-label="Close compatibility panel"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {compatLoading ? (
              <div className="flex items-center gap-2 text-xs text-[#77777F]">
                <Loader2 className="w-4 h-4 animate-spin text-[#C5A46D]" />
                <span>Comparing permitted library &amp; genre signals...</span>
              </div>
            ) : compatError ? (
              <p className="text-xs text-red-400">{compatError}</p>
            ) : compatData ? (
              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-xl bg-[#17171B] border border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-mono uppercase text-[#C5A46D] block">
                      Compatibility Assessment
                    </span>
                    <p className="text-sm font-semibold text-[#EDEAE3] mt-0.5">
                      {compatData.compatibility.statusMessage}
                    </p>
                    {compatData.compatibility.calculationBreakdown && (
                      <p className="text-[11px] text-[#77777F] mt-1">
                        {compatData.compatibility.calculationBreakdown}
                      </p>
                    )}
                  </div>
                  {compatData.compatibility.sufficientEvidence &&
                  compatData.compatibility.compatibilityScore !== null ? (
                    <div className="px-4 py-2 rounded-xl bg-[#C5A46D]/20 border border-[#C5A46D]/40 text-center shrink-0">
                      <span className="font-cinzel text-2xl font-bold text-[#C5A46D]">
                        {compatData.compatibility.compatibilityScore}%
                      </span>
                    </div>
                  ) : (
                    <span className="px-3 py-1.5 rounded-lg bg-white/5 text-[11px] font-mono text-[#A1A1AA] shrink-0">
                      Need 3+ shared ratings
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#17171B]/70 border border-white/5 space-y-1">
                    <span className="text-[10px] font-mono uppercase text-[#C5A46D]">Shared Genres</span>
                    <p className="text-[#EDEAE3]">
                      {compatData.compatibility.sharedGenres.join(", ") || "None detected yet"}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-[#17171B]/70 border border-white/5 space-y-1">
                    <span className="text-[10px] font-mono uppercase text-[#C5A46D]">Common Directors &amp; Actors</span>
                    <p className="text-[#EDEAE3]">
                      {[...compatData.compatibility.commonDirectors, ...compatData.compatibility.commonActors].join(", ") || "None detected yet"}
                    </p>
                  </div>
                </div>

                {compatData.compatibility.similarRatings.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono uppercase text-emerald-300">Similar Ratings</span>
                    <div className="flex flex-wrap gap-2">
                      {compatData.compatibility.similarRatings.map((s) => (
                        <span key={s.mediaId} className="px-2.5 py-1 rounded-lg bg-[#17171B] border border-white/8 text-[11px] text-[#EDEAE3]">
                          {s.title} (You {s.myRating}★ / Friend {s.friendRating}★)
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {compatData.compatibility.opinionDifferences.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono uppercase text-amber-300">Differences in Opinion</span>
                    <div className="flex flex-wrap gap-2">
                      {compatData.compatibility.opinionDifferences.map((d) => (
                        <span key={d.mediaId} className="px-2.5 py-1 rounded-lg bg-[#17171B] border border-white/8 text-[11px] text-[#EDEAE3]">
                          {d.title} (You {d.myRating}★ vs Friend {d.friendRating}★)
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {compatData.unwatchedForBoth.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-white/5">
                    <span className="text-[10px] font-mono uppercase text-[#C5A46D] block">
                      Unwatched Films You Could Watch Together
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {compatData.unwatchedForBoth.map((m) => (
                        <Link
                          key={m.id}
                          href={`/movie/${m.slug}`}
                          className="px-3 py-1.5 rounded-lg bg-[#17171B] hover:border-[#C5A46D]/50 border border-white/10 text-[11px] text-[#EDEAE3]"
                        >
                          {m.title} ({m.releaseYear})
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
