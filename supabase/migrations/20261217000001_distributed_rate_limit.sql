-- 20261217000001: Durable Distributed Rate Limiting (Zero-Cost PostgreSQL)
-- Non-destructive migration for atomic cross-instance serverless rate limiting.

CREATE TABLE IF NOT EXISTS public.rate_limit_buckets (
  bucket_key TEXT PRIMARY KEY,
  request_count INTEGER NOT NULL DEFAULT 1,
  reset_at TIMESTAMPTZ NOT NULL
);

ALTER TABLE public.rate_limit_buckets ENABLE ROW LEVEL SECURITY;

-- Deny direct table reads/writes from anon/authenticated; access only via consume_rate_limit RPC.
REVOKE ALL ON TABLE public.rate_limit_buckets FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.consume_rate_limit(
  p_key TEXT,
  p_max INTEGER,
  p_window_ms INTEGER
)
RETURNS TABLE(allowed BOOLEAN, retry_after_sec INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_now TIMESTAMPTZ := clock_timestamp();
  v_window INTERVAL := make_interval(secs => GREATEST(1, p_window_ms / 1000.0));
  v_count INTEGER;
  v_reset TIMESTAMPTZ;
BEGIN
  IF p_key IS NULL OR length(trim(p_key)) = 0 OR p_max <= 0 THEN
    RETURN QUERY SELECT false, 60;
    RETURN;
  END IF;

  -- Opportunistic bounded cleanup (~1% of calls)
  IF random() < 0.01 THEN
    DELETE FROM public.rate_limit_buckets WHERE reset_at < v_now;
  END IF;

  INSERT INTO public.rate_limit_buckets (bucket_key, request_count, reset_at)
  VALUES (p_key, 1, v_now + v_window)
  ON CONFLICT (bucket_key) DO UPDATE SET
    request_count = CASE
      WHEN public.rate_limit_buckets.reset_at <= v_now THEN 1
      ELSE public.rate_limit_buckets.request_count + 1
    END,
    reset_at = CASE
      WHEN public.rate_limit_buckets.reset_at <= v_now THEN v_now + v_window
      ELSE public.rate_limit_buckets.reset_at
    END
  RETURNING public.rate_limit_buckets.request_count, public.rate_limit_buckets.reset_at
  INTO v_count, v_reset;

  IF v_count > p_max THEN
    RETURN QUERY SELECT false, GREATEST(1, CEIL(EXTRACT(EPOCH FROM (v_reset - v_now)))::INTEGER);
  ELSE
    RETURN QUERY SELECT true, 0;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) TO anon, authenticated, service_role;
