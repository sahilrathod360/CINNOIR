-- 009: Comments, Replies & Reactions
-- CINNOIR Master Database Architecture

CREATE TABLE IF NOT EXISTS public.comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('review', 'list')),
    target_id UUID NOT NULL,
    parent_id UUID REFERENCES public.comments(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    is_deleted BOOLEAN DEFAULT false NOT NULL,
    is_quarantined BOOLEAN DEFAULT false NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    CONSTRAINT min_comment_length CHECK (char_length(content) >= 1)
);

CREATE INDEX IF NOT EXISTS idx_comments_target ON public.comments (target_type, target_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_comments_parent ON public.comments (parent_id);
CREATE INDEX IF NOT EXISTS idx_comments_user ON public.comments (user_id);

CREATE TABLE IF NOT EXISTS public.reactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('review', 'comment', 'list')),
    target_id UUID NOT NULL,
    reaction_type VARCHAR(20) NOT NULL CHECK (reaction_type IN ('like', 'fire', 'heart', 'applause')),
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (user_id, target_type, target_id, reaction_type)
);

CREATE INDEX IF NOT EXISTS idx_reactions_target ON public.reactions (target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_reactions_user ON public.reactions (user_id);

DROP TRIGGER IF EXISTS trigger_comments_updated_at ON public.comments;
CREATE TRIGGER trigger_comments_updated_at
    BEFORE UPDATE ON public.comments
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent users from un-quarantining their own comments
CREATE OR REPLACE FUNCTION public.protect_comment_moderation_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NOT public.is_admin_or_moderator() THEN
        NEW.is_quarantined := OLD.is_quarantined;
        NEW.id := OLD.id;
        NEW.user_id := OLD.user_id;
        NEW.created_at := OLD.created_at;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_protect_comment_fields ON public.comments;
CREATE TRIGGER trigger_protect_comment_fields
    BEFORE UPDATE ON public.comments
    FOR EACH ROW EXECUTE FUNCTION public.protect_comment_moderation_fields();
