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
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_is_service_role boolean;
    v_is_admin boolean;
BEGIN
    -- Explicitly verify caller credentials:
    -- 1. Service-role token via JWT claim
    -- 2. Verified admin/moderator via public.is_admin_or_moderator()
    -- NOTE: Never check current_user or session_user, as inside a SECURITY DEFINER function
    -- current_user resolves to the function owner (postgres), which would allow regular users to bypass protection.
    v_is_service_role := (COALESCE(auth.jwt()->>'role', auth.role()) = 'service_role');
    v_is_admin := public.is_admin_or_moderator();

    IF v_is_service_role OR v_is_admin THEN
        RETURN NEW;
    END IF;

    IF TG_OP = 'INSERT' THEN
        -- Non-admins cannot insert admin/moderator roles or alter banned state
        NEW.role := 'user';
        NEW.is_banned := false;
    ELSIF TG_OP = 'UPDATE' THEN
        -- Non-admins cannot elevate their own role, unban themselves, change id or created_at
        NEW.role := OLD.role;
        NEW.is_banned := OLD.is_banned;
        NEW.id := OLD.id;
        NEW.created_at := OLD.created_at;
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
-- STEP 5: VERIFY & ATTACH REGISTRATION TRIGGER ON AUTH.USERS (NO SWALLOWED ERRORS)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
    v_tgname text;
    v_proname text;
    v_enabled char(1);
BEGIN
    SELECT t.tgname, p.proname, t.tgenabled INTO v_tgname, v_proname, v_enabled
    FROM pg_trigger t
    JOIN pg_class c ON c.oid = t.tgrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_proc p ON p.oid = t.tgfoid
    JOIN pg_namespace pn ON pn.oid = p.pronamespace
    WHERE n.nspname = 'auth' 
      AND c.relname = 'users' 
      AND t.tgname = 'on_auth_user_created'
      AND pn.nspname = 'public';

    IF v_tgname IS NULL THEN
        CREATE OR REPLACE TRIGGER on_auth_user_created
            AFTER INSERT ON auth.users
            FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
        RAISE NOTICE 'Created and attached missing on_auth_user_created trigger on auth.users pointing to public.handle_new_user()';
    ELSIF v_enabled != 'O' THEN
        ALTER TABLE auth.users ENABLE TRIGGER on_auth_user_created;
        RAISE NOTICE 'Enabled existing on_auth_user_created trigger on auth.users';
    ELSE
        RAISE NOTICE 'Trigger on_auth_user_created is already active and properly points to public.handle_new_user() on auth.users';
    END IF;
END $$;
