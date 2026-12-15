-- The app and profile policies do not use the privileged friendship helper.
REVOKE EXECUTE ON FUNCTION public.are_friends(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.are_friends(uuid, uuid) TO service_role;

-- The profile policy checks the current viewer's own following relationship.
CREATE OR REPLACE FUNCTION public.is_following(p_follower_id uuid, p_following_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.user_follows
        WHERE follower_id = p_follower_id
          AND follower_id = (SELECT auth.uid())
          AND following_id = p_following_id
    );
$$;

-- Profile reads include anonymous callers. With no viewer identity the helper returns false.
REVOKE EXECUTE ON FUNCTION public.is_following(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_following(uuid, uuid) TO anon, authenticated, service_role;
