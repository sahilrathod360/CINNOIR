-- 004: Canonical Cinema Catalog
-- CINNOIR Master Database Architecture

CREATE TABLE IF NOT EXISTS public.media_items (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    media_type VARCHAR(10) NOT NULL CHECK (media_type IN ('movie', 'tv')),
    tmdb_id INTEGER NOT NULL,
    imdb_id VARCHAR(20),
    tvdb_id INTEGER,
    tvmaze_id INTEGER,
    slug VARCHAR(255) NOT NULL,
    title VARCHAR(255) NOT NULL,
    original_title VARCHAR(255),
    tagline TEXT,
    synopsis TEXT,
    release_date DATE,
    release_year INTEGER,
    runtime_minutes INTEGER,
    seasons_count INTEGER DEFAULT 0,
    episodes_count INTEGER DEFAULT 0,
    poster_path TEXT,
    backdrop_path TEXT,
    trailer_url TEXT,
    genres TEXT[] DEFAULT '{}',
    subgenres TEXT[] DEFAULT '{}',
    themes TEXT[] DEFAULT '{}',
    storytelling_preferences TEXT[] DEFAULT '{}',
    language VARCHAR(10) DEFAULT 'en',
    country VARCHAR(10) DEFAULT 'US',
    director VARCHAR(150),
    tmdb_vote_average NUMERIC(3, 1) DEFAULT 0.0,
    tmdb_vote_count INTEGER DEFAULT 0,
    community_rating NUMERIC(3, 2) DEFAULT 0.0,
    community_votes_count INTEGER DEFAULT 0,
    last_synced_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (media_type, tmdb_id),
    UNIQUE (slug)
);

CREATE INDEX IF NOT EXISTS idx_media_items_tmdb ON public.media_items (tmdb_id, media_type);
CREATE INDEX IF NOT EXISTS idx_media_items_slug ON public.media_items (slug);
CREATE INDEX IF NOT EXISTS idx_media_items_genres ON public.media_items USING gin(genres);
CREATE INDEX IF NOT EXISTS idx_media_items_community_rating ON public.media_items (community_rating DESC);
