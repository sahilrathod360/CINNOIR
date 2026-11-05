-- 013: Covering indexes for foreign keys flagged by performance advisor
CREATE INDEX IF NOT EXISTS idx_content_reports_reporter ON public.content_reports (reporter_id);
CREATE INDEX IF NOT EXISTS idx_notifications_actor ON public.notifications (actor_id);
CREATE INDEX IF NOT EXISTS idx_review_likes_review ON public.review_likes (review_id);
