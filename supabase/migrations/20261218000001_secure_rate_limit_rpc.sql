-- 20261218000001: account-bound durable rate limiting
-- Replaces the caller-controlled RPC surface with fixed server policies.
-- Anonymous requests keep the application-level burst shield and cannot call
-- either privileged function directly.

CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY,
  request_count INTEGER NOT NULL DEFAULT 1,
  reset_at TIMESTAMPTZ NOT NULL
);

ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.rate_limit_buckets FROM PUBLIC, anon, authenticated;

CREATE INDEX IF NOT EXISTS rate_limit_buckets_reset_at_idx
  ON public.rate_limit_buckets (reset_at);

DO $$
BEGIN
  IF to_regprocedure('public.consume_rate_limit(text,integer,integer)') IS NOT NULL THEN
    EXECUTE 'REVOKE ALL ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) TO service_role';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.consume_user_rate_limit(p_scope TEXT)
RETURNS TABLE(allowed BOOLEAN, retry_after_sec INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_now TIMESTAMPTZ := clock_timestamp();
  v_max INTEGER;
  v_window_ms INTEGER;
  v_window INTERVAL;
  v_key TEXT;
  v_count INTEGER;
  v_reset TIMESTAMPTZ;
BEGIN
  IF v_user_id IS NULL THEN
    RETURN QUERY SELECT false, 60;
    RETURN;
  END IF;

  CASE p_scope
    WHEN 'ai-chat' THEN
      v_max := 20;
      v_window_ms := 60000;
    WHEN 'find-my-type' THEN
      v_max := 30;
      v_window_ms := 60000;
    ELSE
      RETURN QUERY SELECT false, 60;
      RETURN;
  END CASE;

  v_key := p_scope || ':u:' || v_user_id::TEXT;
  v_window := make_interval(secs => GREATEST(1, v_window_ms / 1000.0));

  IF random() < 0.01 THEN
    DELETE FROM public.rate_limit_buckets WHERE reset_at < v_now;
  END IF;

  INSERT INTO public.rate_limit_buckets (bucket_key, request_count, reset_at)
  VALUES (v_key, 1, v_now + v_window)
  ON CONFLICT (bucket_key) DO UPDATE SET
    request_count = CASE
      WHEN public.rate_limit_buckets.reset_at <= v_now THEN 1
      ELSE public.rate_limit_buckets.request_count + 1
    END,
    reset_at = CASE
      WHEN public.rate_limit_buckets.reset_at <= v_now THEN v_now + v_window
      ELSE public.rate_limit_buckets.reset_at
    END
  RETURNING public.rate_limit_buckets.request_count,
            public.rate_limit_buckets.reset_at
  INTO v_count, v_reset;

  IF v_count > v_max THEN
    RETURN QUERY
      SELECT false,
             GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_reset - v_now)))::INTEGER);
  ELSE
    RETURN QUERY SELECT true, 0;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_user_rate_limit(TEXT)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_user_rate_limit(TEXT)
  TO authenticated, service_role;
