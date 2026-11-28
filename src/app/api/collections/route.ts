import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { z } from "zod";

const CreateCollectionSchema = z.object({
  title: z.string().trim().min(1, "Collection name is required").max(100),
  description: z.string().trim().max(500).optional().default(""),
  isPrivate: z.boolean().optional().default(false),
});

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let query = supabase
      .from("custom_lists")
      .select("*, custom_list_items(id, media_id, display_order)")
      .order("updated_at", { ascending: false });

    if (user) {
      query = query.or(`user_id.eq.${user.id},is_private.eq.false`);
    } else {
      query = query.eq("is_private", false);
    }

    const { data, error } = await query.limit(40);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const collections = (data || []).map((row) => ({
      id: row.id,
      userId: row.user_id,
      isOwner: Boolean(user && row.user_id === user.id),
      title: row.title,
      description: row.description || "",
      isPrivate: Boolean(row.is_private),
      itemCount: Array.isArray(row.custom_list_items) ? row.custom_list_items.length : 0,
      items: Array.isArray(row.custom_list_items)
        ? [...row.custom_list_items].sort((a, b) => a.display_order - b.display_order)
        : [],
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    return NextResponse.json({
      collections,
      authenticated: Boolean(user),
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
    const parsed = CreateCollectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid collection payload", details: parsed.error.format() },
        { status: 400 }
      );
    }

    await ensureUserProfile(supabase, user);

    const { data, error } = await supabase
      .from("custom_lists")
      .insert({
        user_id: user.id,
        title: parsed.data.title,
        description: parsed.data.description || "",
        is_private: parsed.data.isPrivate,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      collection: {
        id: data.id,
        userId: data.user_id,
        isOwner: true,
        title: data.title,
        description: data.description || "",
        isPrivate: Boolean(data.is_private),
        itemCount: 0,
        items: [],
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
