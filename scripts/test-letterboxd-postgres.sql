-- Run only in the disposable CINNOIR QA database. Fixture writes are rolled back.
BEGIN;
INSERT INTO auth.users (id,email,raw_user_meta_data) VALUES
 ('c1000000-0000-4000-8000-000000000001','cinnoir_sql_a@example.invalid','{"username":"cinnoir_sql_a"}'),
 ('c1000000-0000-4000-8000-000000000002','cinnoir_sql_b@example.invalid','{"username":"cinnoir_sql_b"}');

INSERT INTO public.user_library_items (user_id,media_id,title,media_type,import_source) VALUES
 ('c1000000-0000-4000-8000-000000000001','tmdb-movie-11','QA legacy item','movie','letterboxd'),
 ('c1000000-0000-4000-8000-000000000001','tmdb-movie-12','QA manual item','movie','manual'),
 ('c1000000-0000-4000-8000-000000000002','tmdb-movie-11','QA second account','movie','letterboxd');
INSERT INTO public.user_ratings (user_id,media_id,rating) VALUES
 ('c1000000-0000-4000-8000-000000000001','tmdb-movie-11',2.5);

SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'c1000000-0000-4000-8000-000000000001';
DO $check$
DECLARE
  a uuid := 'c1000000-0000-4000-8000-000000000001';
  b uuid := 'c1000000-0000-4000-8000-000000000002';
  summary jsonb;
  old_snapshot jsonb;
  new_snapshot jsonb;
  first_library jsonb := '[{"media_id":"tmdb-movie-21","media_type":"movie","title":"QA movie","rating":4.5},{"media_id":"tmdb-tv-21","media_type":"tv","title":"QA TV","in_watchlist":true}]';
  next_library jsonb := '[{"media_id":"tmdb-movie-31","media_type":"movie","title":"QA second movie"}]';
