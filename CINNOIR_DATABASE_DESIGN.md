# CINNOIR — Master Database Design & Schema Specification (Phase 0)

**Date:** November 5, 2026  
**Architect:** Principal Software Architect & Database Engineer  
**Database Engine:** PostgreSQL 15+ (Hosted on Supabase Free Tier)  
**Security Model:** Mandatory PostgreSQL Row Level Security (RLS) on all exposed tables  
**Budget:** STRICTLY ₹0 (Zero-Cost Operational Mandate)  

---

## 1. Schema Overview & Entity Relationship Architecture

The CINNOIR database is organized into 5 logical clusters:
1. **Identity & Social Graph:** `profiles`, `user_settings`, `user_follows`, `user_blocks`.
2. **Canonical Cinema Catalog:** `media_items`, `media_genres`, `provider_cache`.
3. **User Library & Tracking:** `user_ratings`, `reviews`, `review_likes`, `watchlist_items`, `tracked_shows`, `tracked_episodes`, `tracked_movies`, `cinema_journal_entries`.
4. **Community & Lists:** `custom_lists`, `custom_list_items`, `comments`, `reactions`.
5. **System, Alerts & Safety:** `notifications`, `content_reports`, `system_audit_logs`.

---

## 2. Complete SQL Schema & DDL Definitions

