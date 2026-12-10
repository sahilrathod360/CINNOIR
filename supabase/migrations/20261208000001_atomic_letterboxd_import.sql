-- 20261208000001: Atomic Letterboxd Import Replacement & Provenance
-- Non-destructive migration adding import_source provenance to watchlist_items,
-- user_ratings, and reviews, plus a single transactional PostgreSQL RPC
-- function for atomic Letterboxd archive replacement with advisory locking.

-- Older importers never recorded provenance in these three tables. Keep their
-- existing rows protected. A matching library ID does not establish ownership.
ALTER TABLE public.watchlist_items
  ADD COLUMN IF NOT EXISTS import_source VARCHAR(50) DEFAULT 'manual' NOT NULL;

ALTER TABLE public.user_ratings
  ADD COLUMN IF NOT EXISTS import_source VARCHAR(50) DEFAULT 'manual' NOT NULL;

ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS import_source VARCHAR(50) DEFAULT 'manual' NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_library_user_import_source
  ON public.user_library_items (user_id, import_source);

CREATE INDEX IF NOT EXISTS idx_watchlist_user_import_source
  ON public.watchlist_items (user_id, import_source);

CREATE INDEX IF NOT EXISTS idx_user_ratings_user_import_source
  ON public.user_ratings (user_id, import_source);

CREATE INDEX IF NOT EXISTS idx_reviews_user_import_source
  ON public.reviews (user_id, import_source);

-- The application and older production clients write to these tables directly.
-- Preserve any imported record that the user subsequently edits or re-saves.
CREATE OR REPLACE FUNCTION public.preserve_edited_letterboxd_record()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF OLD.import_source = 'letterboxd' THEN
    NEW.import_source := 'manual';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.preserve_edited_letterboxd_record() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE TRIGGER preserve_edited_letterboxd_watchlist
  BEFORE UPDATE OF status, priority, note, category, mood ON public.watchlist_items
  FOR EACH ROW EXECUTE FUNCTION public.preserve_edited_letterboxd_record();

CREATE OR REPLACE TRIGGER preserve_edited_letterboxd_library
  BEFORE UPDATE OF is_watched, is_liked, is_favorite, in_watchlist, rating, watched_date, rewatch, review_text
  ON public.user_library_items
  FOR EACH ROW
  WHEN ((OLD.is_watched, OLD.is_liked, OLD.is_favorite, OLD.in_watchlist, OLD.rating,
    OLD.watched_date, OLD.rewatch, OLD.review_text) IS DISTINCT FROM
    (NEW.is_watched, NEW.is_liked, NEW.is_favorite, NEW.in_watchlist, NEW.rating,
    NEW.watched_date, NEW.rewatch, NEW.review_text))
  EXECUTE FUNCTION public.preserve_edited_letterboxd_record();

CREATE OR REPLACE TRIGGER preserve_edited_letterboxd_rating
  BEFORE UPDATE OF rating, rated_at ON public.user_ratings
  FOR EACH ROW EXECUTE FUNCTION public.preserve_edited_letterboxd_record();

CREATE OR REPLACE TRIGGER preserve_edited_letterboxd_review
  BEFORE UPDATE OF rating, review_title, review_text, contains_spoilers, tags ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.preserve_edited_letterboxd_record();