BEGIN
  IF auth.uid() IS DISTINCT FROM a THEN RAISE EXCEPTION 'Wrong QA role context'; END IF;
  IF EXISTS (SELECT FROM public.user_library_items WHERE user_id=b) THEN
    RAISE EXCEPTION 'Second account library visible';
  END IF;

  BEGIN
    PERFORM public.replace_letterboxd_import(false, first_library);
    RAISE EXCEPTION 'Expected replacement confirmation';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'REPLACEMENT_REQUIRED' THEN RAISE; END IF;
  END;

  summary := public.replace_letterboxd_import(true, first_library,
    '[{"media_id":"tmdb-tv-21"}]',
    '[{"media_id":"tmdb-movie-21","rating":4.5}]',
    '[{"media_id":"tmdb-movie-21","rating":4.5,"review_text":"Disposable review."}]',
    ARRAY['tmdb-movie-21'], '{"archetype":"QA fixture"}');
  IF summary->>'library_stored' <> '2' OR summary->>'deleted_library' <> '1'
      OR (SELECT rating FROM public.user_ratings WHERE user_id=a AND media_id='tmdb-movie-21') IS DISTINCT FROM 4.5
      OR (SELECT rating FROM public.reviews WHERE user_id=a AND media_id='tmdb-movie-21') IS DISTINCT FROM 4.5
      OR (SELECT rating FROM public.user_ratings WHERE user_id=a AND media_id='tmdb-movie-11') IS DISTINCT FROM 2.5 THEN
    RAISE EXCEPTION 'Initial replacement, legacy protection or half-stars failed';
  END IF;

  SELECT jsonb_build_array(
    (SELECT jsonb_agg(to_jsonb(t) ORDER BY media_id) FROM public.user_library_items t WHERE user_id=a),
    (SELECT jsonb_agg(to_jsonb(t) ORDER BY media_id) FROM public.user_ratings t WHERE user_id=a),
    (SELECT jsonb_agg(to_jsonb(t) ORDER BY media_id) FROM public.watchlist_items t WHERE user_id=a),
    (SELECT jsonb_agg(to_jsonb(t) ORDER BY media_id) FROM public.reviews t WHERE user_id=a),
    (SELECT to_jsonb(t) FROM public.user_taste_profiles t WHERE user_id=a),
    (SELECT to_jsonb(t) FROM public.profiles t WHERE id=a))
  INTO old_snapshot;

  BEGIN
    PERFORM public.replace_letterboxd_import(true, next_library, '[]',
      '[{"media_id":"tmdb-movie-31","rating":9}]');
    RAISE EXCEPTION 'Expected PostgreSQL rating constraint to fail';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    PERFORM public.replace_letterboxd_import(true);
    RAISE EXCEPTION 'Expected empty dataset rejection';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;

  SELECT jsonb_build_array(
    (SELECT jsonb_agg(to_jsonb(t) ORDER BY media_id) FROM public.user_library_items t WHERE user_id=a),
    (SELECT jsonb_agg(to_jsonb(t) ORDER BY media_id) FROM public.user_ratings t WHERE user_id=a),
    (SELECT jsonb_agg(to_jsonb(t) ORDER BY media_id) FROM public.watchlist_items t WHERE user_id=a),
    (SELECT jsonb_agg(to_jsonb(t) ORDER BY media_id) FROM public.reviews t WHERE user_id=a),
    (SELECT to_jsonb(t) FROM public.user_taste_profiles t WHERE user_id=a),
    (SELECT to_jsonb(t) FROM public.profiles t WHERE id=a))
  INTO new_snapshot;
  IF new_snapshot IS DISTINCT FROM old_snapshot THEN RAISE EXCEPTION 'Library or projection changed after failed replacement'; END IF;

  UPDATE public.user_ratings SET rating=3.5 WHERE user_id=a AND media_id='tmdb-movie-21';
  UPDATE public.watchlist_items SET note='QA manual edit' WHERE user_id=a AND media_id='tmdb-tv-21';
  UPDATE public.reviews SET review_text='QA manual review edit' WHERE user_id=a AND media_id='tmdb-movie-21';
  UPDATE public.user_library_items SET is_favorite=true WHERE user_id=a AND media_id='tmdb-movie-21';
  PERFORM public.replace_letterboxd_import(true, next_library);
  IF NOT EXISTS (SELECT FROM public.user_library_items WHERE user_id=a AND media_id='tmdb-movie-21' AND is_favorite AND import_source='manual')
      OR NOT EXISTS (SELECT FROM public.user_ratings WHERE user_id=a AND media_id='tmdb-movie-21' AND rating=3.5 AND import_source='manual')
      OR NOT EXISTS (SELECT FROM public.watchlist_items WHERE user_id=a AND media_id='tmdb-tv-21' AND note='QA manual edit' AND import_source='manual')
      OR NOT EXISTS (SELECT FROM public.reviews WHERE user_id=a AND media_id='tmdb-movie-21' AND review_text='QA manual review edit' AND import_source='manual')
      OR EXISTS (SELECT FROM public.user_library_items WHERE user_id=a AND media_id='tmdb-tv-21') THEN
    RAISE EXCEPTION 'Manual edit preservation or prior import cleanup failed';
  END IF;
END $check$;

SET LOCAL request.jwt.claim.sub = 'c1000000-0000-4000-8000-000000000002';
DO $check$
BEGIN
  IF NOT EXISTS (SELECT FROM public.user_library_items WHERE media_id='tmdb-movie-11' AND title='QA second account') THEN
    RAISE EXCEPTION 'Second account record changed';
  END IF;
  IF EXISTS (SELECT FROM public.user_library_items WHERE media_id='tmdb-movie-31') THEN
    RAISE EXCEPTION 'First account record visible';
  END IF;
END $check$;

RESET ROLE;
DO $check$
BEGIN
  IF has_function_privilege('anon','public.replace_letterboxd_import(boolean,jsonb,jsonb,jsonb,jsonb,text[],jsonb)','EXECUTE') THEN
    RAISE EXCEPTION 'Anonymous role can execute import RPC';
  END IF;
END $check$;
ROLLBACK;
SELECT 'PASS' AS result,
  'atomic constraint failure rollback, empty import rejection, legacy and edited rows preserved, half-stars, movie/TV identity, cross-account RLS, anon RPC denied' AS checks,
  (SELECT count(*) FROM auth.users WHERE id IN ('c1000000-0000-4000-8000-000000000001','c1000000-0000-4000-8000-000000000002')) AS fixture_users_remaining;
