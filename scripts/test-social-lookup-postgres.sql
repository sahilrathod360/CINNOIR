-- Run in the isolated CINNOIR QA database. All fixture writes are rolled back.
BEGIN;
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('c2000000-0000-4000-8000-000000000001', 'cinnoir_follow_a@example.invalid', '{"username":"cinnoir_follow_a"}'),
  ('c2000000-0000-4000-8000-000000000002', 'cinnoir_follow_b@example.invalid', '{"username":"cinnoir_follow_b"}');
UPDATE public.profiles SET is_private = true WHERE id = 'c2000000-0000-4000-8000-000000000002';
INSERT INTO public.user_follows (follower_id, following_id) VALUES
  ('c2000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000002');

SET LOCAL ROLE anon;
DO $test$
BEGIN
  IF has_function_privilege(current_user, 'public.are_friends(uuid,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous role retains friendship RPC access';
  END IF;
  IF EXISTS (SELECT FROM public.profiles WHERE id = 'c2000000-0000-4000-8000-000000000002') THEN
    RAISE EXCEPTION 'Private profile visible to signed-out viewer';
  END IF;
  IF NOT EXISTS (SELECT FROM public.profiles WHERE id = 'c2000000-0000-4000-8000-000000000001') THEN
    RAISE EXCEPTION 'Public profile unavailable to signed-out viewer';
  END IF;
END;
$test$;

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'c2000000-0000-4000-8000-000000000001';
DO $test$
BEGIN
  IF has_function_privilege(current_user, 'public.are_friends(uuid,uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Authenticated role retains unused friendship RPC access';
  END IF;
  IF NOT EXISTS (SELECT FROM public.profiles WHERE id = 'c2000000-0000-4000-8000-000000000002') THEN
    RAISE EXCEPTION 'Existing follower lost access under the profile privacy policy';
  END IF;
END;
$test$;

ROLLBACK;
SELECT 'PASS' AS result, count(*) AS fixture_users_remaining FROM auth.users
WHERE id IN ('c2000000-0000-4000-8000-000000000001', 'c2000000-0000-4000-8000-000000000002');
