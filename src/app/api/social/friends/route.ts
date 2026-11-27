import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/ensureProfile";
import { dispatchSocialNotification } from "@/lib/notifications";
import { checkRateLimit } from "@/lib/rateLimit";
import { z } from "zod";

const FriendActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("send_request"),
    targetUserId: z.string().uuid("Invalid target user ID"),
  }),
  z.object({
    action: z.literal("accept_request"),
    requestId: z.string().uuid("Invalid request ID"),
  }),
  z.object({
    action: z.literal("reject_request"),
    requestId: z.string().uuid("Invalid request ID"),
  }),
  z.object({
    action: z.literal("cancel_request"),
    requestId: z.string().uuid("Invalid request ID"),
  }),
  z.object({
    action: z.literal("remove_friend"),
    friendId: z.string().uuid("Invalid friend ID"),
  }),
]);

function isMissingRelationError(err: { code?: string; message?: string } | null) {
  if (!err) return false;
  return (
    err.code === "PGRST205" ||
    err.code === "42P01" ||
    err.message?.includes("Could not find the table") ||
    false
  );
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

    const [friendshipsRes, requestsRes] = await Promise.all([
      supabase
        .from("friendships")
        .select("id, user_id_1, user_id_2, created_at")
        .or(`user_id_1.eq.${user.id},user_id_2.eq.${user.id}`),
      supabase
        .from("friend_requests")
        .select("id, sender_id, receiver_id, status, created_at")
        .or(`sender_id.eq.${user.id},receiver_id.eq.${user.id}`)
        .eq("status", "pending"),
    ]);

    if (isMissingRelationError(friendshipsRes.error) || isMissingRelationError(requestsRes.error)) {
      return NextResponse.json({
        friends: [],
        incomingRequests: [],
        outgoingRequests: [],
        migrationRequired: true,
      });
    }

    if (friendshipsRes.error) {
      return NextResponse.json({ error: friendshipsRes.error.message }, { status: 500 });
    }
    if (requestsRes.error) {
      return NextResponse.json({ error: requestsRes.error.message }, { status: 500 });
    }

    const friendRows = friendshipsRes.data || [];
    const reqRows = requestsRes.data || [];

    const profileIds = new Set<string>();
    friendRows.forEach((f) => {
      profileIds.add(f.user_id_1 === user.id ? f.user_id_2 : f.user_id_1);
    });
    reqRows.forEach((r) => {
      profileIds.add(r.sender_id === user.id ? r.receiver_id : r.sender_id);
    });

    const profileMap = new Map<
      string,
      { id: string; username: string; display_name: string | null; avatar_url: string | null; bio: string | null }
    >();

    if (profileIds.size > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, username, display_name, avatar_url, bio")
        .in("id", Array.from(profileIds));

      (profiles || []).forEach((p) => profileMap.set(p.id, p));
    }

    const friends = friendRows.map((f) => {
      const otherId = f.user_id_1 === user.id ? f.user_id_2 : f.user_id_1;
      const prof = profileMap.get(otherId);
      return {
        friendshipId: f.id,
        id: otherId,
        username: prof?.username || "cinephile",
        displayName: prof?.display_name || prof?.username || "Cinephile",
        avatarUrl: prof?.avatar_url || "",
        bio: prof?.bio || "",
        since: f.created_at,
      };
    });

    const incomingRequests = reqRows
      .filter((r) => r.receiver_id === user.id)
      .map((r) => {
        const prof = profileMap.get(r.sender_id);
        return {
          requestId: r.id,
          userId: r.sender_id,
          username: prof?.username || "cinephile",
          displayName: prof?.display_name || prof?.username || "Cinephile",
          avatarUrl: prof?.avatar_url || "",
          createdAt: r.created_at,
        };
      });

    const outgoingRequests = reqRows
      .filter((r) => r.sender_id === user.id)
      .map((r) => {
        const prof = profileMap.get(r.receiver_id);
        return {
          requestId: r.id,
          userId: r.receiver_id,
          username: prof?.username || "cinephile",
          displayName: prof?.display_name || prof?.username || "Cinephile",
          avatarUrl: prof?.avatar_url || "",
          createdAt: r.created_at,
        };
      });

    return NextResponse.json({
      friends,
      incomingRequests,
      outgoingRequests,
      migrationRequired: false,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load friends";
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

    const actorProfile = await ensureUserProfile(supabase, user);
    const actorUsername = actorProfile?.username || user.user_metadata?.username || "cinephile";

    const body = await req.json();
    const parsed = FriendActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request" },
        { status: 400 }
      );
    }

    const payload = parsed.data;

    switch (payload.action) {
      case "send_request": {
        const rl = checkRateLimit(`friend-req:${user.id}`, 20, 60_000);
        if (!rl.allowed) {
          return NextResponse.json(
            { error: "Too many friend requests. Please wait a moment." },
            { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
          );
        }

        if (payload.targetUserId === user.id) {
          return NextResponse.json({ error: "You cannot send a friend request to yourself." }, { status: 400 });
        }

        // Check if either user has blocked the other
        const { data: blockRow } = await supabase
          .from("user_blocks")
          .select("id")
          .or(
            `and(blocker_id.eq.${user.id},blocked_id.eq.${payload.targetUserId}),and(blocker_id.eq.${payload.targetUserId},blocked_id.eq.${user.id})`
          )
          .maybeSingle();

        if (blockRow) {
          return NextResponse.json(
            { error: "Cannot send friend request because one of the accounts has blocked the other." },
            { status: 403 }
          );
        }

        const [u1, u2] =
          user.id < payload.targetUserId
            ? [user.id, payload.targetUserId]
            : [payload.targetUserId, user.id];

        // Check if already friends
        const { data: existingFriend, error: friendCheckErr } = await supabase
          .from("friendships")
          .select("id")
          .eq("user_id_1", u1)
          .eq("user_id_2", u2)
          .maybeSingle();

        if (isMissingRelationError(friendCheckErr)) {
          return NextResponse.json(
            { error: "Social friendships database migration has not been applied yet.", migrationRequired: true },
            { status: 503 }
          );
        }

        if (existingFriend) {
          return NextResponse.json({ error: "You are already friends with this user." }, { status: 409 });
        }

        // Check if reverse pending request exists (auto-accept or notify)
        const { data: reverseReq } = await supabase
          .from("friend_requests")
          .select("id, sender_id, receiver_id")
          .eq("sender_id", payload.targetUserId)
          .eq("receiver_id", user.id)
          .eq("status", "pending")
          .maybeSingle();

        if (reverseReq) {
          // Mutual desire: accept incoming request cleanly
          const { error: updErr } = await supabase
            .from("friend_requests")
            .update({ status: "accepted" })
            .eq("id", reverseReq.id);
          if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });

          const { error: insErr } = await supabase
            .from("friendships")
            .insert({ user_id_1: u1, user_id_2: u2 });
          if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });

          await dispatchSocialNotification(supabase, {
            recipientId: payload.targetUserId,
            type: "social",
            title: "Friend Request Accepted",
            message: `@${actorUsername} accepted your friend request.`,
            link: `/profile/${actorUsername}`,
            data: { actorUsername },
          });

          return NextResponse.json({ success: true, status: "accepted" });
        }

        // Insert new pending request
        const { data: inserted, error: insertErr } = await supabase
          .from("friend_requests")
          .insert({
            sender_id: user.id,
            receiver_id: payload.targetUserId,
            status: "pending",
          })
          .select()
          .single();

        if (insertErr) {
          const isDuplicate = insertErr.code === "23505";
          return NextResponse.json(
            { error: isDuplicate ? "A friend request is already pending." : insertErr.message },
            { status: isDuplicate ? 409 : 400 }
          );
        }

        await dispatchSocialNotification(supabase, {
          recipientId: payload.targetUserId,
          type: "social",
          title: "New Friend Request",
          message: `@${actorUsername} sent you a friend request.`,
          link: "/profile?tab=friends",
          data: { actorUsername, requestId: inserted?.id },
        });

        return NextResponse.json({ success: true, request: inserted, status: "pending" });
      }

      case "accept_request": {
        const { data: reqRow, error: fetchErr } = await supabase
          .from("friend_requests")
          .select("*")
          .eq("id", payload.requestId)
          .eq("receiver_id", user.id)
          .eq("status", "pending")
          .maybeSingle();

        if (fetchErr) return NextResponse.json({ error: fetchErr.message }, { status: 500 });
        if (!reqRow) return NextResponse.json({ error: "Pending friend request not found." }, { status: 404 });

        const { error: updErr } = await supabase
          .from("friend_requests")
          .update({ status: "accepted" })
          .eq("id", reqRow.id);

        if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });

        const [u1, u2] =
          reqRow.sender_id < reqRow.receiver_id
            ? [reqRow.sender_id, reqRow.receiver_id]
            : [reqRow.receiver_id, reqRow.sender_id];

        const { error: insErr } = await supabase
          .from("friendships")
          .upsert({ user_id_1: u1, user_id_2: u2 }, { onConflict: "user_id_1,user_id_2" });

        if (insErr) return NextResponse.json({ error: insErr.message }, { status: 500 });

        await dispatchSocialNotification(supabase, {
          recipientId: reqRow.sender_id,
          type: "social",
          title: "Friend Request Accepted",
          message: `@${actorUsername} accepted your friend request.`,
          link: `/profile/${actorUsername}`,
          data: { actorUsername },
        });

        return NextResponse.json({ success: true, status: "accepted" });
      }

      case "reject_request": {
        const { error } = await supabase
          .from("friend_requests")
          .update({ status: "rejected" })
          .eq("id", payload.requestId)
          .eq("receiver_id", user.id)
          .eq("status", "pending");

        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true, status: "rejected" });
      }

      case "cancel_request": {
        const { error } = await supabase
          .from("friend_requests")
          .update({ status: "cancelled" })
          .eq("id", payload.requestId)
          .eq("sender_id", user.id)
          .eq("status", "pending");

        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true, status: "cancelled" });
      }

      case "remove_friend": {
        const [u1, u2] =
          user.id < payload.friendId ? [user.id, payload.friendId] : [payload.friendId, user.id];

        const { error } = await supabase
          .from("friendships")
          .delete()
          .eq("user_id_1", u1)
          .eq("user_id_2", u2);

        if (error) return NextResponse.json({ error: error.message }, { status: 500 });
        return NextResponse.json({ success: true, status: "removed" });
      }
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to process friend action";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
