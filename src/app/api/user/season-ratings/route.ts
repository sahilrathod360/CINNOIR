import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";

function validIdentity(show: number, season: number) {
  return (
    Number.isSafeInteger(show) &&
    show > 0 &&
    Number.isSafeInteger(season) &&
    season >= 0 &&
    season <= 1000
  );
}

function isMissingRelation(err: { code?: string; message?: string } | null) {
  if (!err) return false;
  return (
    err.code === "PGRST205" ||
    err.code === "PGRST204" ||
    err.code === "42P01" ||
    err.code === "42703" ||
    Boolean(err.message?.includes("Could not find the table")) ||
    Boolean(err.message?.includes("Could not find the")) ||
    Boolean(err.message?.includes("does not exist"))
  );
}

export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const showParam = req.nextUrl.searchParams.get("show");
  let query = supabase
    .from("user_season_ratings")
    .select("tv_tmdb_id,season_number,rating,watched_date,is_watched,created_at,updated_at")
    .eq("user_id", user.id);

  if (showParam !== null) {
    const show = Number(showParam);
    if (!Number.isSafeInteger(show) || show <= 0) {
      return NextResponse.json({ error: "Invalid show" }, { status: 400 });
    }
    query = query.eq("tv_tmdb_id", show).order("season_number", { ascending: true });
  } else {
    query = query.order("updated_at", { ascending: false });
  }

  const { data, error } = await query;
  if (error) {
    if (isMissingRelation(error)) {
      return NextResponse.json(
        { ratings: [], migrationRequired: true },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }
    return NextResponse.json({ error: "Season ratings are unavailable" }, { status: 503 });
  }

  const ratedValues = (data || [])
    .map((r) => (typeof r.rating === "number" ? r.rating : Number(r.rating)))
    .filter((n) => Number.isFinite(n) && n > 0);
  const averageSeasonRating =
    ratedValues.length > 0
      ? Number((ratedValues.reduce((a, b) => a + b, 0) / ratedValues.length).toFixed(2))
      : null;

  return NextResponse.json(
    { ratings: data || [], averageSeasonRating },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}

export async function PUT(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const show = Number(body?.show);
  const season = Number(body?.season);
  const hasRating = body && Object.prototype.hasOwnProperty.call(body, "rating");
  const hasDate = body && Object.prototype.hasOwnProperty.call(body, "watchedDate");
  const hasIsWatched = body && Object.prototype.hasOwnProperty.call(body, "isWatched");
  const rating = hasRating ? (body.rating ?? null) : undefined;
  const date = hasDate ? (body.watchedDate || null) : undefined;
  const isWatched = hasIsWatched ? Boolean(body.isWatched) : undefined;

  if (
    !validIdentity(show, season) ||
    (rating !== undefined &&
      rating !== null &&
      (typeof rating !== "number" || rating < 0.5 || rating > 5 || !Number.isInteger(rating * 2))) ||
    (date !== undefined &&
      date !== null &&
      (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)))
  ) {
    return NextResponse.json({ error: "Invalid season rating" }, { status: 400 });
  }

  await ensureUserProfile(supabase, user);

  const upsertPayload: Record<string, unknown> = {
    user_id: user.id,
    tv_tmdb_id: show,
    season_number: season,
    updated_at: new Date().toISOString(),
  };
  if (rating !== undefined) upsertPayload.rating = rating;
  if (date !== undefined) upsertPayload.watched_date = date;
  if (isWatched !== undefined) upsertPayload.is_watched = isWatched;

  const { error } = await supabase
    .from("user_season_ratings")
    .upsert(upsertPayload, { onConflict: "user_id,tv_tmdb_id,season_number" });

  if (error) {
    if (isMissingRelation(error)) {
      return NextResponse.json(
        { error: "Season ratings migration is pending approval.", migrationRequired: true },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "Season rating could not be saved" }, { status: 503 });
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in required" }, { status: 401 });

  const show = Number(req.nextUrl.searchParams.get("show"));
  const seasonParam = req.nextUrl.searchParams.get("season");
  const season = Number(seasonParam);
  if (seasonParam === null || !validIdentity(show, season)) {
    return NextResponse.json({ error: "Invalid season" }, { status: 400 });
  }

  const { error } = await supabase
    .from("user_season_ratings")
    .delete()
    .eq("user_id", user.id)
    .eq("tv_tmdb_id", show)
    .eq("season_number", season);

  if (error) {
    if (isMissingRelation(error)) {
      return NextResponse.json(
        { error: "Season ratings migration is pending approval.", migrationRequired: true },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: "Season rating could not be removed" }, { status: 503 });
  }

  return NextResponse.json({ success: true });
}
