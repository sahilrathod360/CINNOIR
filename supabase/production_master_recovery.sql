-- ============================================================================
-- CINNOIR MASTER PRODUCTION RECOVERY & HARDENING MIGRATION
-- Database: Supabase Mumbai (eqskfubuvwhctyojkcru)
-- 
-- 100% IDEMPOTENT & NON-DESTRUCTIVE:
-- - Preserves all existing user data (johncena17, james360, cinnoirtest...)
-- - Fortifies against privilege escalation (blocks role='admin' on INSERT and UPDATE)
-- - Backfills missing profile & settings for orphaned users (sahil360)
-- - Creates high-performance user_library_items, user_taste_profiles, this_or_that_choices
-- - Re-attaches on_auth_user_created registration trigger without swallowing errors
-- ============================================================================

-- ----------------------------------------------------------------------------
-- STEP 1: CREATE USER LIBRARY, TASTE PROFILES & PAIRWISE TABLES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_library_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id TEXT NOT NULL,
    tmdb_id INTEGER,
    media_type VARCHAR(10) DEFAULT 'movie' NOT NULL CHECK (media_type IN ('movie', 'tv')),
    title VARCHAR(255) NOT NULL,
    release_year INTEGER,
    poster_path TEXT,
    backdrop_path TEXT,
    genres TEXT[] DEFAULT '{}',
    overview TEXT,
    is_watched BOOLEAN DEFAULT false NOT NULL,
    is_liked BOOLEAN DEFAULT false NOT NULL,
    is_favorite BOOLEAN DEFAULT false NOT NULL,
    in_watchlist BOOLEAN DEFAULT false NOT NULL,
    rating NUMERIC(2, 1) CHECK (rating IS NULL OR (rating >= 0.5 AND rating <= 5.0)),
    watched_date DATE,
    rewatch BOOLEAN DEFAULT false NOT NULL,
    review_text TEXT,
    letterboxd_uri TEXT,
    import_source VARCHAR(50) DEFAULT 'letterboxd' NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, media_id)
);

