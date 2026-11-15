-- 015: User Film Library, Central Taste Profiles & This-or-That Choices
-- CINNOIR Master Database Architecture

-- ============================================================================
-- 1. USER LIBRARY ITEMS
-- Stores user's personal film collection (watched, ratings, reviews, watchlist, favorites)
-- Supports decimal ratings (0.5 to 5.0) matching Letterboxd scale
-- ============================================================================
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
CREATE INDEX IF NOT EXISTS idx_user_library_tmdb ON public.user_library_items (tmdb_id, media_type);

-- Updated_at trigger
CREATE OR REPLACE TRIGGER trigger_user_library_items_updated_at
    BEFORE UPDATE ON public.user_library_items
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 2. USER TASTE PROFILES
-- Central multi-dimensional narrative trait profile per user
-- Calibrated naturally from 5-star ratings, reviews, favorites, and This or That
-- ============================================================================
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

CREATE INDEX IF NOT EXISTS idx_user_taste_profiles_user ON public.user_taste_profiles (user_id);

CREATE OR REPLACE TRIGGER trigger_user_taste_profiles_updated_at
    BEFORE UPDATE ON public.user_taste_profiles
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 3. THIS OR THAT CHOICES
-- Persists pairwise comparison choices per user to train taste intelligence
-- ============================================================================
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

-- ============================================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- Strict user-data isolation: each user can only read and mutate their own data
-- ============================================================================
ALTER TABLE public.user_library_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_taste_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.this_or_that_choices ENABLE ROW LEVEL SECURITY;

-- user_library_items policies
CREATE POLICY "Users can view own library items"
    ON public.user_library_items FOR SELECT
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can insert own library items"
    ON public.user_library_items FOR INSERT
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update own library items"
    ON public.user_library_items FOR UPDATE
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can delete own library items"
    ON public.user_library_items FOR DELETE
    USING ((SELECT auth.uid()) = user_id);

-- user_taste_profiles policies
CREATE POLICY "Users can view own taste profile"
    ON public.user_taste_profiles FOR SELECT
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can insert own taste profile"
    ON public.user_taste_profiles FOR INSERT
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can update own taste profile"
    ON public.user_taste_profiles FOR UPDATE
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can delete own taste profile"
    ON public.user_taste_profiles FOR DELETE
    USING ((SELECT auth.uid()) = user_id);

-- this_or_that_choices policies
CREATE POLICY "Users can view own this-or-that choices"
    ON public.this_or_that_choices FOR SELECT
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can insert own this-or-that choices"
    ON public.this_or_that_choices FOR INSERT
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- Explicit table grants to authenticated and service_role
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_library_items TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_taste_profiles TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.this_or_that_choices TO authenticated, service_role;
