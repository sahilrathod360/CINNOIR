-- 011: Comprehensive Row Level Security (RLS) Policies
-- CINNOIR Master Database Architecture

-- 1. Enable RLS on all 21 public tables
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

-- Helper function to check if viewer is blocked by target user
CREATE OR REPLACE FUNCTION public.is_blocked_by(target_user_id UUID)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_blocks
        WHERE blocker_id = target_user_id AND blocked_id = (SELECT auth.uid())
    );
$$;

-- Helper function to check if current user is an admin or moderator
CREATE OR REPLACE FUNCTION public.is_admin_or_moderator()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = (SELECT auth.uid()) AND role IN ('admin', 'moderator')
    );
$$;

GRANT EXECUTE ON FUNCTION public.is_blocked_by(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin_or_moderator() TO anon, authenticated, service_role;

-- ============================================================================
-- PROFILES POLICIES (Enforces private profiles & blocks)
-- ============================================================================
DROP POLICY IF EXISTS "Profiles are publicly viewable" ON public.profiles;
DROP POLICY IF EXISTS "Profiles viewable based on privacy" ON public.profiles;
CREATE POLICY "Profiles viewable based on privacy"
    ON public.profiles FOR SELECT
    USING (
        is_banned = false 
        AND NOT public.is_blocked_by(id)
        AND (
            is_private = false
            OR (SELECT auth.uid()) = id
            OR EXISTS (
                SELECT 1 FROM public.user_follows
                WHERE follower_id = (SELECT auth.uid()) AND following_id = profiles.id
            )
            OR public.is_admin_or_moderator()
        )
    );

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING ((SELECT auth.uid()) = id)
    WITH CHECK ((SELECT auth.uid()) = id);

-- ============================================================================
-- USER SETTINGS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Users view own settings" ON public.user_settings;
CREATE POLICY "Users view own settings"
    ON public.user_settings FOR SELECT
    USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users update own settings" ON public.user_settings;
CREATE POLICY "Users update own settings"
    ON public.user_settings FOR UPDATE
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- SOCIAL GRAPH POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Follows are viewable" ON public.user_follows;
DROP POLICY IF EXISTS "Follows are viewable based on privacy" ON public.user_follows;
CREATE POLICY "Follows are viewable based on privacy"
    ON public.user_follows FOR SELECT
    USING (
        (SELECT auth.uid()) = follower_id
        OR (SELECT auth.uid()) = following_id
        OR (
            EXISTS (SELECT 1 FROM public.profiles WHERE id = following_id AND is_private = false)
            AND NOT public.is_blocked_by(following_id)
        )
        OR public.is_admin_or_moderator()
    );

DROP POLICY IF EXISTS "Users manage own follows" ON public.user_follows;
CREATE POLICY "Users manage own follows"
    ON public.user_follows FOR ALL
    USING ((SELECT auth.uid()) = follower_id)
    WITH CHECK (
        (SELECT auth.uid()) = follower_id
        AND NOT public.is_blocked_by(following_id)
    );

DROP POLICY IF EXISTS "Blocks viewable by blocker" ON public.user_blocks;
CREATE POLICY "Blocks viewable by blocker"
    ON public.user_blocks FOR SELECT
    USING ((SELECT auth.uid()) = blocker_id);

DROP POLICY IF EXISTS "Users manage own blocks" ON public.user_blocks;
CREATE POLICY "Users manage own blocks"
    ON public.user_blocks FOR ALL
    USING ((SELECT auth.uid()) = blocker_id)
    WITH CHECK ((SELECT auth.uid()) = blocker_id);

-- ============================================================================
-- CANONICAL MEDIA POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Media items viewable by all" ON public.media_items;
CREATE POLICY "Media items viewable by all"
    ON public.media_items FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Authenticated users can insert media items" ON public.media_items;
CREATE POLICY "Authenticated users can insert media items"
    ON public.media_items FOR INSERT
    WITH CHECK ((SELECT auth.role()) = 'authenticated');

DROP POLICY IF EXISTS "Authenticated users can update media items" ON public.media_items;
CREATE POLICY "Authenticated users can update media items"
    ON public.media_items FOR UPDATE
    USING ((SELECT auth.role()) = 'authenticated');

-- ============================================================================
-- USER RATINGS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Ratings viewable based on profile privacy" ON public.user_ratings;
CREATE POLICY "Ratings viewable based on profile privacy"
    ON public.user_ratings FOR SELECT
    USING (
        (SELECT auth.uid()) = user_id
        OR (
            EXISTS (
                SELECT 1 FROM public.profiles 
                WHERE id = user_ratings.user_id 
                  AND (
                      is_private = false
                      OR EXISTS (
                          SELECT 1 FROM public.user_follows 
                          WHERE follower_id = (SELECT auth.uid()) AND following_id = user_ratings.user_id
                      )
                  )
            )
            AND NOT public.is_blocked_by(user_id)
        )
        OR public.is_admin_or_moderator()
    );

DROP POLICY IF EXISTS "Users manage own ratings" ON public.user_ratings;
CREATE POLICY "Users manage own ratings"
    ON public.user_ratings FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- REVIEWS & LIKES POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Reviews viewable by community" ON public.reviews;
CREATE POLICY "Reviews viewable by community"
    ON public.reviews FOR SELECT
    USING (
        (
            is_quarantined = false 
            AND NOT public.is_blocked_by(user_id)
            AND (
                EXISTS (SELECT 1 FROM public.profiles WHERE id = reviews.user_id AND is_private = false)
                OR EXISTS (SELECT 1 FROM public.user_follows WHERE follower_id = (SELECT auth.uid()) AND following_id = reviews.user_id)
                OR (SELECT auth.uid()) = user_id
            )
        )
        OR (SELECT auth.uid()) = user_id
        OR public.is_admin_or_moderator()
    );

DROP POLICY IF EXISTS "Users manage own reviews" ON public.reviews;
CREATE POLICY "Users manage own reviews"
    ON public.reviews FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Review likes viewable by all" ON public.review_likes;
CREATE POLICY "Review likes viewable by all"
    ON public.review_likes FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Users manage own review likes" ON public.review_likes;
CREATE POLICY "Users manage own review likes"
    ON public.review_likes FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- WATCHLIST & JOURNAL POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Watchlist viewable based on privacy" ON public.watchlist_items;
CREATE POLICY "Watchlist viewable based on privacy"
    ON public.watchlist_items FOR SELECT
    USING (
        (SELECT auth.uid()) = user_id
        OR (
            EXISTS (
                SELECT 1 FROM public.profiles 
                WHERE id = watchlist_items.user_id 
                  AND (
                      is_private = false
                      OR EXISTS (
                          SELECT 1 FROM public.user_follows 
                          WHERE follower_id = (SELECT auth.uid()) AND following_id = watchlist_items.user_id
                      )
                  )
            )
            AND NOT public.is_blocked_by(user_id)
        )
        OR public.is_admin_or_moderator()
    );

DROP POLICY IF EXISTS "Users manage own watchlist" ON public.watchlist_items;
CREATE POLICY "Users manage own watchlist"
    ON public.watchlist_items FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Journal viewable based on privacy" ON public.cinema_journal_entries;
CREATE POLICY "Journal viewable based on privacy"
    ON public.cinema_journal_entries FOR SELECT
    USING (
        (SELECT auth.uid()) = user_id
        OR (
            EXISTS (
                SELECT 1 FROM public.profiles 
                WHERE id = cinema_journal_entries.user_id 
                  AND (
                      is_private = false
                      OR EXISTS (
                          SELECT 1 FROM public.user_follows 
                          WHERE follower_id = (SELECT auth.uid()) AND following_id = cinema_journal_entries.user_id
                      )
                  )
            )
            AND NOT public.is_blocked_by(user_id)
        )
        OR public.is_admin_or_moderator()
    );

DROP POLICY IF EXISTS "Users manage own journal" ON public.cinema_journal_entries;
CREATE POLICY "Users manage own journal"
    ON public.cinema_journal_entries FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- NOIRTRACKER POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Users manage own tracked shows" ON public.tracked_shows;
CREATE POLICY "Users manage own tracked shows"
    ON public.tracked_shows FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own tracked episodes" ON public.tracked_episodes;
CREATE POLICY "Users manage own tracked episodes"
    ON public.tracked_episodes FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage own tracked movies" ON public.tracked_movies;
CREATE POLICY "Users manage own tracked movies"
    ON public.tracked_movies FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- CUSTOM LISTS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Lists viewable if public or owner" ON public.custom_lists;
CREATE POLICY "Lists viewable if public or owner"
    ON public.custom_lists FOR SELECT
    USING (
        (
            is_private = false 
            AND NOT public.is_blocked_by(user_id)
            AND (
                EXISTS (SELECT 1 FROM public.profiles WHERE id = custom_lists.user_id AND is_private = false)
                OR EXISTS (SELECT 1 FROM public.user_follows WHERE follower_id = (SELECT auth.uid()) AND following_id = custom_lists.user_id)
                OR (SELECT auth.uid()) = user_id
            )
        )
        OR (SELECT auth.uid()) = user_id
        OR public.is_admin_or_moderator()
    );

DROP POLICY IF EXISTS "Users manage own custom lists" ON public.custom_lists;
CREATE POLICY "Users manage own custom lists"
    ON public.custom_lists FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "List items viewable if list viewable" ON public.custom_list_items;
CREATE POLICY "List items viewable if list viewable"
    ON public.custom_list_items FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.custom_lists
            WHERE id = custom_list_items.list_id
              AND (
                  (
                      is_private = false 
                      AND NOT public.is_blocked_by(user_id)
                      AND (
                          EXISTS (SELECT 1 FROM public.profiles WHERE id = custom_lists.user_id AND is_private = false)
                          OR EXISTS (SELECT 1 FROM public.user_follows WHERE follower_id = (SELECT auth.uid()) AND following_id = custom_lists.user_id)
                          OR (SELECT auth.uid()) = user_id
                      )
                  )
                  OR (SELECT auth.uid()) = user_id
                  OR public.is_admin_or_moderator()
              )
        )
    );

