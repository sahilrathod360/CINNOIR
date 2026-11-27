-- 20261127000001: Real-Time Notifications RPC & Supabase Realtime Publication
-- Safe, strictly additive migration. Preserves all existing RLS and user data.

-- 1. Ensure notifications can be deleted by their own recipient
DROP POLICY IF EXISTS "Users delete own notifications" ON public.notifications;
CREATE POLICY "Users delete own notifications"
  ON public.notifications FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

-- 2. Secure SECURITY DEFINER RPC for social notifications
-- Enforces actor_id = auth.uid() (anti-spoofing), prevents self-notifications,
-- and deduplicates repeated identical events within 5 minutes.
CREATE OR REPLACE FUNCTION public.create_social_notification(
  p_recipient_id UUID,
  p_type VARCHAR(30),
  p_title VARCHAR(150),
  p_message TEXT,
  p_link VARCHAR(255) DEFAULT NULL,
  p_data JSONB DEFAULT '{}'::jsonb
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_id UUID := auth.uid();
  v_notif_id UUID;
BEGIN
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  -- Never notify self
  IF p_recipient_id IS NULL OR p_recipient_id = v_actor_id THEN
    RETURN NULL;
  END IF;

  IF p_type NOT IN ('follow', 'social', 'review_like', 'comment', 'reply') THEN
    RAISE EXCEPTION 'Invalid notification type';
  END IF;

  -- Respect block graph: do not notify if either user blocked the other
  IF EXISTS (
    SELECT 1 FROM public.user_blocks
    WHERE (blocker_id = p_recipient_id AND blocked_id = v_actor_id)
       OR (blocker_id = v_actor_id AND blocked_id = p_recipient_id)
  ) THEN
    RETURN NULL;
  END IF;

  -- Idempotent deduplication within 5 minutes for same recipient/actor/type/link
  SELECT id INTO v_notif_id
  FROM public.notifications
  WHERE user_id = p_recipient_id
    AND actor_id = v_actor_id
    AND type = p_type
    AND COALESCE(link, '') = COALESCE(p_link, '')
    AND created_at > NOW() - INTERVAL '5 minutes'
  LIMIT 1;

  IF v_notif_id IS NOT NULL THEN
    RETURN v_notif_id;
  END IF;

  INSERT INTO public.notifications (user_id, actor_id, type, title, message, link, data)
  VALUES (p_recipient_id, v_actor_id, p_type, p_title, p_message, p_link, COALESCE(p_data, '{}'::jsonb))
  RETURNING id INTO v_notif_id;

  RETURN v_notif_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_social_notification(UUID, VARCHAR, VARCHAR, TEXT, VARCHAR, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_social_notification(UUID, VARCHAR, VARCHAR, TEXT, VARCHAR, JSONB) TO authenticated;

-- 3. Enable Supabase Realtime on public.notifications (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'notifications'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
  END IF;
END
$$;

-- 4. Fast user discovery indexes for 1,000+ users (trigram ILIKE acceleration)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_profiles_username_trgm
  ON public.profiles USING gin (username gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_profiles_display_name_trgm
  ON public.profiles USING gin (display_name gin_trgm_ops);
