-- 010: Notifications, Moderation & Operational Cache
-- CINNOIR Master Database Architecture

CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    type VARCHAR(30) NOT NULL CHECK (type IN ('follow', 'social', 'review_like', 'comment', 'reply', 'release_reminder', 'episode_airing', 'system')),
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    link VARCHAR(255),
    data JSONB DEFAULT '{}'::jsonb,
    is_read BOOLEAN DEFAULT false NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications (user_id, is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS public.content_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('review', 'comment', 'list', 'profile')),
    target_id UUID NOT NULL,
    reason VARCHAR(50) NOT NULL CHECK (reason IN ('spam', 'harassment', 'spoilers_unmarked', 'hate_speech', 'misinformation', 'other')),
    details TEXT DEFAULT '',
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed', 'actioned')) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_content_reports_target ON public.content_reports (target_type, target_id);

CREATE TABLE IF NOT EXISTS public.provider_cache (
    cache_key TEXT PRIMARY KEY,
    provider VARCHAR(30) NOT NULL,
    payload JSONB NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_provider_cache_expiry ON public.provider_cache (expires_at);

CREATE TABLE IF NOT EXISTS public.system_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL,
    ip_address INET,
    user_agent TEXT,
    details JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_date ON public.system_audit_logs (user_id, created_at DESC);

-- Automated quarantine trigger when item accumulates >= 3 reports
CREATE OR REPLACE FUNCTION public.check_report_quarantine()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    report_count integer;
BEGIN
    SELECT COUNT(*) INTO report_count
    FROM public.content_reports
    WHERE target_type = NEW.target_type 
      AND target_id = NEW.target_id 
      AND status = 'pending';

    IF report_count >= 3 THEN
        IF NEW.target_type = 'review' THEN
            UPDATE public.reviews SET is_quarantined = true, is_moderated = true WHERE id = NEW.target_id;
        ELSIF NEW.target_type = 'comment' THEN
            UPDATE public.comments SET is_quarantined = true WHERE id = NEW.target_id;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trigger_report_quarantine ON public.content_reports;
CREATE TRIGGER trigger_report_quarantine
    AFTER INSERT ON public.content_reports
    FOR EACH ROW EXECUTE FUNCTION public.check_report_quarantine();
