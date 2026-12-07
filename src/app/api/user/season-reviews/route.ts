import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { z } from "zod";

const SeasonReviewSchema = z.object({
  show: z.number().int().positive(),
  season: z.number().int().min(0).max(1000),
  rating: z
    .number()
    .min(0.5)
    .max(5)
    .refine((v) => Number.isInteger(v * 2), "Rating must be in 0.5 increments")
    .nullable()
    .optional(),
  reviewText: z.string().trim().min(3, "Review must be at least 3 characters").max(5000),
  containsSpoilers: z.boolean().default(false),
  watchedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

const EditSeasonReviewSchema = z.object({
  id: z.string().uuid(),
  rating: z
    .number()
    .min(0.5)
    .max(5)
    .refine((v) => Number.isInteger(v * 2), "Rating must be in 0.5 increments")
    .nullable()
    .optional(),
  reviewText: z.string().trim().min(3, "Review must be at least 3 characters").max(5000),
  containsSpoilers: z.boolean().optional(),
  watchedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
});

function isMissingRelation(err: { code?: string; message?: string } | null) {
  if (!err) return false;
  return (
    err.code === "PGRST205" ||
    err.code === "42P01" ||
    Boolean(err.message?.includes("Could not find the table"))
  );
}

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const showParam = req.nextUrl.searchParams.get("show");
  const seasonParam = req.nextUrl.searchParams.get("season");
  const userIdParam = req.nextUrl.searchParams.get("userId");

  let query = supabase
    .from("user_season_reviews")
    .select(
      `
      id,
      user_id,
      tv_tmdb_id,
      season_number,
      rating,
      review_text,
      contains_spoilers,
      watched_date,
      likes_count,
      created_at,
      updated_at,
      profiles:user_id (
        username,
        display_name,
        avatar_url,
        is_private
      )
    `
    )
    .eq("is_moderated", false)
    .order("created_at", { ascending: false })
    .limit(50);

  if (showParam) {
    const show = Number(showParam);
    if (!Number.isSafeInteger(show) || show <= 0) {
      return NextResponse.json({ error: "Invalid show" }, { status: 400 });
    }
    query = query.eq("tv_tmdb_id", show);
  }
  if (seasonParam !== null && seasonParam !== "") {
    const season = Number(seasonParam);
    if (!Number.isSafeInteger(season) || season < 0) {
      return NextResponse.json({ error: "Invalid season" }, { status: 400 });
    }
    query = query.eq("season_number", season);
  }
  if (userIdParam) {
    query = query.eq("user_id", userIdParam);
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingRelation(error)) {
      return NextResponse.json(
        { reviews: [], migrationRequired: true },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }
    return NextResponse.json({ error: "Season reviews are unavailable" }, { status: 503 });
  }

  const visible = (data || []).filter((r) => {
    const prof = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
    if (prof?.is_private && r.user_id !== user?.id) return false;
    return true;
  });

  const ids = visible.map((r) => r.id);
  const likedSet = new Set<string>();
  const commentCounts = new Map<string, number>();

  if (ids.length > 0) {
    const [likesRes, commentsRes] = await Promise.all([
      user
        ? supabase
            .from("user_season_review_likes")
            .select("review_id")
            .eq("user_id", user.id)
            .in("review_id", ids)
        : Promise.resolve({ data: [] }),
      supabase
        .from("user_season_review_comments")
        .select("review_id")
        .eq("is_deleted", false)
        .in("review_id", ids),
    ]);
    for (const l of likesRes.data || []) likedSet.add(l.review_id);
    for (const c of commentsRes.data || []) {
      commentCounts.set(c.review_id, (commentCounts.get(c.review_id) || 0) + 1);
    }
  }

  const enriched = visible.map((r) => ({
    ...r,
    is_liked_by_current_user: likedSet.has(r.id),
    comments_count: commentCounts.get(r.id) || 0,
  }));

  return NextResponse.json(
    { reviews: enriched },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = SeasonReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid season review payload" },
      { status: 400 }
    );
  }

  await ensureUserProfile(supabase, user);

  const { show, season, rating = null, reviewText, containsSpoilers, watchedDate = null } =
    parsed.data;

  const { data, error } = await supabase
    .from("user_season_reviews")
    .upsert(
      {
        user_id: user.id,
        tv_tmdb_id: show,
        season_number: season,
        rating,
        review_text: reviewText,
        contains_spoilers: containsSpoilers,
        watched_date: watchedDate,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,tv_tmdb_id,season_number" }
    )
    .select(
      `
      id,
      user_id,
      tv_tmdb_id,
      season_number,
      rating,
      review_text,
      contains_spoilers,
      watched_date,
      likes_count,
      created_at,
      updated_at,
      profiles:user_id (
        username,
        display_name,
        avatar_url,
        is_private
      )
    `
    )
    .single();

  if (error) {
    if (isMissingRelation(error)) {
      return NextResponse.json(
        { error: "Season reviews migration is pending approval.", migrationRequired: true },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "Could not save season review" }, { status: 503 });
  }

  if (rating !== null) {
    await supabase.from("user_season_ratings").upsert(
      {
        user_id: user.id,
        tv_tmdb_id: show,
        season_number: season,
        rating,
        watched_date: watchedDate,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,tv_tmdb_id,season_number" }
    );
  }

  return NextResponse.json({ success: true, review: data });
}

export async function PATCH(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = EditSeasonReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid edit payload" },
      { status: 400 }
    );
  }

  const updateFields: Record<string, unknown> = {
    review_text: parsed.data.reviewText,
    updated_at: new Date().toISOString(),
  };
  if (parsed.data.rating !== undefined) updateFields.rating = parsed.data.rating;
  if (parsed.data.containsSpoilers !== undefined) {
    updateFields.contains_spoilers = parsed.data.containsSpoilers;
  }
  if (parsed.data.watchedDate !== undefined) updateFields.watched_date = parsed.data.watchedDate;

  const { data, error } = await supabase
    .from("user_season_reviews")
    .update(updateFields)
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("*")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Season review not found or unauthorized" }, { status: 404 });
  }

  return NextResponse.json({ success: true, review: data });
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Review ID required" }, { status: 400 });

  const { error } = await supabase
    .from("user_season_reviews")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json({ error: "Could not delete season review" }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
