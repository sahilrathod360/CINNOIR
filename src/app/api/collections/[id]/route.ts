import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MediaDataService, buildMediaSlug } from "@/services/tmdb";
import { z } from "zod";

const UpdateCollectionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("update_meta"),
    title: z.string().trim().min(1).max(100).optional(),
    description: z.string().trim().max(500).optional(),
    isPrivate: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("add_item"),
    mediaId: z.string().min(1),
    notes: z.string().max(300).optional().default(""),
  }),
  z.object({
    action: z.literal("remove_item"),
    mediaId: z.string().min(1),
  }),
  z.object({
    action: z.literal("reorder"),
    orderedMediaIds: z.array(z.string().min(1)).min(1),
  }),
]);

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { data: list, error } = await supabase
      .from("custom_lists")
      .select("*, profiles(username, display_name, is_private)")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    if (!list) {
      return NextResponse.json({ error: "Collection not found or private." }, { status: 404 });
    }

    const isOwner = Boolean(user && list.user_id === user.id);
    if (list.is_private && !isOwner) {
      return NextResponse.json({ error: "Collection is private." }, { status: 403 });
    }

    const { data: rawItems } = await supabase
      .from("custom_list_items")
      .select("*")
      .eq("list_id", id)
      .order("display_order", { ascending: true });

    const enrichedItems = await Promise.all(
      (rawItems || []).map(async (row) => {
        const isTv = String(row.media_id).includes("tv");
        const numeric = String(row.media_id)
          .replace(/^tmdb-(movie|tv)-/, "")
          .replace(/^[mtv]-/, "");
        let title = row.media_id;
        let posterUrl = "";
        let releaseYear = 0;
        const mediaType: "movie" | "tv" = isTv ? "tv" : "movie";
        let slug = row.media_id;

        if (/^\d+$/.test(numeric)) {
          try {
            if (isTv) {
              const det = await MediaDataService.getTVDetails(numeric);
              if (det?.show) {
                title = det.show.title;
                posterUrl = det.show.posterUrl;
                releaseYear = det.show.releaseYear;
                slug = det.show.slug || buildMediaSlug(det.show.tmdbId, det.show.title);
              }
            } else {
              const det = await MediaDataService.getMovieDetails(numeric);
              if (det?.movie) {
                title = det.movie.title;
                posterUrl = det.movie.posterUrl;
                releaseYear = det.movie.releaseYear;
                slug = det.movie.slug || buildMediaSlug(det.movie.tmdbId, det.movie.title);
              }
            }
          } catch {
            // Fallback gracefully
          }
        }

        return {
          id: row.id,
          mediaId: row.media_id,
          mediaType,
          title,
          posterUrl,
          releaseYear,
          slug,
          displayOrder: row.display_order,
          notes: row.notes || "",
          addedAt: row.added_at,
        };
      })
    );

    const ownerProfile = Array.isArray(list.profiles) ? list.profiles[0] : list.profiles;

    return NextResponse.json({
      collection: {
        id: list.id,
        userId: list.user_id,
        isOwner,
        ownerUsername: ownerProfile?.username || "curator",
        title: list.title,
        description: list.description || "",
        isPrivate: Boolean(list.is_private),
        createdAt: list.created_at,
        updatedAt: list.updated_at,
        items: enrichedItems,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: list } = await supabase
      .from("custom_lists")
      .select("id, user_id")
      .eq("id", id)
      .maybeSingle();

    if (!list || list.user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const parsed = UpdateCollectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    if (payload.action === "update_meta") {
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (payload.title !== undefined) updates.title = payload.title;
      if (payload.description !== undefined) updates.description = payload.description;
      if (payload.isPrivate !== undefined) updates.is_private = payload.isPrivate;

      const { error } = await supabase
        .from("custom_lists")
        .update(updates)
        .eq("id", id)
        .eq("user_id", user.id);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    if (payload.action === "add_item") {
      const { data: existingDup } = await supabase
        .from("custom_list_items")
        .select("id")
        .eq("list_id", id)
        .eq("media_id", payload.mediaId)
        .maybeSingle();

      if (existingDup) {
        return NextResponse.json(
          { error: "This title is already in this collection.", duplicate: true },
          { status: 409 }
        );
      }

      const { data: existingItems } = await supabase
        .from("custom_list_items")
        .select("display_order")
        .eq("list_id", id)
        .order("display_order", { ascending: false })
        .limit(1);
      const nextOrder = (existingItems?.[0]?.display_order ?? -1) + 1;

      const { error } = await supabase.from("custom_list_items").insert({
        list_id: id,
        media_id: payload.mediaId,
        display_order: nextOrder,
        notes: payload.notes || "",
      });
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    if (payload.action === "remove_item") {
      const { error } = await supabase
        .from("custom_list_items")
        .delete()
        .eq("list_id", id)
        .eq("media_id", payload.mediaId);
      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ success: true });
    }

    if (payload.action === "reorder") {
      await Promise.all(
        payload.orderedMediaIds.map((mediaId, index) =>
          supabase
            .from("custom_list_items")
            .update({ display_order: index })
            .eq("list_id", id)
            .eq("media_id", mediaId)
        )
      );
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { error } = await supabase
      .from("custom_lists")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
