-- 006: Watchlists & Cinema Journal
-- CINNOIR Master Database Architecture

CREATE TABLE IF NOT EXISTS public.watchlist_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id TEXT NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('want_to_watch', 'watching', 'watched', 'dropped', 'plan_to_watch', 'completed', 'on_hold')),
    priority SMALLINT DEFAULT 2 CHECK (priority BETWEEN 1 AND 3) NOT NULL,
    note TEXT DEFAULT '',
    category VARCHAR(50) DEFAULT '',
    mood VARCHAR(50) DEFAULT '',
    added_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, media_id)
);

CREATE INDEX IF NOT EXISTS idx_watchlist_user_status ON public.watchlist_items (user_id, status);
CREATE INDEX IF NOT EXISTS idx_watchlist_media ON public.watchlist_items (media_id);

CREATE TABLE IF NOT EXISTS public.cinema_journal_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id TEXT NOT NULL,
    watched_on DATE DEFAULT CURRENT_DATE NOT NULL,
    rating SMALLINT CHECK (rating BETWEEN 1 AND 5),
    logged_notes TEXT DEFAULT '',
    is_rewatch BOOLEAN DEFAULT false NOT NULL,
    venue VARCHAR(20) DEFAULT 'home' CHECK (venue IN ('home', 'theater', 'festival', 'airplane', 'other')) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_journal_user_date ON public.cinema_journal_entries (user_id, watched_on DESC);

DROP TRIGGER IF EXISTS trigger_watchlist_items_updated_at ON public.watchlist_items;
CREATE TRIGGER trigger_watchlist_items_updated_at
    BEFORE UPDATE ON public.watchlist_items
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
