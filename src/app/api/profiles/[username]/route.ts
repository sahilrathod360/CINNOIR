import { extractTmdbIdFromMediaId } from "@/lib/mediaIdentity";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type CanonicalLibraryRow = {
  media_id: string;
  tmdb_id: number | null;
  slug: string | null;
  title: string | null;
  media_type: "movie" | "tv";
  poster_url: string | null;
  release_year: number | null;
  is_watched: boolean;
  rating: number | string | null;
  review_text: string | null;
  updated_at?: string | null;
};

function buildMediaSlug(title: string | null, mediaId: string, tmdbId: number | null): string {
  const numericId = tmdbId ?? extractTmdbIdFromMediaId(mediaId);
  const cleanTitle = (title || "title")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  return numericId ? `${cleanTitle || "title"}-${numericId}` : mediaId;
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ username: string }> }
) {
  try {
    const { username } = await context.params;
    if (!username) {
      return NextResponse.json({ error: "Username required" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user: currentUser },
    } = await supabase.auth.getUser();

    // 1. Fetch public profile fields only (never email, role, etc.)
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select(
        "id, username, display_name, bio, avatar_url, favorite_movie_ids, favorite_tv_ids, is_private, profile_visibility, created_at"
      )
      .ilike("username", username)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    // 2. Check blocks
    if (currentUser) {
      const { data: blockRecord } = await supabase
        .from("user_blocks")
        .select("blocker_id")
        .or(
          `and(blocker_id.eq.${currentUser.id},blocked_id.eq.${profile.id}),and(blocker_id.eq.${profile.id},blocked_id.eq.${currentUser.id})`
        )
        .maybeSingle();

      if (blockRecord) {
        return NextResponse.json({ error: "Profile unavailable" }, { status: 403 });
      }
    }

    const isOwner = currentUser?.id === profile.id;

    // 3. Check following & mutual friend status
    let isFollowing = false;
    let isFriend = false;
    let pendingRequestStatus: "none" | "sent" | "received" = "none";

    if (currentUser && !isOwner) {
      const [u1, u2] =
        currentUser.id < profile.id ? [currentUser.id, profile.id] : [profile.id, currentUser.id];

      const [followRes, friendRes, reqRes] = await Promise.all([
        supabase
          .from("user_follows")
          .select("follower_id")
          .eq("follower_id", currentUser.id)
          .eq("following_id", profile.id)
          .maybeSingle(),
        supabase
          .from("friendships")
          .select("id")
          .eq("user_id_1", u1)
          .eq("user_id_2", u2)
          .maybeSingle(),
        supabase
          .from("friend_requests")
          .select("sender_id, receiver_id, status")
          .or(
            `and(sender_id.eq.${currentUser.id},receiver_id.eq.${profile.id}),and(sender_id.eq.${profile.id},receiver_id.eq.${currentUser.id})`
          )
          .eq("status", "pending")
          .maybeSingle(),
      ]);

      isFollowing = Boolean(followRes.data);
      isFriend = !friendRes.error && Boolean(friendRes.data);
      if (reqRes.data) {
        pendingRequestStatus = reqRes.data.sender_id === currentUser.id ? "sent" : "received";
      }
    }

    const effectiveVisibility: "public" | "friends" | "private" =
      (profile.profile_visibility as "public" | "friends" | "private") ||
      (profile.is_private ? "private" : "public");

    const isRestricted =
      !isOwner &&
      ((effectiveVisibility === "private" && !isFriend) ||
        (effectiveVisibility === "friends" && !isFriend));

    if (isRestricted) {
      return NextResponse.json({
        profile: {
          id: profile.id,
          username: profile.username,
          displayName: profile.display_name || profile.username,
          avatarUrl: profile.avatar_url || "",
          isPrivate: true,
          profileVisibility: effectiveVisibility,
          restricted: true,
          isFollowing,
          isFriend,
          pendingRequestStatus,
          isOwner: false,
          createdAt: profile.created_at,
        },
      });
    }

    // 4. Compute stats + fetch permitted ratings, reviews, watched items & public lists
    const [
      ratingsRes,
      watchlistRes,
      reviewsRes,
      libraryRes,
      trackedShowsRes,
      trackedEpisodesRes,
      followersRes,
      followingRes,
      publicListsRes,
    ] = await Promise.all([
      supabase
        .from("user_ratings")
        .select("media_id, rating, rated_at", { count: "exact" })
        .eq("user_id", profile.id)
        .order("rated_at", { ascending: false })
        .limit(80),
      supabase.from("watchlist_items").select("id", { count: "exact" }).eq("user_id", profile.id),
      supabase
        .from("reviews")
        .select("id, media_id, rating, review_text, review_title, contains_spoilers, likes_count, created_at")
        .eq("user_id", profile.id)
        .eq("is_moderated", false)
        .order("created_at", { ascending: false })
        .limit(40),
      supabase
        .from("user_library_items")
        .select("media_id, tmdb_id, slug, title, media_type, poster_url, release_year, is_watched, rating, review_text, updated_at")
        .eq("user_id", profile.id)
        .order("updated_at", { ascending: false })
        .limit(200),
      supabase.from("tracked_shows").select("media_id", { count: "exact" }).eq("user_id", profile.id),
      supabase.from("tracked_episodes").select("id", { count: "exact" }).eq("user_id", profile.id),
      supabase.from("user_follows").select("follower_id", { count: "exact" }).eq("following_id", profile.id),
      supabase.from("user_follows").select("following_id", { count: "exact" }).eq("follower_id", profile.id),
      supabase
        .from("custom_lists")
        .select("id, title, description, media_ids, created_at")
        .eq("user_id", profile.id)
        .eq("is_private", false)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    const canonicalItems = (libraryRes.data || []) as CanonicalLibraryRow[];
    const libraryMap = new Map<string, CanonicalLibraryRow>();
    canonicalItems.forEach((it) => libraryMap.set(it.media_id, it));

    const validRatings = canonicalItems.filter(
      (item) => Number.isFinite(Number(item.rating)) && Number(item.rating) >= 0.5 && Number(item.rating) <= 5
    );
    const watchedMovies = canonicalItems.filter((item) => item.is_watched && item.media_type === "movie");
    const watchedSeries = canonicalItems.filter((item) => item.is_watched && item.media_type === "tv");

    const mapLibraryCard = (item: CanonicalLibraryRow) => ({
      mediaId: item.media_id,
      slug: item.slug || buildMediaSlug(item.title, item.media_id, item.tmdb_id),
      title: item.title || item.media_id,
      mediaType: item.media_type || (item.media_id.includes("-tv-") ? "tv" : "movie"),
      posterUrl: item.poster_url || "",
      releaseYear: item.release_year || null,
      rating: item.rating ? Number(item.rating) : null,
      isWatched: Boolean(item.is_watched),
    });

    const movieRatings = validRatings
      .filter((i) => i.media_type === "movie")
      .slice(0, 40)
      .map(mapLibraryCard);

    const tvRatings = validRatings
      .filter((i) => i.media_type === "tv")
      .slice(0, 40)
      .map(mapLibraryCard);

    // Fallback if user rated in user_ratings without user_library_items rows
    if (movieRatings.length === 0 && tvRatings.length === 0 && (ratingsRes.data?.length ?? 0) > 0) {
      for (const r of ratingsRes.data || []) {
        const isTv = String(r.media_id).includes("-tv-");
        const entry = {
          mediaId: r.media_id,
          slug: buildMediaSlug(null, r.media_id, null),
          title: r.media_id.replace(/^tmdb-(movie|tv)-/, "Title #"),
          mediaType: (isTv ? "tv" : "movie") as "movie" | "tv",
          posterUrl: "",
          releaseYear: null,
          rating: Number(r.rating),
          isWatched: true,
        };
        if (isTv) tvRatings.push(entry);
        else movieRatings.push(entry);
      }
    }

    const watchedItems = canonicalItems
      .filter((i) => i.is_watched)
      .slice(0, 60)
      .map(mapLibraryCard);

    // Merge authored reviews from `reviews` table and `user_library_items.review_text`
    const reviewSeen = new Set<string>();
    const authoredReviews: {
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
    }[] = [];

    for (const rev of reviewsRes.data || []) {
      const lib = libraryMap.get(rev.media_id);
      const mediaType: "movie" | "tv" =
        lib?.media_type || (String(rev.media_id).includes("-tv-") ? "tv" : "movie");
      reviewSeen.add(rev.media_id);
      authoredReviews.push({
        id: rev.id,
        mediaId: rev.media_id,
        slug: lib?.slug || buildMediaSlug(lib?.title || null, rev.media_id, lib?.tmdb_id || null),
        mediaTitle: lib?.title || rev.media_id,
        mediaType,
        mediaYear: lib?.release_year || null,
        posterUrl: lib?.poster_url || "",
        rating: Number(rev.rating || 0),
        reviewTitle: rev.review_title || "",
        reviewText: rev.review_text || "",
        createdAt: rev.created_at,
      });
    }

    for (const item of canonicalItems) {
      if (
        typeof item.review_text === "string" &&
        item.review_text.trim().length > 0 &&
        !reviewSeen.has(item.media_id)
      ) {
        authoredReviews.push({
          id: `lib-${item.media_id}`,
          mediaId: item.media_id,
          slug: item.slug || buildMediaSlug(item.title, item.media_id, item.tmdb_id),
          mediaTitle: item.title || item.media_id,
          mediaType: item.media_type,
          mediaYear: item.release_year || null,
          posterUrl: item.poster_url || "",
          rating: Number(item.rating || 0),
          reviewText: item.review_text,
          createdAt: item.updated_at || profile.created_at,
        });
      }
    }

    return NextResponse.json({
      profile: {
        id: profile.id,
        username: profile.username,
        displayName: profile.display_name || profile.username,
        bio: profile.bio || "",
        avatarUrl: profile.avatar_url || "",
        favoriteMovieIds: profile.favorite_movie_ids || [],
        favoriteTVIds: profile.favorite_tv_ids || [],
        isPrivate: Boolean(profile.is_private),
        profileVisibility: effectiveVisibility,
        restricted: false,
        createdAt: profile.created_at,
        isFollowing,
        isFriend,
        pendingRequestStatus,
        isOwner,
        stats: {
          ratingsCount: validRatings.length || ratingsRes.count || 0,
          watchlistCount: watchlistRes.count || 0,
          reviewsCount: authoredReviews.length || reviewsRes.count || 0,
          watchedFilmsCount: watchedMovies.length,
          watchedSeriesCount: watchedSeries.length,
          episodesTracked: trackedEpisodesRes.count || 0,
          meanRating:
            validRatings.length > 0
              ? Number(
                  (
                    validRatings.reduce((sum, item) => sum + Number(item.rating), 0) /
                    validRatings.length
                  ).toFixed(2)
                )
              : (ratingsRes.data?.length ?? 0) > 0
              ? Number(
                  (
                    (ratingsRes.data || []).reduce((sum, item) => sum + Number(item.rating || 0), 0) /
                    (ratingsRes.data || []).length
                  ).toFixed(2)
                )
              : 0,
          trackedSeriesCount: trackedShowsRes.count || 0,
          followersCount: followersRes.count || 0,
          followingCount: followingRes.count || 0,
        },
        movieRatings,
        tvRatings,
        watchedItems,
        authoredReviews: authoredReviews.slice(0, 30),
        publicLists: !publicListsRes.error ? publicListsRes.data || [] : [],
        recentReviews: reviewsRes.data || [],
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
