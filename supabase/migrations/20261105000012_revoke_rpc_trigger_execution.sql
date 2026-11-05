-- 012: Revoke RPC execution on internal trigger functions
-- Prevents clients from invoking trigger functions via /rest/v1/rpc

REVOKE EXECUTE ON FUNCTION public.check_report_quarantine() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_review_like_counter() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_comment_moderation_fields() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_profile_privileged_fields() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.protect_review_moderation_fields() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.recalculate_media_ratings() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
