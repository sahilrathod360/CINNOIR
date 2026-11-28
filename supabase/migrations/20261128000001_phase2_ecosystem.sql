-- Phase 2: Intelligent Cinema Ecosystem (Additive Only — Do Not Auto-Apply)
-- Adds private After Credits reflections and CINNOIR Missions state tables with strict owner-only RLS.

CREATE TABLE IF NOT EXISTS public.after_credits_reflections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    media_id TEXT NOT NULL,
    media_type VARCHAR(10) NOT NULL CHECK (media_type IN ('movie', 'tv')),
    title TEXT DEFAULT '',
    favourite_character TEXT DEFAULT '',
    favourite_performance TEXT DEFAULT '',
    favourite_scene TEXT DEFAULT '',
    emotional_impact TEXT DEFAULT '',
    personal_thoughts TEXT DEFAULT '',
    rewatch_intention VARCHAR(30) DEFAULT '',
    is_private BOOLEAN DEFAULT true NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, media_id)
);

CREATE INDEX IF NOT EXISTS idx_after_credits_user ON public.after_credits_reflections (user_id, updated_at DESC);

ALTER TABLE public.after_credits_reflections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own after credits reflections" ON public.after_credits_reflections;
CREATE POLICY "Users manage own after credits reflections"
    ON public.after_credits_reflections FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE TABLE IF NOT EXISTS public.user_mission_states (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    mission_id TEXT NOT NULL,
    is_dismissed BOOLEAN DEFAULT false NOT NULL,
    completed_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, mission_id)
);

CREATE INDEX IF NOT EXISTS idx_user_mission_states_user ON public.user_mission_states (user_id);

ALTER TABLE public.user_mission_states ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own mission states" ON public.user_mission_states;
CREATE POLICY "Users manage own mission states"
    ON public.user_mission_states FOR ALL
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);
