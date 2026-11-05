-- 014: Fix RLS mutual recursion on profiles and add standard schema table grants
-- Resolves circular dependency between profiles and user_follows policies

-- 1. Helper function to check follow status without triggering RLS recursion
CREATE OR REPLACE FUNCTION public.is_following(p_follower_id UUID, p_following_id UUID)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF p_follower_id IS NULL OR p_following_id IS NULL THEN
        RETURN false;
    END IF;
    RETURN EXISTS (
        SELECT 1 FROM public.user_follows
        WHERE follower_id = p_follower_id AND following_id = p_following_id
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_following(UUID, UUID) TO anon, authenticated, service_role;

-- 2. Update is_admin_or_moderator and is_blocked_by to use plpgsql with null checks
CREATE OR REPLACE FUNCTION public.is_admin_or_moderator()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_role text;
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;

    SELECT role INTO v_role
    FROM public.profiles
    WHERE id = auth.uid();

    RETURN v_role IN ('admin', 'moderator');
END;
$$;

CREATE OR REPLACE FUNCTION public.is_blocked_by(target_user_id UUID)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF auth.uid() IS NULL THEN
        RETURN false;
    END IF;

    RETURN EXISTS (
        SELECT 1 FROM public.user_blocks
        WHERE blocker_id = target_user_id AND blocked_id = auth.uid()
    );
END;
$$;

-- 3. Update Profiles policy to use is_following helper
ALTER POLICY "Profiles viewable based on privacy"
ON public.profiles
USING (
    is_banned = false
    AND NOT public.is_blocked_by(id)
    AND (
        is_private = false
        OR (SELECT auth.uid()) = id
        OR public.is_following((SELECT auth.uid()), id)
        OR public.is_admin_or_moderator()
    )
);

-- 4. Standard Supabase table grants for schema public
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO anon, authenticated, service_role;
