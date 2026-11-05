-- 008: Custom Lists & Items
-- CINNOIR Master Database Architecture

CREATE TABLE IF NOT EXISTS public.custom_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    title VARCHAR(100) NOT NULL,
    description TEXT DEFAULT '',
    is_private BOOLEAN DEFAULT false NOT NULL,
    likes_count INTEGER DEFAULT 0 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_custom_lists_user ON public.custom_lists (user_id);

CREATE TABLE IF NOT EXISTS public.custom_list_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    list_id UUID NOT NULL REFERENCES public.custom_lists(id) ON DELETE CASCADE,
    media_id TEXT NOT NULL,
    display_order INTEGER DEFAULT 0 NOT NULL,
    notes TEXT DEFAULT '',
    added_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
    UNIQUE (list_id, media_id)
);

CREATE INDEX IF NOT EXISTS idx_custom_list_items_list ON public.custom_list_items (list_id, display_order ASC);
CREATE INDEX IF NOT EXISTS idx_custom_list_items_media ON public.custom_list_items (media_id);

DROP TRIGGER IF EXISTS trigger_custom_lists_updated_at ON public.custom_lists;
CREATE TRIGGER trigger_custom_lists_updated_at
    BEFORE UPDATE ON public.custom_lists
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