CREATE INDEX IF NOT EXISTS idx_user_library_user_watched ON public.user_library_items (user_id, is_watched);
CREATE INDEX IF NOT EXISTS idx_user_library_user_rating ON public.user_library_items (user_id, rating DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_user_library_user_favorite ON public.user_library_items (user_id, is_favorite);
CREATE INDEX IF NOT EXISTS idx_user_library_user_watchlist ON public.user_library_items (user_id, in_watchlist);
CREATE INDEX IF NOT EXISTS idx_user_library_media_lookup ON public.user_library_items (media_id);

CREATE TABLE IF NOT EXISTS public.user_taste_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
    archetype VARCHAR(100) DEFAULT 'The Eclectic Observer' NOT NULL,
    archetype_description TEXT,
    traits JSONB DEFAULT '[]'::jsonb NOT NULL,
    top_genres JSONB DEFAULT '[]'::jsonb NOT NULL,
    favorite_themes TEXT[] DEFAULT '{}',
    disliked_themes TEXT[] DEFAULT '{}',
    pacing_preference VARCHAR(30) DEFAULT 'balanced' NOT NULL,
    era_distribution JSONB DEFAULT '{}'::jsonb NOT NULL,
    confidence_score NUMERIC(3, 2) DEFAULT 0.50 NOT NULL,
    evidence_count INTEGER DEFAULT 0 NOT NULL,
    last_calculated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.this_or_that_choices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    item_a_id TEXT NOT NULL,
    item_b_id TEXT NOT NULL,
    chosen_item_id TEXT NOT NULL,
    media_type VARCHAR(10) DEFAULT 'movie' NOT NULL CHECK (media_type IN ('movie', 'tv')),
    category VARCHAR(50) DEFAULT 'general' NOT NULL,
    chosen_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_this_or_that_user ON public.this_or_that_choices (user_id, chosen_at DESC);

-- Updated_at triggers
DROP TRIGGER IF EXISTS trigger_user_library_items_updated_at ON public.user_library_items;
CREATE TRIGGER trigger_user_library_items_updated_at
    BEFORE UPDATE ON public.user_library_items
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trigger_user_taste_profiles_updated_at ON public.user_taste_profiles;
CREATE TRIGGER trigger_user_taste_profiles_updated_at
    BEFORE UPDATE ON public.user_taste_profiles
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Enable RLS on new tables
ALTER TABLE public.user_library_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_taste_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.this_or_that_choices ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- STEP 2: HARDEN PRIVILEGE ESCALATION PROTECTION TRIGGER (BEFORE INSERT OR UPDATE)
-- ----------------------------------------------------------------------------

-- 2A: Dedicated Administrator Authorization Helper
CREATE OR REPLACE FUNCTION public.is_admin()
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

    RETURN v_role = 'admin';
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated, service_role;

-- 2B: Moderator/Admin Combined Authorization Helper (for general read/moderation policies)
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

GRANT EXECUTE ON FUNCTION public.is_admin_or_moderator() TO anon, authenticated, service_role;

-- 2C: Restrained Privilege Protection Trigger Function
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_is_service_role boolean;
    v_is_admin boolean;
    v_is_moderator boolean;
BEGIN
    -- 1. Explicitly verify caller credentials via PostgREST JWT claims and database roles
    -- NEVER check current_user or session_user, as inside a SECURITY DEFINER function
    -- current_user resolves to the function owner (postgres).
    v_is_service_role := (COALESCE(auth.jwt()->>'role', auth.role()) = 'service_role');
    v_is_admin := public.is_admin();

    -- 2. Genuine Administrator or Service Role: Full bypass
    IF v_is_service_role OR v_is_admin THEN
        RETURN NEW;
    END IF;

    -- 3. Check if caller is a moderator
    v_is_moderator := public.is_admin_or_moderator();

    -- 4. INSERT protection
    IF TG_OP = 'INSERT' THEN
        -- Neither ordinary users nor moderators can insert non-user roles or banned status
        NEW.role := 'user';
        NEW.is_banned := false;
        RETURN NEW;
    END IF;

    -- 5. UPDATE protection
    IF TG_OP = 'UPDATE' THEN
        -- Immutable identity fields: id and created_at are locked for all non-admins
        NEW.id := OLD.id;
        NEW.created_at := OLD.created_at;

        -- Role lock: non-admins (including moderators) can NEVER change role
        NEW.role := OLD.role;

        -- Moderation rules:
        IF v_is_moderator THEN
            -- A moderator can only moderate ordinary users (role = 'user'), never admins or fellow moderators
            IF OLD.role != 'user' THEN
                NEW.is_banned := OLD.is_banned;
            END IF;
            -- A moderator can never alter their own is_banned status (cannot unban themselves)
            IF (SELECT auth.uid()) = OLD.id THEN
                NEW.is_banned := OLD.is_banned;
            END IF;
        ELSE
            -- Ordinary users can never modify their own is_banned status
            NEW.is_banned := OLD.is_banned;
        END IF;

        RETURN NEW;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_protect_profile_fields ON public.profiles;
CREATE TRIGGER trigger_protect_profile_fields
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged_fields();

-- ----------------------------------------------------------------------------
-- STEP 3: CREATE RESTRAINED RLS POLICIES FOR USER-OWNED DATA
-- ----------------------------------------------------------------------------
DO $$
BEGIN
    -- profiles INSERT policy (strictly limits authenticated users to role='user' and is_banned=false)
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Users can insert own profile') THEN
        CREATE POLICY "Users can insert own profile"
            ON public.profiles FOR INSERT
            WITH CHECK (
                (SELECT auth.uid()) = id
                AND (role IS NULL OR role = 'user')
                AND (is_banned IS NULL OR is_banned = false)
            );
    END IF;

    -- Admins can update any profile
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Admins can update any profile') THEN
        CREATE POLICY "Admins can update any profile"
            ON public.profiles FOR UPDATE
            USING (public.is_admin())
            WITH CHECK (public.is_admin());
    END IF;

    -- Moderators can moderate ordinary user profiles
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Moderators can moderate user profiles') THEN
        CREATE POLICY "Moderators can moderate user profiles"
            ON public.profiles FOR UPDATE
            USING (public.is_admin_or_moderator() AND role = 'user')
            WITH CHECK (public.is_admin_or_moderator() AND role = 'user');
    END IF;

    -- user_settings INSERT policy
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_settings' AND policyname = 'Users can insert own settings') THEN
        CREATE POLICY "Users can insert own settings"
            ON public.user_settings FOR INSERT
            WITH CHECK ((SELECT auth.uid()) = user_id);
    END IF;

    -- user_library_items policies
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_library_items' AND policyname = 'Users view own library') THEN
        CREATE POLICY "Users view own library" ON public.user_library_items FOR SELECT USING ((SELECT auth.uid()) = user_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_library_items' AND policyname = 'Users insert own library') THEN
        CREATE POLICY "Users insert own library" ON public.user_library_items FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_library_items' AND policyname = 'Users update own library') THEN
        CREATE POLICY "Users update own library" ON public.user_library_items FOR UPDATE USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_library_items' AND policyname = 'Users delete own library') THEN
        CREATE POLICY "Users delete own library" ON public.user_library_items FOR DELETE USING ((SELECT auth.uid()) = user_id);
    END IF;

    -- user_taste_profiles policies
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_taste_profiles' AND policyname = 'Users view own taste') THEN
        CREATE POLICY "Users view own taste" ON public.user_taste_profiles FOR SELECT USING ((SELECT auth.uid()) = user_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_taste_profiles' AND policyname = 'Users manage own taste') THEN
        CREATE POLICY "Users manage own taste" ON public.user_taste_profiles FOR ALL USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
    END IF;

    -- this_or_that_choices policies
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'this_or_that_choices' AND policyname = 'Users view own choices') THEN
        CREATE POLICY "Users view own choices" ON public.this_or_that_choices FOR SELECT USING ((SELECT auth.uid()) = user_id);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'this_or_that_choices' AND policyname = 'Users insert own choices') THEN
        CREATE POLICY "Users insert own choices" ON public.this_or_that_choices FOR INSERT WITH CHECK ((SELECT auth.uid()) = user_id);
    END IF;
END $$;

-- Standard table grants to authenticated and service_role
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_settings TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_library_items TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_taste_profiles TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.this_or_that_choices TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- STEP 4: UNIVERSAL RETROACTIVE BACKFILL FOR ORPHANED ACCOUNTS (sahil360)
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- STEP 5: VERIFY & ATTACH REGISTRATION TRIGGER ON AUTH.USERS (FOUR-CASE REPAIR)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    v_tg_exists boolean := false;
    v_proname text;
    v_nspname text;
    v_enabled char(1);
    v_is_correct boolean := false;
BEGIN
    -- Query pg_trigger and pg_proc to inspect current trigger state
    SELECT 
        true,
        p.proname,
        pn.nspname,
        t.tgenabled
    INTO 
        v_tg_exists,
        v_proname,
        v_nspname,
        v_enabled
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    LEFT JOIN pg_proc p ON p.oid = t.tgfoid
    LEFT JOIN pg_namespace pn ON pn.oid = p.pronamespace
    WHERE n.nspname = 'auth' 
      AND c.relname = 'users' 
      AND t.tgname = 'on_auth_user_created';

    v_tg_exists := COALESCE(v_tg_exists, false);
    v_is_correct := (v_tg_exists AND v_proname = 'handle_new_user' AND v_nspname = 'public');

    -- CASE 1: Missing trigger -> Create it
    IF NOT v_tg_exists THEN
        CREATE TRIGGER on_auth_user_created
            AFTER INSERT ON auth.users
            FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
        RAISE NOTICE 'Case 1: Created missing on_auth_user_created trigger on auth.users pointing to public.handle_new_user()';

    -- CASE 3: Existing trigger with incorrect function -> Safely replace it
    ELSIF NOT v_is_correct THEN
        DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
        CREATE TRIGGER on_auth_user_created
            AFTER INSERT ON auth.users
            FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
        RAISE NOTICE 'Case 3: Safely replaced incorrect trigger (was pointing to %.%) with public.handle_new_user()', v_nspname, v_proname;

    -- CASE 2: Correct function but disabled trigger -> Enable it
    ELSIF v_enabled != 'O' THEN
        ALTER TABLE auth.users ENABLE TRIGGER on_auth_user_created;
        RAISE NOTICE 'Case 2: Enabled existing on_auth_user_created trigger on auth.users';

    -- CASE 4: Correct and enabled trigger -> Leave unchanged
    ELSE
        RAISE NOTICE 'Case 4: Trigger on_auth_user_created is already active, enabled, and correctly pointing to public.handle_new_user()';
    END IF;
END $$;