-- 2. Transactional RPC for atomic Letterboxd import & replacement.
--    Runs as SECURITY INVOKER so RLS remains strictly enforced for auth.uid().
--    Acquires a transaction-scoped advisory lock per user to prevent concurrent imports.
--    All deletes and inserts execute inside a single PostgreSQL transaction:
--    any error rolls back every write and delete automatically.
CREATE OR REPLACE FUNCTION public.replace_letterboxd_import(
  p_replace_existing BOOLEAN DEFAULT false,
  p_library_items JSONB DEFAULT '[]'::jsonb,
  p_watchlist_items JSONB DEFAULT '[]'::jsonb,
  p_rating_items JSONB DEFAULT '[]'::jsonb,
  p_review_items JSONB DEFAULT '[]'::jsonb,
  p_favorite_ids TEXT[] DEFAULT '{}',
  p_taste_profile JSONB DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_has_previous BOOLEAN := false;
  v_deleted_library INTEGER := 0;
  v_deleted_watchlist INTEGER := 0;
  v_deleted_ratings INTEGER := 0;
  v_deleted_reviews INTEGER := 0;
  v_library_count INTEGER := 0;
  v_watchlist_count INTEGER := 0;
  v_ratings_count INTEGER := 0;
  v_reviews_count INTEGER := 0;
  v_watched_media_ids TEXT[];
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required for Letterboxd import.'
      USING ERRCODE = '42501';
  END IF;

  IF jsonb_typeof(p_library_items) IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_watchlist_items) IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_rating_items) IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_review_items) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Letterboxd import requires JSON arrays.' USING ERRCODE = '22023';
  END IF;

  IF jsonb_array_length(p_library_items) = 0 THEN
    RAISE EXCEPTION 'Letterboxd import requires at least one library item.' USING ERRCODE = '22023';
  END IF;

  -- Serialize concurrent imports for the same user across all serverless instances
  PERFORM pg_advisory_xact_lock(hashtext('letterboxd_import:' || v_user_id::text));

  SELECT EXISTS (
    SELECT 1
    FROM public.user_library_items
    WHERE user_id = v_user_id
      AND import_source = 'letterboxd'
    UNION ALL
    SELECT 1 FROM public.watchlist_items WHERE user_id = v_user_id AND import_source = 'letterboxd'
    UNION ALL
    SELECT 1 FROM public.user_ratings WHERE user_id = v_user_id AND import_source = 'letterboxd'
    UNION ALL
    SELECT 1 FROM public.reviews WHERE user_id = v_user_id AND import_source = 'letterboxd'
  ) INTO v_has_previous;

  IF v_has_previous AND NOT COALESCE(p_replace_existing, false) THEN
    RAISE EXCEPTION 'REPLACEMENT_REQUIRED'
      USING ERRCODE = 'P0001';
  END IF;

  -- Remove ONLY prior Letterboxd-imported rows when replacing.
  -- Manually added records (import_source <> 'letterboxd') are untouched.
  IF COALESCE(p_replace_existing, false) AND v_has_previous THEN
    DELETE FROM public.reviews
    WHERE user_id = v_user_id
      AND import_source = 'letterboxd';
    GET DIAGNOSTICS v_deleted_reviews = ROW_COUNT;

    DELETE FROM public.user_ratings
    WHERE user_id = v_user_id
      AND import_source = 'letterboxd';
    GET DIAGNOSTICS v_deleted_ratings = ROW_COUNT;

    DELETE FROM public.watchlist_items
    WHERE user_id = v_user_id
      AND import_source = 'letterboxd';
    GET DIAGNOSTICS v_deleted_watchlist = ROW_COUNT;

    DELETE FROM public.user_library_items
    WHERE user_id = v_user_id
      AND import_source = 'letterboxd';
    GET DIAGNOSTICS v_deleted_library = ROW_COUNT;
  END IF;

  -- Imported library rows were removed above. Preserve existing manual/tmdb rows.
  IF jsonb_typeof(p_library_items) = 'array' AND jsonb_array_length(p_library_items) > 0 THEN
    INSERT INTO public.user_library_items (
      user_id,
      media_id,
      tmdb_id,
      media_type,
      title,
      release_year,
      poster_path,
      backdrop_path,
      overview,
      genres,
      is_watched,
      is_liked,
      is_favorite,
      in_watchlist,
      rating,
      watched_date,
      rewatch,
      review_text,
      letterboxd_uri,
      import_source,
      updated_at
    )
    SELECT
      v_user_id,
      item->>'media_id',
      NULLIF(item->>'tmdb_id', '')::INTEGER,
      COALESCE(NULLIF(item->>'media_type', ''), 'movie'),
      LEFT(COALESCE(NULLIF(item->>'title', ''), 'Untitled Film'), 255),
      NULLIF(item->>'release_year', '')::INTEGER,
      NULLIF(item->>'poster_path', ''),
      NULLIF(item->>'backdrop_path', ''),
      NULLIF(item->>'overview', ''),
      COALESCE(
        ARRAY(SELECT jsonb_array_elements_text(COALESCE(item->'genres', '[]'::jsonb))),
        '{}'::TEXT[]
      ),
      COALESCE((item->>'is_watched')::BOOLEAN, false),
      COALESCE((item->>'is_liked')::BOOLEAN, false),
      COALESCE((item->>'is_favorite')::BOOLEAN, false),
      COALESCE((item->>'in_watchlist')::BOOLEAN, false),
      CASE
        WHEN NULLIF(item->>'rating', '') IS NOT NULL
          THEN LEAST(5.0, GREATEST(0.5, (item->>'rating')::NUMERIC(2,1)))
        ELSE NULL
      END,
      NULLIF(item->>'watched_date', '')::DATE,
      COALESCE((item->>'rewatch')::BOOLEAN, false),
      NULLIF(item->>'review_text', ''),
      NULLIF(item->>'letterboxd_uri', ''),
      'letterboxd',
      NOW()
    FROM jsonb_array_elements(p_library_items) AS item
    ON CONFLICT (user_id, media_id) DO NOTHING;

    GET DIAGNOSTICS v_library_count = ROW_COUNT;

    -- Remove Letterboxd-owned watchlist entries if the same item is now watched
    SELECT ARRAY(
      SELECT item->>'media_id'
      FROM jsonb_array_elements(p_library_items) AS item
      WHERE COALESCE((item->>'is_watched')::BOOLEAN, false) = true
    ) INTO v_watched_media_ids;

    IF cardinality(v_watched_media_ids) > 0 THEN
      DELETE FROM public.watchlist_items
      WHERE user_id = v_user_id
        AND import_source = 'letterboxd'
        AND media_id = ANY(v_watched_media_ids);
    END IF;
  END IF;

  -- Imported watchlist rows were removed above. Any conflict belongs to a protected record.
  IF jsonb_typeof(p_watchlist_items) = 'array' AND jsonb_array_length(p_watchlist_items) > 0 THEN
    INSERT INTO public.watchlist_items (
      user_id,
      media_id,
      status,
      priority,
      import_source,
      added_at,
      updated_at
    )
    SELECT
      v_user_id,
      w->>'media_id',
      'want_to_watch',
      2,
      'letterboxd',
      NOW(),
      NOW()
    FROM jsonb_array_elements(p_watchlist_items) AS w
    ON CONFLICT (user_id, media_id) DO NOTHING;

    GET DIAGNOSTICS v_watchlist_count = ROW_COUNT;
  END IF;

  -- Upsert user_ratings (strictly preserving manual user_ratings on conflict)
  IF jsonb_typeof(p_rating_items) = 'array' AND jsonb_array_length(p_rating_items) > 0 THEN
    INSERT INTO public.user_ratings (
      user_id,
      media_id,
      rating,
      rated_at,
      import_source,
      updated_at
    )
    SELECT
      v_user_id,
      r->>'media_id',
      (r->>'rating')::NUMERIC(3,1),
      COALESCE(NULLIF(r->>'rated_at', '')::TIMESTAMPTZ, NOW()),
      'letterboxd',
      NOW()
    FROM jsonb_array_elements(p_rating_items) AS r
    ON CONFLICT (user_id, media_id) DO NOTHING;

    GET DIAGNOSTICS v_ratings_count = ROW_COUNT;
  END IF;

  -- Insert reviews (skipping any media_id that already has a review from this user)
  IF jsonb_typeof(p_review_items) = 'array' AND jsonb_array_length(p_review_items) > 0 THEN
    INSERT INTO public.reviews (
      user_id,
      media_id,
      rating,
      review_text,
      contains_spoilers,
      import_source,
      created_at,
      updated_at
    )
    SELECT
      v_user_id,
      rv->>'media_id',
      COALESCE(NULLIF(rv->>'rating', '')::NUMERIC(3,1), 5),
      TRIM(rv->>'review_text'),
      false,
      'letterboxd',
      COALESCE(NULLIF(rv->>'created_at', '')::TIMESTAMPTZ, NOW()),
      NOW()
    FROM jsonb_array_elements(p_review_items) AS rv
    WHERE char_length(TRIM(COALESCE(rv->>'review_text', ''))) >= 3
      AND NOT EXISTS (
        SELECT 1
        FROM public.reviews existing_rev
        WHERE existing_rev.user_id = v_user_id
          AND existing_rev.media_id = (rv->>'media_id')
      );

    GET DIAGNOSTICS v_reviews_count = ROW_COUNT;
  END IF;

  -- Populate favorite_movie_ids ONLY if the user has not already set manual favorites
  IF p_favorite_ids IS NOT NULL AND cardinality(p_favorite_ids) > 0 THEN
    UPDATE public.profiles
    SET favorite_movie_ids = p_favorite_ids[1:5],
        updated_at = NOW()
    WHERE id = v_user_id
      AND cardinality(COALESCE(favorite_movie_ids, '{}')) = 0;
  END IF;

  -- Upsert computed taste profile
  IF p_taste_profile IS NOT NULL THEN
    INSERT INTO public.user_taste_profiles (
      user_id,
      archetype,
      archetype_description,
      traits,
      top_genres,
      favorite_themes,
      disliked_themes,
      pacing_preference,
      confidence_score,
      evidence_count,
      last_calculated_at,
      updated_at
    )
    VALUES (
      v_user_id,
      COALESCE(NULLIF(p_taste_profile->>'archetype', ''), 'The Eclectic Observer'),
      NULLIF(p_taste_profile->>'archetype_description', ''),
      COALESCE(p_taste_profile->'traits', '[]'::jsonb),
      COALESCE(p_taste_profile->'top_genres', '[]'::jsonb),
      COALESCE(ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_taste_profile->'favorite_themes', '[]'::jsonb))), '{}'::TEXT[]),
      COALESCE(ARRAY(SELECT jsonb_array_elements_text(COALESCE(p_taste_profile->'disliked_themes', '[]'::jsonb))), '{}'::TEXT[]),
      COALESCE(NULLIF(p_taste_profile->>'pacing_preference', ''), 'balanced'),
      COALESCE((p_taste_profile->>'confidence_score')::NUMERIC(3,2), 0.50),
      COALESCE((p_taste_profile->>'evidence_count')::INTEGER, 0),
      NOW(),
      NOW()
    )
    ON CONFLICT (user_id) DO UPDATE SET
      archetype = EXCLUDED.archetype,
      archetype_description = EXCLUDED.archetype_description,
      traits = EXCLUDED.traits,
      top_genres = EXCLUDED.top_genres,
      favorite_themes = EXCLUDED.favorite_themes,
      disliked_themes = EXCLUDED.disliked_themes,
      pacing_preference = EXCLUDED.pacing_preference,
      confidence_score = EXCLUDED.confidence_score,
      evidence_count = EXCLUDED.evidence_count,
      last_calculated_at = NOW(),
      updated_at = NOW();
  END IF;

  RETURN jsonb_build_object(
    'replaced_existing', (COALESCE(p_replace_existing, false) AND v_has_previous),
    'deleted_library', v_deleted_library,
    'deleted_watchlist', v_deleted_watchlist,
    'deleted_ratings', v_deleted_ratings,
    'deleted_reviews', v_deleted_reviews,
    'library_stored', v_library_count,
    'watchlist_stored', v_watchlist_count,
    'ratings_stored', v_ratings_count,
    'reviews_stored', v_reviews_count
  );
END;
$$;

REVOKE ALL ON FUNCTION public.replace_letterboxd_import(BOOLEAN, JSONB, JSONB, JSONB, JSONB, TEXT[], JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.replace_letterboxd_import(BOOLEAN, JSONB, JSONB, JSONB, JSONB, TEXT[], JSONB) FROM anon;
GRANT EXECUTE ON FUNCTION public.replace_letterboxd_import(BOOLEAN, JSONB, JSONB, JSONB, JSONB, TEXT[], JSONB) TO authenticated;
