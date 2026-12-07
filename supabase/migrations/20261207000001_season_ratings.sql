-- CINNOIR Season-Specific Ratings, Reviews, Likes & Comments Migration
-- Non-destructive & idempotent: existing series ratings and reviews are untouched.
-- A season rating or review NEVER marks episodes watched or counts a TV show as completed.

-- 1. User Season Ratings (private/owner-scoped per-season rating + watched date)
CREATE TABLE IF NOT EXISTS public.user_season_ratings (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tv_tmdb_id INTEGER NOT NULL CHECK (tv_tmdb_id > 0),
  season_number INTEGER NOT NULL CHECK (season_number >= 0),
  rating NUMERIC(2,1) CHECK (rating IS NULL OR (rating BETWEEN 0.5 AND 5 AND rating * 2 = trunc(rating * 2))),
  watched_date DATE,
  is_watched BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, tv_tmdb_id, season_number)
);

ALTER TABLE public.user_season_ratings ADD COLUMN IF NOT EXISTS is_watched BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_user_season_ratings_user ON public.user_season_ratings (user_id, tv_tmdb_id);

ALTER TABLE public.user_season_ratings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read their season ratings" ON public.user_season_ratings;
CREATE POLICY "Users can read their season ratings" ON public.user_season_ratings
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert their season ratings" ON public.user_season_ratings;
CREATE POLICY "Users can insert their season ratings" ON public.user_season_ratings
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update their season ratings" ON public.user_season_ratings;
CREATE POLICY "Users can update their season ratings" ON public.user_season_ratings
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete their season ratings" ON public.user_season_ratings;
CREATE POLICY "Users can delete their season ratings" ON public.user_season_ratings
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_season_ratings TO authenticated;

-- 2. User Season Reviews (independent per-season review, spoiler flag, watched date, likes_count)
CREATE TABLE IF NOT EXISTS public.user_season_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  tv_tmdb_id INTEGER NOT NULL CHECK (tv_tmdb_id > 0),
  season_number INTEGER NOT NULL CHECK (season_number >= 0),
  rating NUMERIC(2,1) CHECK (rating IS NULL OR (rating BETWEEN 0.5 AND 5 AND rating * 2 = trunc(rating * 2))),
  review_text TEXT NOT NULL CHECK (char_length(trim(review_text)) >= 3 AND char_length(review_text) <= 5000),
  contains_spoilers BOOLEAN NOT NULL DEFAULT false,
  watched_date DATE,
  likes_count INTEGER NOT NULL DEFAULT 0,
  is_moderated BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, tv_tmdb_id, season_number)
);

CREATE INDEX IF NOT EXISTS idx_user_season_reviews_show ON public.user_season_reviews (tv_tmdb_id, season_number, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_season_reviews_user ON public.user_season_reviews (user_id, created_at DESC);

ALTER TABLE public.user_season_reviews ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read visible season reviews" ON public.user_season_reviews;
CREATE POLICY "Public can read visible season reviews" ON public.user_season_reviews
  FOR SELECT TO authenticated, anon
  USING (
    (SELECT auth.uid()) = user_id
    OR (
      is_moderated = false
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = user_season_reviews.user_id AND COALESCE(p.is_private, false) = false AND COALESCE(p.is_banned, false) = false
      )
    )
  );

DROP POLICY IF EXISTS "Users can insert own season reviews" ON public.user_season_reviews;
CREATE POLICY "Users can insert own season reviews" ON public.user_season_reviews
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update own season reviews" ON public.user_season_reviews;
CREATE POLICY "Users can update own season reviews" ON public.user_season_reviews
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete own season reviews" ON public.user_season_reviews;
CREATE POLICY "Users can delete own season reviews" ON public.user_season_reviews
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

GRANT SELECT ON public.user_season_reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_season_reviews TO authenticated;

-- 3. Season Review Likes
CREATE TABLE IF NOT EXISTS public.user_season_review_likes (
  review_id UUID NOT NULL REFERENCES public.user_season_reviews(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (review_id, user_id)
);

ALTER TABLE public.user_season_review_likes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read season review likes" ON public.user_season_review_likes;
CREATE POLICY "Read season review likes" ON public.user_season_review_likes
  FOR SELECT TO authenticated, anon
  USING (
    EXISTS (
      SELECT 1 FROM public.user_season_reviews r
      WHERE r.id = user_season_review_likes.review_id
    )
  );

DROP POLICY IF EXISTS "Users can like season reviews" ON public.user_season_review_likes;
CREATE POLICY "Users can like season reviews" ON public.user_season_review_likes
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.user_season_reviews r
      WHERE r.id = user_season_review_likes.review_id
    )
  );

DROP POLICY IF EXISTS "Users can unlike own season review likes" ON public.user_season_review_likes;
CREATE POLICY "Users can unlike own season review likes" ON public.user_season_review_likes
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

GRANT SELECT ON public.user_season_review_likes TO anon;
GRANT SELECT, INSERT, DELETE ON public.user_season_review_likes TO authenticated;

CREATE OR REPLACE FUNCTION public.sync_season_review_likes_count()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.user_season_reviews
      SET likes_count = COALESCE(likes_count, 0) + 1
      WHERE id = NEW.review_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.user_season_reviews
      SET likes_count = GREATEST(0, COALESCE(likes_count, 0) - 1)
      WHERE id = OLD.review_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_season_review_likes ON public.user_season_review_likes;
CREATE TRIGGER trg_sync_season_review_likes
  AFTER INSERT OR DELETE ON public.user_season_review_likes
  FOR EACH ROW EXECUTE FUNCTION public.sync_season_review_likes_count();

-- 4. Season Review Comments
CREATE TABLE IF NOT EXISTS public.user_season_review_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  review_id UUID NOT NULL REFERENCES public.user_season_reviews(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (char_length(trim(content)) >= 1 AND char_length(content) <= 2000),
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_season_review_comments_review ON public.user_season_review_comments (review_id, created_at ASC);

ALTER TABLE public.user_season_review_comments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Read visible season review comments" ON public.user_season_review_comments;
CREATE POLICY "Read visible season review comments" ON public.user_season_review_comments
  FOR SELECT TO authenticated, anon
  USING (
    EXISTS (
      SELECT 1 FROM public.user_season_reviews r
      WHERE r.id = user_season_review_comments.review_id
    )
  );

DROP POLICY IF EXISTS "Users can comment on visible season reviews" ON public.user_season_review_comments;
CREATE POLICY "Users can comment on visible season reviews" ON public.user_season_review_comments
  FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = user_id
    AND EXISTS (
      SELECT 1 FROM public.user_season_reviews r
      WHERE r.id = user_season_review_comments.review_id
    )
  );

DROP POLICY IF EXISTS "Users can edit own season review comments" ON public.user_season_review_comments;
CREATE POLICY "Users can edit own season review comments" ON public.user_season_review_comments
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete own season review comments" ON public.user_season_review_comments;
CREATE POLICY "Users can delete own season review comments" ON public.user_season_review_comments
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

GRANT SELECT ON public.user_season_review_comments TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_season_review_comments TO authenticated;
