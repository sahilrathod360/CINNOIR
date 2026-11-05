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

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING ((SELECT auth.uid()) = id)
    WITH CHECK ((SELECT auth.uid()) = id);

-- ============================================================================
-- USER SETTINGS POLICIES
-- ============================================================================
CREATE POLICY "Users view own settings"
    ON public.user_settings FOR SELECT
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users update own settings"
    ON public.user_settings FOR UPDATE
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- SOCIAL GRAPH POLICIES
-- ============================================================================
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

CREATE POLICY "Users manage own follows"
    ON public.user_follows FOR ALL
    USING ((SELECT auth.uid()) = follower_id)
    WITH CHECK (
        (SELECT auth.uid()) = follower_id
        AND NOT public.is_blocked_by(following_id)
    );

CREATE POLICY "Blocks viewable by blocker"
    ON public.user_blocks FOR SELECT
    USING ((SELECT auth.uid()) = blocker_id);

CREATE POLICY "Users manage own blocks"
    ON public.user_blocks FOR ALL
    USING ((SELECT auth.uid()) = blocker_id)
    WITH CHECK ((SELECT auth.uid()) = blocker_id);

-- ============================================================================
-- CANONICAL MEDIA POLICIES
-- ============================================================================
CREATE POLICY "Media items viewable by all"
    ON public.media_items FOR SELECT
    USING (true);

CREATE POLICY "Authenticated users can insert media items"
    ON public.media_items FOR INSERT
    WITH CHECK ((SELECT auth.role()) = 'authenticated');

CREATE POLICY "Authenticated users can update media items"
    ON public.media_items FOR UPDATE
    USING ((SELECT auth.role()) = 'authenticated');

-- ============================================================================
-- USER RATINGS POLICIES
-- ============================================================================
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

CREATE POLICY "Users manage own ratings"
    ON public.user_ratings FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- REVIEWS & LIKES POLICIES
-- ============================================================================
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

CREATE POLICY "Users manage own reviews"
    ON public.reviews FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Review likes viewable by all"
    ON public.review_likes FOR SELECT
    USING (true);

CREATE POLICY "Users manage own review likes"
    ON public.review_likes FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- WATCHLIST & JOURNAL POLICIES
-- ============================================================================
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

CREATE POLICY "Users manage own watchlist"
    ON public.watchlist_items FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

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

CREATE POLICY "Users manage own journal"
    ON public.cinema_journal_entries FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- NOIRTRACKER POLICIES
-- ============================================================================
CREATE POLICY "Users manage own tracked shows"
    ON public.tracked_shows FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users manage own tracked episodes"
    ON public.tracked_episodes FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users manage own tracked movies"
    ON public.tracked_movies FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- CUSTOM LISTS POLICIES
-- ============================================================================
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

CREATE POLICY "Users manage own custom lists"
    ON public.custom_lists FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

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
CREATE POLICY "Comments viewable by community"
    ON public.comments FOR SELECT
    USING (
        (is_quarantined = false AND NOT public.is_blocked_by(user_id))
        OR (SELECT auth.uid()) = user_id
        OR public.is_admin_or_moderator()
    );

CREATE POLICY "Users manage own comments"
    ON public.comments FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Reactions viewable by all"
    ON public.reactions FOR SELECT
    USING (true);

CREATE POLICY "Users manage own reactions"
    ON public.reactions FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

-- ============================================================================
-- NOTIFICATIONS, REPORTS & AUDIT POLICIES
-- ============================================================================
CREATE POLICY "Users see own notifications"
    ON public.notifications FOR SELECT
    USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users update own notifications"
    ON public.notifications FOR UPDATE
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY "Users can file content reports"
    ON public.content_reports FOR INSERT
    WITH CHECK ((SELECT auth.uid()) = reporter_id);

CREATE POLICY "Reports viewable by moderators"
    ON public.content_reports FOR SELECT
    USING (public.is_admin_or_moderator() OR (SELECT auth.uid()) = reporter_id);

-- Provider cache has NO policies for public or authenticated roles (service_role only).
-- Audit logs viewable only by admins
CREATE POLICY "Audit logs viewable only by admins"
    ON public.system_audit_logs FOR SELECT
    USING (public.is_admin_or_moderator());
