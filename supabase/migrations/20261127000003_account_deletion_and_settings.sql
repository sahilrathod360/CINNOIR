-- 20261127000003: Permanent Self-Service Account Deletion RPC & Extended Settings Preferences
-- Safe, strictly additive migration. Never affects other users' data.

-- 1. Add preferences JSONB column to user_settings for extended settings & import metadata
ALTER TABLE public.user_settings
  ADD COLUMN IF NOT EXISTS preferences JSONB DEFAULT '{}'::jsonb NOT NULL;

-- 2. Add DELETE policy on profiles for self-deletion
DROP POLICY IF EXISTS "Users can delete own profile" ON public.profiles;
CREATE POLICY "Users can delete own profile"
  ON public.profiles FOR DELETE
  TO authenticated
  USING (auth.uid() = id);

-- 3. Secure self-service account deletion RPC (executes strictly for auth.uid())
CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required to delete account';
  END IF;

  -- Delete user-owned rows explicitly before removing auth.users (cascades also apply)
  DELETE FROM public.road_to_doomsday_progress WHERE user_id = v_uid;
  DELETE FROM public.ai_messages WHERE user_id = v_uid;
  DELETE FROM public.ai_conversations WHERE user_id = v_uid;
  DELETE FROM public.this_or_that_choices WHERE user_id = v_uid;
  DELETE FROM public.user_taste_profiles WHERE user_id = v_uid;
  DELETE FROM public.user_library_items WHERE user_id = v_uid;
  DELETE FROM public.user_ratings WHERE user_id = v_uid;
  DELETE FROM public.watchlist_items WHERE user_id = v_uid;
  DELETE FROM public.cinema_journal_entries WHERE user_id = v_uid;
  DELETE FROM public.tracked_episodes WHERE user_id = v_uid;
  DELETE FROM public.tracked_shows WHERE user_id = v_uid;
  DELETE FROM public.tracked_movies WHERE user_id = v_uid;
  DELETE FROM public.custom_lists WHERE user_id = v_uid;
  DELETE FROM public.reviews WHERE user_id = v_uid;
  DELETE FROM public.notifications WHERE user_id = v_uid OR actor_id = v_uid;
  DELETE FROM public.friend_requests WHERE sender_id = v_uid OR receiver_id = v_uid;
  DELETE FROM public.friendships WHERE user_id_1 = v_uid OR user_id_2 = v_uid;
  DELETE FROM public.user_follows WHERE follower_id = v_uid OR following_id = v_uid;
  DELETE FROM public.user_blocks WHERE blocker_id = v_uid OR blocked_id = v_uid;
  DELETE FROM public.user_settings WHERE user_id = v_uid;
  DELETE FROM public.profiles WHERE id = v_uid;
  DELETE FROM auth.users WHERE id = v_uid;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_own_account() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;