```sql
-- Enable necessary PostgreSQL extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. PROFILES & USER SETTINGS
-- ============================================================================

CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    username VARCHAR(30) UNIQUE NOT NULL,
    display_name VARCHAR(60) NOT NULL,
    bio TEXT DEFAULT '',
    avatar_url TEXT DEFAULT '',
    location VARCHAR(100) DEFAULT '',
    favorite_genres TEXT[] DEFAULT '{}',
    favorite_movie_ids UUID[] DEFAULT '{}',
    favorite_tv_ids UUID[] DEFAULT '{}',
    is_private BOOLEAN DEFAULT false NOT NULL,
    is_banned BOOLEAN DEFAULT false NOT NULL,
    role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'moderator', 'admin')) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT username_format_check CHECK (username ~* '^[a-zA-Z0-9_]{3,30}$')
);

CREATE TABLE public.user_settings (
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

-- ============================================================================
-- 2. SOCIAL GRAPH: FOLLOWS & BLOCKS
-- ============================================================================

CREATE TABLE public.user_follows (
    follower_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    following_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    PRIMARY KEY (follower_id, following_id),
    CONSTRAINT cannot_follow_self CHECK (follower_id <> following_id)
);

CREATE TABLE public.user_blocks (
    blocker_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    blocked_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    PRIMARY KEY (blocker_id, blocked_id),
    CONSTRAINT cannot_block_self CHECK (blocker_id <> blocked_id)
);

-- ============================================================================
-- 3. CANONICAL CINEMA CATALOG
-- ============================================================================

CREATE TABLE public.media_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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

-- Fast lookup index for external IDs
CREATE INDEX idx_media_items_tmdb ON public.media_items (tmdb_id, media_type);
CREATE INDEX idx_media_items_slug ON public.media_items (slug);
CREATE INDEX idx_media_items_genres ON public.media_items USING gin(genres);

-- ============================================================================
-- 4. USER RATINGS & REVIEWS
-- ============================================================================

CREATE TABLE public.user_ratings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id UUID NOT NULL REFERENCES public.media_items(id) ON DELETE CASCADE,
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    rated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, media_id)
);

CREATE INDEX idx_user_ratings_user ON public.user_ratings (user_id);
CREATE INDEX idx_user_ratings_media ON public.user_ratings (media_id);

CREATE TABLE public.reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id UUID NOT NULL REFERENCES public.media_items(id) ON DELETE CASCADE,
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    review_text TEXT NOT NULL,
    contains_spoilers BOOLEAN DEFAULT false NOT NULL,
    likes_count INTEGER DEFAULT 0 NOT NULL,
    is_pinned BOOLEAN DEFAULT false NOT NULL,
    is_quarantined BOOLEAN DEFAULT false NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT min_review_length CHECK (char_length(review_text) >= 10)
);

CREATE INDEX idx_reviews_media ON public.reviews (media_id, created_at DESC);
CREATE INDEX idx_reviews_user ON public.reviews (user_id);

CREATE TABLE public.review_likes (
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    review_id UUID REFERENCES public.reviews(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    PRIMARY KEY (user_id, review_id)
);

-- ============================================================================
-- 5. WATCHLIST & VIEWING HISTORY
-- ============================================================================

CREATE TABLE public.watchlist_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id UUID NOT NULL REFERENCES public.media_items(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL CHECK (status IN ('want_to_watch', 'watching', 'watched', 'dropped')),
    priority SMALLINT DEFAULT 2 CHECK (priority BETWEEN 1 AND 3) NOT NULL,
    notes TEXT DEFAULT '',
    added_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, media_id)
);

CREATE INDEX idx_watchlist_user_status ON public.watchlist_items (user_id, status);

CREATE TABLE public.cinema_journal_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id UUID NOT NULL REFERENCES public.media_items(id) ON DELETE CASCADE,
    watched_on DATE DEFAULT CURRENT_DATE NOT NULL,
    rating SMALLINT CHECK (rating BETWEEN 1 AND 5),
    logged_notes TEXT DEFAULT '',
    is_rewatch BOOLEAN DEFAULT false NOT NULL,
    venue VARCHAR(20) DEFAULT 'home' CHECK (venue IN ('home', 'theater', 'festival', 'airplane', 'other')) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_journal_user_date ON public.cinema_journal_entries (user_id, watched_on DESC);

-- ============================================================================
-- 6. TV EPISODE & MOVIE TRACKING (NOIRTRACKER)
-- ============================================================================

CREATE TABLE public.tracked_shows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id UUID NOT NULL REFERENCES public.media_items(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'watching' CHECK (status IN ('watching', 'completed', 'paused', 'dropped')) NOT NULL,
    tracked_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    last_watched_at TIMESTAMPTZ,
    UNIQUE (user_id, media_id)
);

CREATE TABLE public.tracked_episodes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id UUID NOT NULL REFERENCES public.media_items(id) ON DELETE CASCADE,
    season_number INTEGER NOT NULL,
    episode_number INTEGER NOT NULL,
    watched_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, media_id, season_number, episode_number)
);

CREATE INDEX idx_tracked_episodes_lookup ON public.tracked_episodes (user_id, media_id);

CREATE TABLE public.tracked_movies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id UUID NOT NULL REFERENCES public.media_items(id) ON DELETE CASCADE,
    release_date DATE,
    release_type VARCHAR(20) DEFAULT 'theatrical' CHECK (release_type IN ('theatrical', 'digital', 'festival')),
    reminder_enabled BOOLEAN DEFAULT true NOT NULL,
    is_watched BOOLEAN DEFAULT false NOT NULL,
    tracked_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, media_id)
);

-- ============================================================================
-- 7. PUBLIC & PRIVATE LISTS
-- ============================================================================

CREATE TABLE public.custom_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title VARCHAR(100) NOT NULL,
    description TEXT DEFAULT '',
    is_private BOOLEAN DEFAULT false NOT NULL,
    likes_count INTEGER DEFAULT 0 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE public.custom_list_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    list_id UUID NOT NULL REFERENCES public.custom_lists(id) ON DELETE CASCADE,
    media_id UUID NOT NULL REFERENCES public.media_items(id) ON DELETE CASCADE,
    display_order INTEGER DEFAULT 0 NOT NULL,
    notes TEXT DEFAULT '',
    added_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (list_id, media_id)
);

CREATE INDEX idx_custom_list_items_list ON public.custom_list_items (list_id, display_order ASC);

-- ============================================================================
-- 8. COMMENTS & REACTIONS
-- ============================================================================

CREATE TABLE public.comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('review', 'list')),
    target_id UUID NOT NULL,
    parent_id UUID REFERENCES public.comments(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    is_deleted BOOLEAN DEFAULT false NOT NULL,
    is_quarantined BOOLEAN DEFAULT false NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT min_comment_length CHECK (char_length(content) >= 1)
);

CREATE INDEX idx_comments_target ON public.comments (target_type, target_id, created_at ASC);

CREATE TABLE public.reactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('review', 'comment', 'list')),
    target_id UUID NOT NULL,
    reaction_type VARCHAR(20) NOT NULL CHECK (reaction_type IN ('like', 'fire', 'heart', 'applause')),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, target_type, target_id, reaction_type)
);

-- ============================================================================
-- 9. NOTIFICATIONS & SAFETY / MODERATION
-- ============================================================================

CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    type VARCHAR(30) NOT NULL CHECK (type IN ('follow', 'review_like', 'comment', 'reply', 'release_reminder', 'episode_airing', 'system')),
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    link VARCHAR(255),
    is_read BOOLEAN DEFAULT false NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_notifications_user ON public.notifications (user_id, is_read, created_at DESC);

CREATE TABLE public.content_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('review', 'comment', 'list', 'profile')),
    target_id UUID NOT NULL,
    reason VARCHAR(50) NOT NULL CHECK (reason IN ('spam', 'harassment', 'spoilers_unmarked', 'hate_speech', 'misinformation', 'other')),
    details TEXT DEFAULT '',
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed', 'actioned')) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE TABLE public.provider_cache (
    cache_key TEXT PRIMARY KEY,
    provider VARCHAR(30) NOT NULL,
    payload JSONB NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX idx_provider_cache_expiry ON public.provider_cache (expires_at);

CREATE TABLE public.system_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL,
    ip_address INET,
    user_agent TEXT,
    details JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);
```

---

## 3. Database Triggers & Automated Functions

### 3.1 Automatic Profile & Settings Provisioning

