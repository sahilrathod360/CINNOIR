import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { z } from "zod";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { syncLibraryItem } from "@/lib/supabase/syncLibraryItem";

const CreateReviewSchema = z.object({
  mediaId: z.string().min(1, "mediaId is required"),
  rating: z.number().min(0.5).max(5).refine((v) => Math.round(v * 2) === v * 2, {
    message: "Rating must be in 0.5 increments",
  }),
  reviewTitle: z.string().max(150).optional().default(""),
  reviewText: z.string().min(3, "Review must be at least 3 characters").max(5000),
  containsSpoilers: z.boolean().default(false),
  tags: z.array(z.string().max(30)).max(10).optional().default([]),
  tmdbId: z.number().int().optional(),
  mediaType: z.enum(["movie", "tv"]).optional(),
  title: z.string().optional(),
  releaseYear: z.number().int().optional(),
  posterPath: z.string().optional(),
  backdropPath: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient();
    const { searchParams } = new URL(req.url);
    const mediaId = searchParams.get("mediaId");
    const limit = Math.min(Number(searchParams.get("limit")) || 20, 50);
    const page = Math.max(Number(searchParams.get("page")) || 1, 1);
    const offset = (page - 1) * limit;

    let query = supabase
      .from("reviews")
      .select(
        `
        id,
        user_id,
        media_id,
        rating,
        review_text,
        contains_spoilers,
        tags,
        likes_count,
        created_at,
        updated_at,
        profiles:user_id (
          username,
          display_name,
          avatar_url,
          is_private
        )
      `,
        { count: "exact" }
      )
      .eq("is_moderated", false)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (mediaId) {
      query = query.eq("media_id", mediaId);
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data, count, error } = await query;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Never expose private-account reviews to other users in public feeds
    const visibleReviews = (data || []).filter((r) => {
      const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
      if (prof?.is_private && r.user_id !== user?.id) return false;
      return true;
    });

    const reviewIds = visibleReviews.map((r) => r.id);
    const likedSet = new Set<string>();
    const commentCountMap = new Map<string, number>();

    if (reviewIds.length > 0) {
      const [likesRes, commentsRes] = await Promise.all([
        user
          ? supabase
              .from("review_likes")
              .select("review_id")
              .eq("user_id", user.id)
              .in("review_id", reviewIds)
          : Promise.resolve({ data: [] }),
        supabase
          .from("comments")
          .select("target_id")
          .eq("target_type", "review")
          .eq("is_deleted", false)
          .eq("is_quarantined", false)
          .in("target_id", reviewIds),
      ]);

      for (const l of likesRes.data || []) {
        likedSet.add(l.review_id);
      }
      for (const c of commentsRes.data || []) {
        commentCountMap.set(c.target_id, (commentCountMap.get(c.target_id) || 0) + 1);
      }
    }

    const enrichedReviews = visibleReviews.map((r) => ({
      ...r,
      is_liked_by_current_user: likedSet.has(r.id),
      comments_count: commentCountMap.get(r.id) || 0,
    }));

    return NextResponse.json({
      reviews: enrichedReviews,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit),
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const parsed = CreateReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const { mediaId, rating, reviewTitle, reviewText, containsSpoilers, tags } = parsed.data;

    // Ensure profile row exists to satisfy foreign key constraint on reviews.user_id
    await ensureUserProfile(supabase, user);

    let storedRating = rating;
    const finalReviewText = reviewTitle?.trim()
      ? `## ${reviewTitle.trim()}\n\n${reviewText}`
      : reviewText;

    let { data, error } = await supabase
      .from("reviews")
      .insert({
        user_id: user.id,
        media_id: mediaId,
        rating: storedRating,
        review_text: finalReviewText,
        contains_spoilers: containsSpoilers,
        tags,
      })
      .select(
        `
        id,
        user_id,
        media_id,
        rating,
        review_text,
        contains_spoilers,
        tags,
        likes_count,
        created_at,
        profiles:user_id (
          username,
          display_name,
          avatar_url,
          is_private
        )
      `
      )
      .single();

    if (error && (error.code === "22P02" || error.message.includes("invalid input syntax for type smallint"))) {
      storedRating = Math.max(1, Math.round(rating));
      const retry = await supabase
        .from("reviews")
        .insert({
          user_id: user.id,
          media_id: mediaId,
          rating: storedRating,
          review_text: finalReviewText,
          contains_spoilers: containsSpoilers,
          tags,
        })
        .select(
          `
          id,
          user_id,
          media_id,
          rating,
          review_text,
          contains_spoilers,
          tags,
          likes_count,
          created_at,
          profiles:user_id (
            username,
            display_name,
            avatar_url,
            is_private
          )
        `
        )
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Synchronize review to unified user_library_items
    await syncLibraryItem(supabase, {
      userId: user.id,
      mediaId,
      tmdbId: parsed.data.tmdbId,
      mediaType: parsed.data.mediaType,
      title: parsed.data.title,
      releaseYear: parsed.data.releaseYear,
      posterPath: parsed.data.posterPath,
      backdropPath: parsed.data.backdropPath,
      rating: storedRating,
      reviewText: finalReviewText,
      isWatched: true,
    });

    return NextResponse.json({ success: true, review: data });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
