"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Film,
  Tv,
  Star,
  MessageSquare,
  ListOrdered,
  Lock,
  UserPlus,
  UserCheck,
  Clock,
  Calendar,
  Loader2,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";
import { useCinnoirStore } from "@/store/useCinnoirStore";

interface ExternalMediaEntry {
  mediaId: string;
  slug: string;
  title: string;
  mediaType: "movie" | "tv";
  posterUrl: string;
  releaseYear: number | null;
  rating: number | null;
  isWatched: boolean;
}

interface ExternalReviewEntry {
  id: string;
  mediaId: string;
  slug: string;
  mediaTitle: string;
  mediaType: "movie" | "tv";
  mediaYear: number | null;
  posterUrl: string;
  rating: number;
  reviewTitle?: string;
  reviewText: string;
  createdAt: string;
}

interface ExternalListEntry {
  id: string;
  title: string;
  description: string | null;
  media_ids: string[];
  created_at: string;
}

interface ExternalProfilePayload {
  id: string;
  username: string;
  displayName: string;
  bio?: string;
  avatarUrl: string;
  isPrivate: boolean;
  profileVisibility: "public" | "friends" | "private";
  restricted?: boolean;
  createdAt: string;
  isFollowing: boolean;
  isFriend: boolean;
  pendingRequestStatus: "none" | "sent" | "received";
  stats?: {
    ratingsCount: number;
    watchlistCount: number;
    reviewsCount: number;
    watchedFilmsCount: number;
    watchedSeriesCount: number;
    episodesTracked: number;
    meanRating: number;
    trackedSeriesCount: number;
    followersCount: number;
    followingCount: number;
  };
  movieRatings?: ExternalMediaEntry[];
  tvRatings?: ExternalMediaEntry[];
  watchedItems?: ExternalMediaEntry[];
  authoredReviews?: ExternalReviewEntry[];
  publicLists?: ExternalListEntry[];
}

export default function ExternalProfileView({ username }: { username: string }) {
  const viewer = useCinnoirStore(state => state.currentUser?.id);
  return <ProfileContent key={JSON.stringify([viewer, username])} username={username} />;
}

