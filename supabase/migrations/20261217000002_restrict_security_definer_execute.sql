-- 20261217000002: Restrict SECURITY DEFINER function execution
-- Keeps client-callable RPCs available only to signed-in users and removes direct
-- API execution from internal trigger functions. Existing rows and policies are unchanged.

-- Authenticated social actions may create notifications through the guarded RPC.
REVOKE EXECUTE ON FUNCTION public.create_social_notification(
  UUID, VARCHAR, VARCHAR, TEXT, VARCHAR, JSONB
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_social_notification(
  UUID, VARCHAR, VARCHAR, TEXT, VARCHAR, JSONB
) TO authenticated, service_role;

-- Account deletion authenticates with auth.uid() and must never be exposed to guests.
REVOKE EXECUTE ON FUNCTION public.delete_own_account()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_own_account()
  TO authenticated, service_role;

-- Trigger functions are invoked by their triggers, not through PostgREST RPC.
REVOKE EXECUTE ON FUNCTION public.handle_new_user()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user()
  TO supabase_auth_admin, service_role;

REVOKE EXECUTE ON FUNCTION public.sync_season_review_likes_count()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sync_season_review_likes_count()
  TO service_role;