DROP POLICY IF EXISTS "Users manage items in own lists" ON public.custom_list_items;
CREATE POLICY "Users manage items in own lists"
    ON public.custom_list_items FOR ALL
    USING (
        EXISTS (
            SELECT 1 FROM public.custom_lists
            WHERE id = custom_list_items.list_id AND user_id = (SELECT auth.uid())
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.custom_lists
            WHERE id = custom_list_items.list_id AND user_id = (SELECT auth.uid())
        )
    );

-- ============================================================================
-- COMMENTS & REACTIONS POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Comments viewable by community" ON public.comments;
CREATE POLICY "Comments viewable by community"
    ON public.comments FOR SELECT
    USING (
        (is_quarantined = false AND NOT public.is_blocked_by(user_id))
        OR (SELECT auth.uid()) = user_id
        OR public.is_admin_or_moderator()
    );

DROP POLICY IF EXISTS "Users manage own comments" ON public.comments;
CREATE POLICY "Users manage own comments"
    ON public.comments FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Reactions viewable by all" ON public.reactions;
CREATE POLICY "Reactions viewable by all"
    ON public.reactions FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Users manage own reactions" ON public.reactions;
CREATE POLICY "Users manage own reactions"
    ON public.reactions FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- NOTIFICATIONS, REPORTS & AUDIT POLICIES
