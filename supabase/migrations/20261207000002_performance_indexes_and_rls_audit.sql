-- Reviewed, non-destructive performance index migration for CINNOIR.
-- DO NOT run automatically without explicit user approval.

CREATE INDEX IF NOT EXISTS idx_user_library_items_user_watched
  ON public.user_library_items (user_id, is_watched, watched_date DESC)
  WHERE is_watched = true;

CREATE INDEX IF NOT EXISTS idx_user_library_items_user_watchlist
  ON public.user_library_items (user_id, in_watchlist)
  WHERE in_watchlist = true;

CREATE INDEX IF NOT EXISTS idx_this_or_that_choices_user_chosen
  ON public.this_or_that_choices (user_id, chosen_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications (user_id, is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_tracked_shows_user_status
  ON public.tracked_shows (user_id, status);
