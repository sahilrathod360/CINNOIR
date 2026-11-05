-- 007: NOIRTRACKER (Show, Episode & Movie Tracking)
-- CINNOIR Master Database Architecture

CREATE TABLE IF NOT EXISTS public.tracked_shows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'watching' CHECK (status IN ('watching', 'completed', 'paused', 'dropped')) NOT NULL,
    tracked_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    last_watched_at TIMESTAMPTZ,
    UNIQUE (user_id, media_id)
);

CREATE INDEX IF NOT EXISTS idx_tracked_shows_user ON public.tracked_shows (user_id);
CREATE INDEX IF NOT EXISTS idx_tracked_shows_media ON public.tracked_shows (media_id);

CREATE TABLE IF NOT EXISTS public.tracked_episodes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id TEXT NOT NULL,
    season_number INTEGER NOT NULL,
    episode_number INTEGER NOT NULL,
    watched_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, media_id, season_number, episode_number)
);

CREATE INDEX IF NOT EXISTS idx_tracked_episodes_lookup ON public.tracked_episodes (user_id, media_id);

CREATE TABLE IF NOT EXISTS public.tracked_movies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id TEXT NOT NULL,
    release_date DATE,
    release_type VARCHAR(20) DEFAULT 'theatrical' CHECK (release_type IN ('theatrical', 'digital', 'festival')),
    reminder_enabled BOOLEAN DEFAULT true NOT NULL,
    is_watched BOOLEAN DEFAULT false NOT NULL,
    tracked_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, media_id)
);

CREATE INDEX IF NOT EXISTS idx_tracked_movies_user ON public.tracked_movies (user_id);
CREATE INDEX IF NOT EXISTS idx_tracked_movies_media ON public.tracked_movies (media_id);