-- ============================================================================
DROP POLICY IF EXISTS "Users see own notifications" ON public.notifications;
CREATE POLICY "Users see own notifications"
    ON public.notifications FOR SELECT
    USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users update own notifications" ON public.notifications;
CREATE POLICY "Users update own notifications"
    ON public.notifications FOR UPDATE
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can file content reports" ON public.content_reports;
CREATE POLICY "Users can file content reports"
    ON public.content_reports FOR INSERT
    WITH CHECK ((SELECT auth.uid()) = reporter_id);

DROP POLICY IF EXISTS "Reports viewable by moderators" ON public.content_reports;
CREATE POLICY "Reports viewable by moderators"
    ON public.content_reports FOR SELECT
    USING (public.is_admin_or_moderator() OR (SELECT auth.uid()) = reporter_id);

-- Strictly protect provider cache: NO public or authenticated access (service_role only)
DROP POLICY IF EXISTS "Provider cache is publicly readable" ON public.provider_cache;
DROP POLICY IF EXISTS "Provider cache writable by authenticated" ON public.provider_cache;

-- Audit logs viewable only by admins
DROP POLICY IF EXISTS "Audit logs viewable only by admins" ON public.system_audit_logs;
CREATE POLICY "Audit logs viewable only by admins"
    ON public.system_audit_logs FOR SELECT
    USING (public.is_admin_or_moderator());
