import { SupabaseClient } from "@supabase/supabase-js";

export type SocialNotificationType = "follow" | "social" | "review_like" | "comment" | "reply";

export async function dispatchSocialNotification(
  supabase: SupabaseClient,
  params: {
    recipientId: string;
    type: SocialNotificationType;
    title: string;
    message: string;
    link?: string;
    data?: Record<string, unknown>;
  }
): Promise<void> {
  try {
    await supabase.rpc("create_social_notification", {
      p_recipient_id: params.recipientId,
      p_type: params.type,
      p_title: params.title.slice(0, 150),
      p_message: params.message.slice(0, 500),
      p_link: params.link || null,
      p_data: params.data || {},
    });
  } catch {
    // Non-blocking: if migration hasn't been applied yet, do not fail the primary action
  }
}
