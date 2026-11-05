-- 002: Profiles and User Settings
-- CINNOIR Master Database Architecture

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username VARCHAR(30) UNIQUE NOT NULL,
    display_name VARCHAR(60) NOT NULL,
    bio TEXT DEFAULT '',
    avatar_url TEXT DEFAULT '',
    location VARCHAR(100) DEFAULT '',
    favorite_genres TEXT[] DEFAULT '{}',
    favorite_movie_ids TEXT[] DEFAULT '{}',
    favorite_tv_ids TEXT[] DEFAULT '{}',
    is_private BOOLEAN DEFAULT false NOT NULL,
    is_banned BOOLEAN DEFAULT false NOT NULL,
    role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT username_format_check CHECK (username ~* '^[a-zA-Z0-9_]{3,30}$')
);

CREATE TABLE IF NOT EXISTS public.user_settings (
    user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    accent_color VARCHAR(20) DEFAULT 'gold' CHECK (accent_color IN ('gold', 'crimson', 'silver', 'emerald')) NOT NULL,
    animation_intensity VARCHAR(20) DEFAULT 'full' CHECK (animation_intensity IN ('full', 'subtle', 'off')) NOT NULL,
    reduce_motion BOOLEAN DEFAULT false NOT NULL,
    spoiler_blur BOOLEAN DEFAULT true NOT NULL,
    large_text BOOLEAN DEFAULT false NOT NULL,
    preferred_language VARCHAR(10) DEFAULT 'en' NOT NULL,
    preferred_country VARCHAR(5) DEFAULT 'IN' NOT NULL,
    movie_reminders_enabled BOOLEAN DEFAULT true NOT NULL,
    episode_reminders_enabled BOOLEAN DEFAULT true NOT NULL,
    in_app_alerts_enabled BOOLEAN DEFAULT true NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

-- Updated_at triggers
DROP TRIGGER IF EXISTS trigger_profiles_updated_at ON public.profiles;
CREATE TRIGGER trigger_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trigger_user_settings_updated_at ON public.user_settings;
CREATE TRIGGER trigger_user_settings_updated_at
    BEFORE UPDATE ON public.user_settings
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Privilege protection trigger on profiles
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    -- Only service_role or existing admin can alter privileged fields
    IF NOT public.is_admin_or_moderator() THEN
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
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged_fields();

-- Automatic profile and settings creation trigger on auth.users insert
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    clean_username text;
BEGIN
    clean_username := COALESCE(
        NEW.raw_user_meta_data->>'username',
        split_part(NEW.email, '@', 1)
    );
    -- Strip non-alphanumeric chars
    clean_username := regexp_replace(clean_username, '[^a-zA-Z0-9_]', '', 'g');
    IF length(clean_username) < 3 THEN
        clean_username := 'cine_' || substr(md5(random()::text), 1, 6);
    END IF;

    -- Ensure unique username
    WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = clean_username) LOOP
        clean_username := clean_username || substr(md5(random()::text), 1, 3);
    END LOOP;

    -- Insert Profile (idempotent)
    INSERT INTO public.profiles (id, username, display_name, avatar_url)
    VALUES (
        NEW.id,
        clean_username,
        COALESCE(NEW.raw_user_meta_data->>'display_name', clean_username),
        COALESCE(NEW.raw_user_meta_data->>'avatar_url', '')
    )
    ON CONFLICT (id) DO NOTHING;

    -- Insert User Settings (idempotent)
    INSERT INTO public.user_settings (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
