-- 20261125000001: Social Friendships, Half-Star Ratings, Review Titles & AI Chat Persistence
-- Safe, strictly additive migration for CINNOIR Master Product Rebuild.
-- Does NOT delete any existing user data or weaken existing RLS policies.

-- ============================================================================
-- 1. PROFILE VISIBILITY (Public / Friends-Only / Private)
-- ============================================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS profile_visibility VARCHAR(20) DEFAULT 'public'
  CHECK (profile_visibility IN ('public', 'friends', 'private'));

-- Backfill profile_visibility from existing is_private flag if not yet customized
UPDATE public.profiles
SET profile_visibility = CASE WHEN is_private = true THEN 'private' ELSE 'public' END
WHERE profile_visibility IS NULL;

-- ============================================================================
-- 2. FRIEND REQUESTS & MUTUAL FRIENDSHIPS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.friend_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  receiver_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'cancelled')),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  CONSTRAINT cannot_friend_self CHECK (sender_id <> receiver_id)
);

-- Prevent duplicate active pending requests between the same pair
CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pending_friend_request
  ON public.friend_requests (LEAST(sender_id, receiver_id), GREATEST(sender_id, receiver_id))
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_friend_requests_sender ON public.friend_requests (sender_id, status);
CREATE INDEX IF NOT EXISTS idx_friend_requests_receiver ON public.friend_requests (receiver_id, status);

CREATE TABLE IF NOT EXISTS public.friendships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id_1 UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  user_id_2 UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  CONSTRAINT ordered_friendship_users CHECK (user_id_1 < user_id_2),
  UNIQUE (user_id_1, user_id_2)
);

CREATE INDEX IF NOT EXISTS idx_friendships_u1 ON public.friendships (user_id_1);
CREATE INDEX IF NOT EXISTS idx_friendships_u2 ON public.friendships (user_id_2);

-- Trigger for updated_at on friend_requests
CREATE OR REPLACE TRIGGER trigger_friend_requests_updated_at
  BEFORE UPDATE ON public.friend_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Helper function to check mutual friendship safely
CREATE OR REPLACE FUNCTION public.are_friends(u1 UUID, u2 UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.friendships
    WHERE user_id_1 = LEAST(u1, u2)
      AND user_id_2 = GREATEST(u1, u2)
  );
$$;

-- RLS Policies for friend_requests
ALTER TABLE public.friend_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own friend requests" ON public.friend_requests;
CREATE POLICY "Users can view their own friend requests"
  ON public.friend_requests FOR SELECT
  TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

DROP POLICY IF EXISTS "Users can send friend requests" ON public.friend_requests;
CREATE POLICY "Users can send friend requests"
  ON public.friend_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND sender_id <> receiver_id
    AND NOT EXISTS (
      SELECT 1 FROM public.user_blocks
      WHERE (blocker_id = receiver_id AND blocked_id = sender_id)
         OR (blocker_id = sender_id AND blocked_id = receiver_id)
    )
  );

DROP POLICY IF EXISTS "Users can update their own friend requests" ON public.friend_requests;
CREATE POLICY "Users can update their own friend requests"
  ON public.friend_requests FOR UPDATE
  TO authenticated
  USING (auth.uid() = receiver_id OR auth.uid() = sender_id)
  WITH CHECK (
    (auth.uid() = receiver_id AND status IN ('accepted', 'rejected'))
    OR (auth.uid() = sender_id AND status = 'cancelled')
  );

DROP POLICY IF EXISTS "Users can delete their own outgoing requests" ON public.friend_requests;
CREATE POLICY "Users can delete their own outgoing requests"
  ON public.friend_requests FOR DELETE
  TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

-- RLS Policies for friendships
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view friendships" ON public.friendships;
CREATE POLICY "Users can view friendships"
  ON public.friendships FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id_1 OR auth.uid() = user_id_2);

DROP POLICY IF EXISTS "Users can create accepted friendships" ON public.friendships;
CREATE POLICY "Users can create accepted friendships"
  ON public.friendships FOR INSERT
  TO authenticated
  WITH CHECK (
    (auth.uid() = user_id_1 OR auth.uid() = user_id_2)
    AND EXISTS (
      SELECT 1 FROM public.friend_requests
      WHERE LEAST(sender_id, receiver_id) = user_id_1
        AND GREATEST(sender_id, receiver_id) = user_id_2
        AND receiver_id = auth.uid()
        AND status = 'accepted'
    )
  );

DROP POLICY IF EXISTS "Users can remove their own friendships" ON public.friendships;
CREATE POLICY "Users can remove their own friendships"
  ON public.friendships FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id_1 OR auth.uid() = user_id_2);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.friend_requests TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.friendships TO authenticated;

-- ============================================================================
-- 3. HALF-STAR RATINGS & RICH-TEXT REVIEW TITLES
-- ============================================================================
-- Safely widen SMALLINT (1..5) to NUMERIC(3,1) (0.5..5.0) preserving all existing rows
ALTER TABLE public.user_ratings DROP CONSTRAINT IF EXISTS user_ratings_rating_check;
ALTER TABLE public.user_ratings
  ALTER COLUMN rating TYPE NUMERIC(3,1) USING rating::NUMERIC(3,1),
  ADD CONSTRAINT user_ratings_rating_check CHECK (rating >= 0.5 AND rating <= 5.0);

ALTER TABLE public.reviews DROP CONSTRAINT IF EXISTS reviews_rating_check;
ALTER TABLE public.reviews
  ALTER COLUMN rating TYPE NUMERIC(3,1) USING rating::NUMERIC(3,1),
  ADD CONSTRAINT reviews_rating_check CHECK (rating >= 0.5 AND rating <= 5.0);

ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS review_title TEXT DEFAULT '' NOT NULL;

-- ============================================================================
-- 4. AI CONVERSATIONAL ASSISTANT PERSISTENCE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Cinema Consultation',
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ai_conversations_user ON public.ai_conversations (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  recommendations JSONB DEFAULT '[]'::jsonb NOT NULL,
  provider VARCHAR(30),
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ai_messages_conv ON public.ai_messages (conversation_id, created_at ASC);

ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users own their AI conversations" ON public.ai_conversations;
CREATE POLICY "Users own their AI conversations"
  ON public.ai_conversations FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users own their AI messages" ON public.ai_messages;
CREATE POLICY "Users own their AI messages"
  ON public.ai_messages FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_conversations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_messages TO authenticated;