function ProfileContent({ username }: { username: string }) {
  const { currentUser, showToast, openAuth } = useCinnoirStore();
  const [profile, setProfile] = useState<ExternalProfilePayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"movies" | "tv" | "watched" | "reviews" | "lists">("movies");
  const [isBusyAction, setIsBusyAction] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    fetch(`/api/profiles/${encodeURIComponent(username)}`, { cache: "no-store", signal: controller.signal })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!active) return;
        if (!res.ok) {
          setErrorStatus(res.status);
          setErrorMsg(data?.error || "Profile could not be loaded.");
          return;
        }
        setProfile(data?.profile || null);
      })
      .catch(() => {
        if (active) setErrorMsg("Network error while loading profile.");
      })
      .finally(() => {
        clearTimeout(timeout);
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [username]);

  const handleToggleFollow = async () => {
    if (!currentUser) {
      openAuth("signin");
      return;
    }
    if (!profile || isBusyAction) return;
    setIsBusyAction(true);
    try {
      const res = await fetch("/api/social/follow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetUserId: profile.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                isFollowing: Boolean(data.following),
                stats: prev.stats
                  ? {
                      ...prev.stats,
                      followersCount: prev.stats.followersCount + (data.following ? 1 : -1),
                    }
                  : prev.stats,
              }
            : prev
        );
      } else {
        showToast("Follow", data.error || "Could not update follow status.", "crimson");
      }
    } finally {
      setIsBusyAction(false);
    }
  };

  const handleSendFriendRequest = async () => {
    if (!currentUser) {
      openAuth("signin");
      return;
    }
    if (!profile || isBusyAction || profile.isFriend || profile.pendingRequestStatus !== "none") return;
    setIsBusyAction(true);
    try {
      const res = await fetch("/api/social/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_request", targetUserId: profile.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                isFriend: data.status === "accepted",
                pendingRequestStatus: data.status === "accepted" ? "none" : "sent",
              }
            : prev
        );
        showToast(
          "Social Circle",
          data.status === "accepted" ? "You are now friends!" : "Friend request sent.",
          "gold"
        );
      } else {
        showToast("Friend Request", data.error || "Could not send request.", "crimson");
      }
    } finally {
      setIsBusyAction(false);
    }
  };

  if (isLoading) {
    return (
      <div className="w-full min-h-[60vh] flex items-center justify-center pt-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#C5A46D]" />
      </div>
    );
  }

  if (errorMsg || !profile) {
    return (
      <div className="w-full max-w-2xl mx-auto px-4 pt-28 pb-20 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#17171B] border border-white/10 flex items-center justify-center mx-auto text-[#C5A46D]">
          <ShieldAlert className="w-7 h-7" />
        </div>
        <h1 className="font-cinzel text-2xl font-bold text-[#EDEAE3]">
          {errorStatus === 403 ? "Profile Unavailable" : "Curator Not Found"}
        </h1>
        <p className="text-sm text-[#A1A1AA]">
          {errorMsg || `No CINNOIR profile found for @${username}.`}
        </p>
        <Link
          href="/profile?tab=friends"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C5A46D] text-[#09090B] text-xs font-semibold"
        >
          <span>Back to Friends</span>
        </Link>
      </div>
    );
  }

  const movieRatings = profile.movieRatings || [];
  const tvRatings = profile.tvRatings || [];
  const watchedItems = profile.watchedItems || [];
  const authoredReviews = profile.authoredReviews || [];
  const publicLists = profile.publicLists || [];

  return (
    <div className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-20 space-y-8 animate-fade-in">
      {/* Profile Header */}
      <div className="rounded-3xl bg-[#17171B] border border-white/10 p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-5 min-w-0">
          <div className="w-20 h-20 rounded-full bg-[#09090B] border-2 border-[#C5A46D]/40 overflow-hidden shrink-0 flex items-center justify-center relative">
            {profile.avatarUrl ? (
              <Image src={profile.avatarUrl} alt={profile.displayName} fill className="object-cover" />
            ) : (
              <span className="font-cinzel text-2xl font-bold text-[#C5A46D]">
                {profile.displayName.charAt(0).toUpperCase()}
              </span>
            )}
          </div>

          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#EDEAE3] truncate">
                {profile.displayName}
              </h1>
              <span className="text-xs font-mono px-2 py-0.5 rounded bg-white/5 text-[#77777F]">
                @{profile.username}
              </span>
              <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-[#C5A46D]/15 text-[#C5A46D] border border-[#C5A46D]/30">
                {profile.profileVisibility === "private"
                  ? "Private Vault"
                  : profile.profileVisibility === "friends"
                  ? "Friends Only"
                  : "Public Profile"}
              </span>
            </div>

            {profile.bio && (
              <p className="text-xs sm:text-sm text-[#EDEAE3]/80 max-w-xl leading-relaxed">
                {profile.bio}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#77777F] font-mono pt-1">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#C5A46D]" />
                Joined {new Date(profile.createdAt).toLocaleDateString("en-US", { month: "short", year: "numeric" })}
              </span>
              {profile.stats && (
                <>
                  <span>{profile.stats.followersCount} Followers</span>
                  <span>{profile.stats.followingCount} Following</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Social Actions */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={isBusyAction}
            onClick={handleToggleFollow}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              profile.isFollowing
                ? "bg-[#09090B] border border-[#C5A46D]/40 text-[#C5A46D]"
                : "bg-[#C5A46D] text-[#09090B] hover:bg-[#DFCA9F]"
            }`}
          >
            {profile.isFollowing ? "Following" : "Follow"}
          </button>

          <button
            type="button"
            disabled={isBusyAction || profile.isFriend || profile.pendingRequestStatus !== "none"}
            onClick={handleSendFriendRequest}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-all border flex items-center gap-1.5 ${
              profile.isFriend
                ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
                : profile.pendingRequestStatus !== "none"
                ? "bg-[#222228] border-white/10 text-[#A1A1AA]"
                : "bg-[#09090B] border-white/15 text-[#EDEAE3] hover:border-[#C5A46D] cursor-pointer"
            }`}
          >
            {profile.isFriend ? (
              <>
                <UserCheck className="w-3.5 h-3.5" />
                <span>Friends</span>
              </>
            ) : profile.pendingRequestStatus === "sent" ? (
              <>
                <Clock className="w-3.5 h-3.5" />
                <span>Request Sent</span>
              </>
            ) : profile.pendingRequestStatus === "received" ? (
              <span>Check Incoming Requests</span>
            ) : (
              <>
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add Friend</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Restricted Privacy Gate */}
      {profile.restricted ? (
        <div className="p-10 rounded-3xl bg-[#17171B]/80 border border-white/10 text-center space-y-3">
          <Lock className="w-8 h-8 text-[#C5A46D] mx-auto" />
          <h2 className="font-cinzel text-lg font-bold text-[#EDEAE3]">
            {profile.profileVisibility === "friends" ? "Friends-Only Cinema Vault" : "Private Cinema Vault"}
          </h2>
          <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-md mx-auto">
            {profile.profileVisibility === "friends"
              ? `@${profile.username} shares ratings, reviews, and logged titles with confirmed friends only.`
              : `@${profile.username}'s vault is set to private.`}
          </p>
        </div>
      ) : (
        <>
          {/* Stats Bar */}
          {profile.stats && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { label: "Watched Films", value: profile.stats.watchedFilmsCount },
                { label: "Watched Series", value: profile.stats.watchedSeriesCount },
                { label: "Total Ratings", value: profile.stats.ratingsCount },
                { label: "Mean Rating", value: profile.stats.meanRating > 0 ? `${profile.stats.meanRating}★` : "—" },
                { label: "Reviews", value: profile.stats.reviewsCount },
              ].map((s) => (
                <div key={s.label} className="p-4 rounded-2xl bg-[#17171B] border border-white/8">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#77777F]">
                    {s.label}
                  </div>
                  <div className="font-cinzel text-2xl font-bold text-[#EDEAE3] mt-1">{s.value}</div>
                </div>
              ))}
            </div>
          )}

          {/* Content Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-white/8 pb-4">
            {[
              { id: "movies", label: `Movie Ratings (${movieRatings.length})`, icon: Film },
              { id: "tv", label: `TV Ratings (${tvRatings.length})`, icon: Tv },
              { id: "watched", label: `Logged & Watched (${watchedItems.length})`, icon: Star },
              { id: "reviews", label: `Authored Reviews (${authoredReviews.length})`, icon: MessageSquare },
              { id: "lists", label: `Public Lists (${publicLists.length})`, icon: ListOrdered },
            ].map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id as typeof activeTab)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-2 cursor-pointer transition-all ${
                    active
                      ? "bg-[#C5A46D] text-[#09090B] font-semibold"
                      : "bg-[#17171B] text-[#A1A1AA] border border-white/10 hover:text-[#EDEAE3]"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Movie Ratings / TV Ratings / Watched Grid */}
          {(activeTab === "movies" || activeTab === "tv" || activeTab === "watched") && (() => {
            const list =
              activeTab === "movies"
                ? movieRatings
                : activeTab === "tv"
                ? tvRatings
                : watchedItems;
            if (list.length === 0) {
              return (
                <div className="p-10 rounded-2xl bg-[#17171B]/60 border border-white/8 text-center text-xs text-[#77777F]">
                  No {activeTab === "movies" ? "movie ratings" : activeTab === "tv" ? "TV ratings" : "logged titles"} recorded yet.
                </div>
              );
            }
            return (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {list.map((item) => (
                  <Link
                    key={`${activeTab}-${item.mediaId}`}
                    href={`/${item.mediaType}/${item.slug}`}
                    className="group rounded-2xl bg-[#17171B] border border-white/10 hover:border-[#C5A46D]/40 overflow-hidden flex flex-col transition-all"
                  >
                    <div className="relative aspect-[2/3] w-full bg-[#09090B] overflow-hidden">
                      {item.posterUrl ? (
                        <Image
                          src={item.posterUrl}
                          alt={item.title}
                          fill
                          sizes="(max-width: 640px) 50vw, 20vw"
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#77777F]">
                          {item.mediaType === "tv" ? <Tv className="w-8 h-8" /> : <Film className="w-8 h-8" />}
                        </div>
                      )}
                      {item.rating && (
                        <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/85 border border-[#C5A46D]/40 text-[#C5A46D] text-[10px] font-mono flex items-center gap-1">
                          <Star className="w-2.5 h-2.5 fill-[#C5A46D]" />
                          <span>{item.rating}</span>
                        </div>
                      )}
                    </div>
                    <div className="p-3 space-y-0.5">
                      <h3 className="text-xs font-semibold text-[#EDEAE3] group-hover:text-[#C5A46D] truncate">
                        {item.title}
                      </h3>
                      <p className="text-[10px] font-mono text-[#77777F] uppercase">
                        {item.mediaType} {item.releaseYear ? `• ${item.releaseYear}` : ""}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            );
          })()}

          {/* Authored Reviews */}
          {activeTab === "reviews" && (
            authoredReviews.length === 0 ? (
              <div className="p-10 rounded-2xl bg-[#17171B]/60 border border-white/8 text-center text-xs text-[#77777F]">
                @{profile.username} has not authored any reviews yet.
              </div>
            ) : (
              <div className="space-y-4">
                {authoredReviews.map((rev) => (
                  <Link
                    key={rev.id}
                    href={`/${rev.mediaType}/${rev.slug}`}
                    className="block p-5 rounded-2xl bg-[#17171B] border border-white/10 hover:border-[#C5A46D]/40 transition-all space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-cinzel text-sm sm:text-base font-bold text-[#EDEAE3] hover:text-[#C5A46D]">
                          {rev.mediaTitle} {rev.mediaYear ? `(${rev.mediaYear})` : ""}
                        </h3>
                        {rev.reviewTitle && (
                          <p className="text-xs font-semibold text-[#C5A46D] mt-0.5">{rev.reviewTitle}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 text-xs font-mono text-[#C5A46D] shrink-0">
                        {rev.rating > 0 && (
                          <>
                            <Star className="w-3.5 h-3.5 fill-[#C5A46D]" />
                            <span>{rev.rating}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-[#EDEAE3]/80 leading-relaxed line-clamp-4">
                      {rev.reviewText}
                    </p>
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#77777F] pt-1">
                      <span>{new Date(rev.createdAt).toLocaleDateString()}</span>
                      <span className="text-[#C5A46D] flex items-center gap-1">
                        Open title <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )
          )}

          {/* Public Custom Lists */}
          {activeTab === "lists" && (
            publicLists.length === 0 ? (
              <div className="p-10 rounded-2xl bg-[#17171B]/60 border border-white/8 text-center text-xs text-[#77777F]">
                No public lists shared yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {publicLists.map((list) => (
                  <div
                    key={list.id}
                    className="p-5 rounded-2xl bg-[#17171B] border border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-cinzel text-base font-bold text-[#EDEAE3]">{list.title}</h3>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 text-[#C5A46D]">
                        {Array.isArray(list.media_ids) ? list.media_ids.length : 0} titles
                      </span>
                    </div>
                    {list.description && (
                      <p className="text-xs text-[#A1A1AA]">{list.description}</p>
                    )}
                  </div>
                ))}
              </div>
            )
          )}
        </>
      )}
    </div>
  );
}
