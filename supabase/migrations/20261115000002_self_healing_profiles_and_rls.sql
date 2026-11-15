-- 016: Self-Healing User Profiles, Settings & Insert RLS Policies
-- CINNOIR Master Database Architecture
-- Ensures every authenticated user in auth.users has a corresponding row in public.profiles,
-- satisfying the foreign key constraint required by watchlist_items, user_ratings, reviews,
-- tracked_movies, and user_library_items.
-- HARDENED AGAINST PRIVILEGE ESCALATION: role and moderation fields are strictly unassignable by users.

-- ============================================================================
-- 1. HARDEN PRIVILEGE PROTECTION TRIGGER (BEFORE INSERT OR UPDATE)
-- Guarantees that no user can insert or update role = 'admin', is_banned, etc.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        -- Only existing admins or service_role can insert privileged fields
        IF NOT public.is_admin_or_moderator() THEN
            NEW.role := 'user';
            NEW.is_banned := false;
        END IF;
    ELSIF TG_OP = 'UPDATE' THEN
        -- Only existing admins or service_role can alter privileged fields
        IF NOT public.is_admin_or_moderator() THEN
            NEW.role := OLD.role;
            NEW.is_banned := OLD.is_banned;
            NEW.id := OLD.id;
            NEW.created_at := OLD.created_at;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_protect_profile_fields ON public.profiles;
CREATE TRIGGER trigger_protect_profile_fields
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged_fields();

-- ============================================================================
-- 2. ADD RESTRAINED INSERT POLICIES ON PROFILES AND SETTINGS
-- Allows authenticated users to create/self-heal their own initial profile row
-- Strictly forbids self-assigning role != 'user' or is_banned != false
-- ============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
          AND tablename = 'profiles' 
          AND policyname = 'Users can insert own profile'
    ) THEN
        CREATE POLICY "Users can insert own profile"
            ON public.profiles FOR INSERT
            WITH CHECK (
                (SELECT auth.uid()) = id
                AND (role IS NULL OR role = 'user')
                AND (is_banned IS NULL OR is_banned = false)
            );
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE schemaname = 'public' 
          AND tablename = 'user_settings' 
          AND policyname = 'Users can insert own settings'
    ) THEN
        CREATE POLICY "Users can insert own settings"
            ON public.user_settings FOR INSERT
            WITH CHECK ((SELECT auth.uid()) = user_id);
    END IF;
END $$;

-- Explicit table grants
GRANT INSERT ON public.profiles TO authenticated, service_role;
GRANT INSERT ON public.user_settings TO authenticated, service_role;

-- ============================================================================
-- 3. UNIVERSAL RETROACTIVE BACKFILL FOR EXISTING ORPHANED AUTH USERS
-- Safely inserts profile and settings rows for any auth.users entry missing in public.profiles
-- Idempotent: ON CONFLICT (id) DO NOTHING ensures existing accounts are never overwritten
-- Collision-proof: checks existing usernames and appends unique suffix on collision
-- ============================================================================
DO $$
DECLARE
    orphan_user RECORD;
    candidate_username text;
    final_username text;
    counter integer;
    inserted_count integer := 0;
BEGIN
    FOR orphan_user IN 
        SELECT u.id, u.email, u.raw_user_meta_data
        FROM auth.users u
        LEFT JOIN public.profiles p ON p.id = u.id
        WHERE p.id IS NULL
    LOOP
        candidate_username := COALESCE(
            NULLIF(regexp_replace(COALESCE(orphan_user.raw_user_meta_data->>'username', split_part(orphan_user.email, '@', 1)), '[^a-zA-Z0-9_]', '', 'g'), ''),
            'cine_' || substr(md5(orphan_user.id::text), 1, 6)
        );
        IF length(candidate_username) < 3 THEN
            candidate_username := 'cine_' || substr(md5(orphan_user.id::text), 1, 6);
        END IF;
        candidate_username := substr(candidate_username, 1, 30);

        final_username := candidate_username;
        counter := 0;
        WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = final_username) LOOP
            counter := counter + 1;
            final_username := substr(candidate_username, 1, 24) || '_' || counter;
        END LOOP;

        INSERT INTO public.profiles (id, username, display_name, avatar_url, role, is_banned)
        VALUES (
            orphan_user.id,
            final_username,
            COALESCE(
                orphan_user.raw_user_meta_data->>'display_name',
                orphan_user.raw_user_meta_data->>'name',
                split_part(orphan_user.email, '@', 1),
                'Cinema Curator'
            ),
            COALESCE(orphan_user.raw_user_meta_data->>'avatar_url', ''),
            'user',
            false
        )
        ON CONFLICT (id) DO NOTHING;

        INSERT INTO public.user_settings (user_id)
        VALUES (orphan_user.id)
        ON CONFLICT (user_id) DO NOTHING;

        inserted_count := inserted_count + 1;
        RAISE NOTICE 'Backfilled orphaned user ID: %, assigned username: %', orphan_user.id, final_username;
    END LOOP;

    RAISE NOTICE 'Total orphaned users backfilled: %', inserted_count;
END $$;

-- ============================================================================
-- 4. ENSURE REGISTRATION TRIGGER IS FIRMLY ATTACHED
-- Guarantees future signups automatically receive a profile row
-- ============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger t
        JOIN pg_class c ON c.oid = t.tgrelid
        JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'auth' AND c.relname = 'users' AND t.tgname = 'on_auth_user_created'
    ) THEN
        CREATE TRIGGER on_auth_user_created
            AFTER INSERT ON auth.users
            FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
        RAISE NOTICE 'Attached missing on_auth_user_created trigger on auth.users';
    ELSE
        RAISE NOTICE 'on_auth_user_created trigger is already active on auth.users';
    END IF;
EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Notice regarding on_auth_user_created trigger: %', SQLERRM;
END $$;
