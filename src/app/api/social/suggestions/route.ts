import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface SuggestionItem {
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

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [
      myLibraryRes,
      myTasteRes,
      myReviewsRes,
      profilesRes,
      friendshipsRes,
      requestsRes,
      blocksRes,
    ] = await Promise.all([
      supabase
        .from("user_library_items")
        .select("media_id, title, rating, genres, is_favorite, is_watched")
        .eq("user_id", user.id)
        .eq("is_watched", true),
      supabase
        .from("user_taste_profiles")
        .select("top_genres, favorite_themes")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("reviews")
        .select("media_id, media_title, rating")
        .eq("user_id", user.id),
      supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url, bio, is_private, is_banned, favorite_movie_ids, favorite_tv_ids")
        .eq("is_banned", false)
        .eq("is_private", false)
        .neq("id", user.id)
        .limit(40),
      supabase
        .from("friendships")
        .select("user_id_1, user_id_2")
        .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`),
      supabase
        .from("friend_requests")
        .select("sender_id, receiver_id, status")
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .eq("status", "pending"),
      supabase
        .from("user_blocks")
        .select("blocker_id, blocked_id")
        .or(`blocker_id.eq.${user.id},blocked_id.eq.${user.id}`),
    ]);

    const excludedUserIds = new Set<string>([user.id]);
    for (const f of friendshipsRes.data || []) {
      excludedUserIds.add(f.user_id_1);
      excludedUserIds.add(f.user_id_2);
    }
    for (const r of requestsRes.data || []) {
      excludedUserIds.add(r.sender_id);
      excludedUserIds.add(r.receiver_id);
    }
    for (const b of blocksRes.data || []) {
      excludedUserIds.add(b.blocker_id);
      excludedUserIds.add(b.blocked_id);
    }

    const candidateProfiles = (profilesRes.data || []).filter(
      (p) => !excludedUserIds.has(p.id) && p.username
    );

    if (candidateProfiles.length === 0) {
      return NextResponse.json({
        suggestions: [],
        insufficientEvidence: true,
        message: "No eligible public profiles available for taste matching right now.",
      });
    }

    // Build current user's high-affinity titles & genres from their own data
    const myTitleMap = new Map<string, { title: string; rating: number }>();
    const myGenreCounts = new Map<string, number>();

    for (const item of myLibraryRes.data || []) {
      const r = Number(item.rating || 0);
      if (r >= 3.5 || item.is_favorite) {
        myTitleMap.set(item.media_id, { title: item.title, rating: r || 4.0 });
      }
      if (r >= 3.5 || item.is_favorite) {
        for (const g of item.genres || []) {
          myGenreCounts.set(g, (myGenreCounts.get(g) || 0) + 1);
        }
      }
    }
    for (const rev of myReviewsRes.data || []) {
      const r = Number(rev.rating || 0);
      if (r >= 3.5 && rev.media_id) {
        myTitleMap.set(rev.media_id, {
          title: rev.media_title || rev.media_id,
          rating: r,
        });
      }
    }

    const myTopGenres = new Set<string>(
      Array.isArray(myTasteRes.data?.top_genres)
        ? (myTasteRes.data.top_genres as Array<{ name?: string }>)
            .map((g) => g?.name)
            .filter((n): n is string => Boolean(n))
        : Array.from(myGenreCounts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6)
            .map(([g]) => g)
    );

    if (myTitleMap.size === 0 && myTopGenres.size === 0) {
      return NextResponse.json({
        suggestions: [],
        insufficientEvidence: true,
        message: "Rate or review a few titles first so CINNOIR can match you with compatible cinephiles.",
      });
    }

    const candidateIds = candidateProfiles.map((p) => p.id);

    // Query only public reviews and taste profiles (never private library items)
    const [candReviewsRes, candTasteRes] = await Promise.all([
      supabase
        .from("reviews")
        .select("user_id, media_id, media_title, rating")
        .in("user_id", candidateIds)
        .eq("is_quarantined", false)
        .limit(400),
      supabase
        .from("user_taste_profiles")
        .select("user_id, top_genres")
        .in("user_id", candidateIds),
    ]);

    const reviewsByUser = new Map<
      string,
      Array<{ media_id: string; media_title?: string; rating?: number }>
    >();
    for (const r of candReviewsRes.data || []) {
      const arr = reviewsByUser.get(r.user_id) || [];
      arr.push(r);
      reviewsByUser.set(r.user_id, arr);
    }

    const genresByUser = new Map<string, string[]>();
    for (const tp of candTasteRes.data || []) {
      const gList = Array.isArray(tp.top_genres)
        ? (tp.top_genres as Array<{ name?: string }>)
            .map((g) => g?.name)
            .filter((n): n is string => Boolean(n))
        : [];
      genresByUser.set(tp.user_id, gList);
    }

    const suggestions: Array<SuggestionItem & { _rank: number }> = [];

    for (const prof of candidateProfiles) {
      const candRevs = reviewsByUser.get(prof.id) || [];
      const candGenres = genresByUser.get(prof.id) || [];

      const sharedTitles: string[] = [];
      const seenTitles = new Set<string>();

      // Weight shared public favorites (movie_ids / tv_ids)
      const candFavs = new Set<string>([
        ...(Array.isArray(prof.favorite_movie_ids) ? (prof.favorite_movie_ids as string[]) : []),
        ...(Array.isArray(prof.favorite_tv_ids) ? (prof.favorite_tv_ids as string[]) : []),
      ]);
      for (const favId of candFavs) {
        const myMatch = myTitleMap.get(favId);
        if (myMatch && !seenTitles.has(favId)) {
          seenTitles.add(favId);
          sharedTitles.push(myMatch.title);
        }
      }

      // Weight shared high ratings AND shared low ratings (aligned taste)
      let alignedOpinionCount = 0;
      for (const cr of candRevs) {
        const myMatch = myTitleMap.get(cr.media_id);
        const candRating = Number(cr.rating || 0);
        if (myMatch && !seenTitles.has(cr.media_id)) {
          const bothPositive = myMatch.rating >= 3.5 && candRating >= 3.5;
          const bothCritical = myMatch.rating <= 2.5 && candRating > 0 && candRating <= 2.5;
          if (bothPositive || bothCritical) {
            seenTitles.add(cr.media_id);
            sharedTitles.push(myMatch.title || cr.media_title || cr.media_id);
            alignedOpinionCount += 1;
          }
        }
      }

      const sharedGenres = candGenres.filter((g) =>
        Array.from(myTopGenres).some((mg) => mg.toLowerCase() === g.toLowerCase())
      );

      // Require real shared evidence (never match merely on 1-2 broad genres)
      const hasEnoughEvidence =
        sharedTitles.length >= 2 ||
        (sharedTitles.length >= 1 && sharedGenres.length >= 2) ||
        sharedGenres.length >= 3;

      if (!hasEnoughEvidence) continue;

      const reasonParts: string[] = [];
      if (sharedTitles.length > 0) {
        reasonParts.push(`Shared titles: ${sharedTitles.slice(0, 2).join(", ")}`);
      }
      if (sharedGenres.length > 0) {
        reasonParts.push(`Genres: ${sharedGenres.slice(0, 3).join(", ")}`);
      }

      const rank = sharedTitles.length * 12 + alignedOpinionCount * 6 + sharedGenres.length * 3;
      suggestions.push({
        id: prof.id,
        username: prof.username,
        displayName: prof.display_name || prof.username,
        avatarUrl: prof.avatar_url || "",
        bio: prof.bio || "",
        sharedGenres: sharedGenres.slice(0, 4),
        sharedTitles: sharedTitles.slice(0, 4),
        reason: reasonParts.join(" · "),
        evidenceLevel: sharedTitles.length >= 2 ? "strong" : "moderate",
        _rank: rank,
      });
    }

    suggestions.sort((a, b) => b._rank - a._rank);

    const cleaned = suggestions.slice(0, 10).map(({ _rank: _unused, ...rest }) => rest);

    return NextResponse.json({
      suggestions: cleaned,
      insufficientEvidence: cleaned.length === 0,
      message:
        cleaned.length === 0
          ? "Not enough shared public taste evidence across other accounts yet."
          : undefined,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load friend suggestions";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
