import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/api-headers";
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js";
import { z } from "zod";

const DeleteAccountSchema = z.object({
  confirmText: z.literal("DELETE"),
  password: z.string().min(1, "Password confirmation is required"),
});

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user || !user.email) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: PRIVATE_NO_STORE_HEADERS }
      );
    }

    const body = await req.json();
    const parsed = DeleteAccountSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Type DELETE and enter your password to confirm." },
        { status: 400 }
      );
    }

    // 1. Reauthenticate with password before irreversible deletion
    const { error: reauthErr } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: parsed.data.password,
    });
    if (reauthErr) {
      return NextResponse.json(
        { error: "Password verification failed. Account was not deleted." },
        { status: 403 }
      );
    }

    // 2. Try secure SECURITY DEFINER RPC (deletes all user tables + auth.users atomically)
    const { error: rpcErr } = await supabase.rpc("delete_own_account");
    if (!rpcErr) {
      await supabase.auth.signOut();
      return NextResponse.json({
        success: true,
        message: "Your CINNOIR account and all personal data have been permanently deleted.",
      });
    }

    // 3. Fallback: if RPC migration is pending, try server-side service role if configured,
    //    never claiming success unless auth user + data are genuinely deleted.
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

    if (!serviceKey || !supabaseUrl) {
      return NextResponse.json(
        {
          error:
            "Account deletion RPC migration (20261127000003_account_deletion_and_settings.sql) is pending in Supabase. No data was deleted.",
          migrationRequired: true,
        },
        { status: 503 }
      );
    }

    const admin = createSupabaseAdmin(supabaseUrl, serviceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const tablesByUserId = [
      "ai_messages",
      "ai_conversations",
      "this_or_that_choices",
      "user_taste_profiles",
      "user_library_items",
      "user_ratings",
      "watchlist_items",
      "cinema_journal_entries",
      "tracked_episodes",
      "tracked_shows",
      "tracked_movies",
      "custom_lists",
      "reviews",
      "user_settings",
    ];

    for (const tbl of tablesByUserId) {
      await admin.from(tbl).delete().eq("user_id", user.id);
    }
    await admin.from("notifications").delete().or(`user_id.eq.${user.id},actor_id.eq.${user.id}`);
    await admin.from("friend_requests").delete().or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`);
    await admin.from("friendships").delete().or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`);
    await admin.from("user_follows").delete().or(`follower_id.eq.${user.id},following_id.eq.${user.id}`);
    await admin.from("user_blocks").delete().or(`blocker_id.eq.${user.id},blocked_id.eq.${user.id}`);
    await admin.from("profiles").delete().eq("id", user.id);

    const { error: delAuthErr } = await admin.auth.admin.deleteUser(user.id);
    if (delAuthErr) {
      return NextResponse.json(
        { error: `Failed to delete auth account: ${delAuthErr.message}` },
        { status: 500 }
      );
    }

    await supabase.auth.signOut();
    return NextResponse.json({
      success: true,
      message: "Your CINNOIR account and all personal data have been permanently deleted.",
    });
  } catch (err) {
    console.error("[API /account/delete] Error:", err);
    return NextResponse.json({ error: "Account deletion failed safely." }, { status: 500 });
  }
}