```sql
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
DECLARE
    clean_username text;
BEGIN
    -- Extract or synthesize clean username from raw metadata or email
    clean_username := COALESCE(
        new.raw_user_meta_data->>'username',
        split_part(new.email, '@', 1)
    );
    -- Ensure clean alphanumeric characters
    clean_username := regexp_replace(clean_username, '[^a-zA-Z0-9_]', '', 'g');
    IF length(clean_username) < 3 THEN
        clean_username := 'cine_' || substr(md5(random()::text), 1, 6);
    END IF;

    -- Ensure unique username
    WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = clean_username) LOOP
        clean_username := clean_username || substr(md5(random()::text), 1, 3);
    END LOOP;

    -- Insert profile
    INSERT INTO public.profiles (id, username, display_name, avatar_url)
    VALUES (
        new.id,
        clean_username,
        COALESCE(new.raw_user_meta_data->>'display_name', clean_username),
        COALESCE(new.raw_user_meta_data->>'avatar_url', '')
    );

    -- Insert default settings
    INSERT INTO public.user_settings (user_id)
    VALUES (new.id);

    RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

### 3.2 Atomic Community Rating & Likes Recalculation

```sql
CREATE OR REPLACE FUNCTION public.recalculate_media_ratings()
RETURNS trigger AS $$
DECLARE
    target_media_id UUID;
BEGIN
    target_media_id := COALESCE(NEW.media_id, OLD.media_id);
    UPDATE public.media_items
    SET 
        community_rating = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM public.user_ratings WHERE media_id = target_media_id), 0.0),
        community_votes_count = (SELECT COUNT(*) FROM public.user_ratings WHERE media_id = target_media_id)
    WHERE id = target_media_id;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_user_rating_change
    AFTER INSERT OR UPDATE OR DELETE ON public.user_ratings
    FOR EACH ROW EXECUTE FUNCTION public.recalculate_media_ratings();

-- Review likes counter trigger
CREATE OR REPLACE FUNCTION public.handle_review_like_counter()
RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE public.reviews SET likes_count = likes_count + 1 WHERE id = NEW.review_id;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE public.reviews SET likes_count = GREATEST(0, likes_count - 1) WHERE id = OLD.review_id;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_review_like_change
    AFTER INSERT OR DELETE ON public.review_likes
    FOR EACH ROW EXECUTE FUNCTION public.handle_review_like_counter();
```

---

## 4. Row Level Security (RLS) Policies

All tables have RLS explicitly enabled:

```sql
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.review_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.watchlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cinema_journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracked_shows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracked_episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tracked_movies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_audit_logs ENABLE ROW LEVEL SECURITY;
```

### 4.1 Selective Policy Implementations

```sql
-- Profiles: Anyone can view non-banned profiles; owner can update
CREATE POLICY "Public profiles are viewable by everyone"
    ON public.profiles FOR SELECT
    USING (is_banned = false);

CREATE POLICY "Users can update their own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

-- Settings: Only owner can view and update
CREATE POLICY "Users view own settings"
    ON public.user_settings FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users update own settings"
    ON public.user_settings FOR UPDATE
    USING (auth.uid() = user_id);

-- User Ratings: Visible if target user profile is public or is viewer
CREATE POLICY "Ratings viewable based on profile privacy"
    ON public.user_ratings FOR SELECT
    USING (
        auth.uid() = user_id OR
        EXISTS (
            SELECT 1 FROM public.profiles 
            WHERE id = user_ratings.user_id AND is_private = false
        )
    );

CREATE POLICY "Users can insert own ratings"
    ON public.user_ratings FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own ratings"
    ON public.user_ratings FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own ratings"
    ON public.user_ratings FOR DELETE
    USING (auth.uid() = user_id);

-- Custom Lists: Public lists viewable by all; private lists viewable only by author
CREATE POLICY "Lists viewable if public or owner"
    ON public.custom_lists FOR SELECT
    USING (
        is_private = false OR 
        auth.uid() = user_id
    );

CREATE POLICY "Users manage own custom lists"
    ON public.custom_lists FOR ALL
    USING (auth.uid() = user_id);

-- Notifications: Strictly viewable and modifiable by recipient
CREATE POLICY "Users see own notifications"
    ON public.notifications FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users update own notifications"
    ON public.notifications FOR UPDATE
    USING (auth.uid() = user_id);
```

---

## 5. Migration Execution Order

Migrations must be run in exact numeric sequence:

1. `001_extensions_and_utilities.sql` (UUID, cryptographic extensions, updated_at trigger helper).
2. `002_profiles_and_settings.sql` (Profiles table, user_settings table, auth trigger).
3. `003_social_graph.sql` (Follows and blocks tables, self-reference check constraints).
4. `004_canonical_media.sql` (Media items catalog, indexes on TMDB/slug).
5. `005_ratings_and_reviews.sql` (Ratings, reviews, likes, aggregate recalculation triggers).
6. `006_watchlists_and_journal.sql` (Watchlist items, cinema journal entries).
7. `007_noirtracker.sql` (Tracked shows, tracked episodes, tracked upcoming movies).
8. `008_custom_lists.sql` (Lists, list items with display order).
9. `009_comments_and_reactions.sql` (Comments tree, polymorphic reactions).
10. `010_notifications_and_moderation.sql` (Notifications, content reports, provider cache).
11. `011_rls_security_policies.sql` (Enforce RLS and apply all policy rules).
