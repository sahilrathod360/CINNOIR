-- 20261127000002: Road to Doomsday Temporary Event Progress Tracker
-- Safe, strictly additive migration. Does NOT modify existing user libraries or weaken RLS.

CREATE TABLE IF NOT EXISTS public.road_to_doomsday_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL,
  is_watched BOOLEAN NOT NULL DEFAULT FALSE,
  needs_recap BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  UNIQUE (user_id, item_key)
);

CREATE INDEX IF NOT EXISTS idx_doomsday_progress_user
  ON public.road_to_doomsday_progress (user_id);

ALTER TABLE public.road_to_doomsday_progress ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage their own Road to Doomsday progress" ON public.road_to_doomsday_progress;
CREATE POLICY "Users manage their own Road to Doomsday progress"
  ON public.road_to_doomsday_progress FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.road_to_doomsday_progress TO authenticated;
