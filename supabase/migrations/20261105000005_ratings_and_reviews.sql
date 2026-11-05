-- 005: User Ratings & Reviews
-- CINNOIR Master Database Architecture

CREATE TABLE IF NOT EXISTS public.user_ratings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id UUID NOT NULL REFERENCES public.media_items(id) ON DELETE CASCADE,
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    rated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, media_id)
);

CREATE INDEX IF NOT EXISTS idx_user_ratings_user ON public.user_ratings (user_id);
CREATE INDEX IF NOT EXISTS idx_user_ratings_media ON public.user_ratings (media_id);

CREATE TABLE IF NOT EXISTS public.reviews (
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

CREATE INDEX IF NOT EXISTS idx_reviews_media ON public.reviews (media_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reviews_user ON public.reviews (user_id);

CREATE TABLE IF NOT EXISTS public.review_likes (
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    review_id UUID NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    PRIMARY KEY (user_id, review_id)
);

-- Updated_at triggers
DROP TRIGGER IF EXISTS trigger_user_ratings_updated_at ON public.user_ratings;
CREATE TRIGGER trigger_user_ratings_updated_at
    BEFORE UPDATE ON public.user_ratings
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trigger_reviews_updated_at ON public.reviews;
CREATE TRIGGER trigger_reviews_updated_at
    BEFORE UPDATE ON public.reviews
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Rating aggregation trigger
CREATE OR REPLACE FUNCTION public.recalculate_media_ratings()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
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
$$;

DROP TRIGGER IF EXISTS on_user_rating_change ON public.user_ratings;
CREATE TRIGGER on_user_rating_change
    AFTER INSERT OR UPDATE OR DELETE ON public.user_ratings
    FOR EACH ROW EXECUTE FUNCTION public.recalculate_media_ratings();

-- Review likes counter trigger
CREATE OR REPLACE FUNCTION public.handle_review_like_counter()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE public.reviews SET likes_count = likes_count + 1 WHERE id = NEW.review_id;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE public.reviews SET likes_count = GREATEST(0, likes_count - 1) WHERE id = OLD.review_id;
    END IF;
    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS on_review_like_change ON public.review_likes;
CREATE TRIGGER on_review_like_change
    AFTER INSERT OR DELETE ON public.review_likes
    FOR EACH ROW EXECUTE FUNCTION public.handle_review_like_counter();
