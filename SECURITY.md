# CINNOIR Security & Privacy Policy Documentation

## 1. Supported Release Status

- **Production (`main`, `bd27405`):** Hosted at `https://cinnoir.vercel.app`.
- **Release Candidate (`intel/cinnoir-quality`):** Preview-verified; pending explicit approval for database migrations (`20261208000001_atomic_letterboxd_import.sql`, `20261210000001_restrict_social_lookup_permissions.sql`) and live two-account QA sign-off before production promotion.

---

## 2. Security Architecture

### Authentication & Session Validation
- Managed via **Supabase Auth** (`@supabase/ssr`) with HTTP-only session cookies.
- Every protected API route (`/api/user/*`, `/api/account/*`, `/api/collections/*`, `/api/social/*`, `/api/notifications/*`, `/api/profiles/me`) independently calls `supabase.auth.getUser()` server-side and returns `401` when unauthenticated.
- Client-side Zustand/SWR state is never trusted for authorisation.
- Logout (`POST /api/auth/logout` + store `logout()`) clears Zustand state, SWR private cache (`clearPrivateSwrCache()`), and account-scoped storage.

### Database Security (Supabase PostgreSQL & RLS)
- Row-Level Security (RLS) is enabled across user tables (`profiles`, `user_library_items`, `watchlist_items`, `user_ratings`, `reviews`, `user_season_ratings`, `user_season_reviews`, `tracked_shows`, `tracked_episodes`, `tracked_movies`, `collections`, `notifications`, `user_settings`, `user_taste_profiles`, `this_or_that_choices`).
- Ownership checks enforce `auth.uid() = user_id` (or `id`) for mutations; private profiles and blocked-user boundaries restrict cross-account reads.
- Transactional Letterboxd import replacement (`replace_letterboxd_import`) uses `SECURITY INVOKER`, `SET search_path = ''`, `auth.uid()` enforcement, and `pg_advisory_xact_lock`.

### Browser & HTTP Security Headers (`next.config.ts`)
- **Content-Security-Policy:** Restricts `default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, and allows only verified TMDB/Supabase/OMDb/Watchmode/TVmaze/YouTube origins.
- **Strict-Transport-Security:** `max-age=31536000; includeSubDomains`.
- **X-Content-Type-Options:** `nosniff`.
- **Referrer-Policy:** `strict-origin-when-cross-origin`.
- **Permissions-Policy:** Disables camera, microphone, geolocation, and browsing-topics.
- **Cache-Control:** All `/api/user/*`, `/api/auth/*`, `/api/account/*`, `/api/profiles/*`, `/api/social/*`, `/api/notifications/*`, `/api/ai/*`, and `/api/media/find-my-type` responses enforce `Cache-Control: no-store, no-cache, must-revalidate, private`.

### Letterboxd Import Security (`src/services/letterboxdImport.ts`, `src/services/letterboxdReplacement.ts`)
- Enforces `25MB` upload limit, `100` ZIP entry cap, `10MB` per-CSV uncompressed cap, `25MB` total uncompressed cap (ZIP-bomb protection), and rejects path traversal (`..`, leading `/`, NUL bytes).
- Resolves TMDB identities and validates the complete dataset before any database replacement begins; replacement runs inside a single PostgreSQL transaction.

---

## 3. Privacy & AI Data Sharing

### Data Collected
- **Account & Profile:** Email (Supabase Auth), username, display name, optional avatar/bio/location, privacy settings.
- **Cinema Activity:** Watched titles, ratings, season ratings/reviews, watchlist, collections, NOIRTRACKER progress, This or That choices, and recommendation feedback.
- **Browser Storage:** Theme preference and account-scoped Zustand state (`localStorage`); public TMDB catalogue metadata (`IndexedDB`); static shell assets (`cinnoir-static-v4` CacheStorage, strictly bypassing private routes).

### AI Provider Data Sharing (Gemini & Groq)
- When AI Chat or natural-language discovery parsing is invoked, CINNOIR sends only the user's query, high-level taste summary (archetype, top genres, sample liked/disliked titles), and verified candidate summaries.
- **Never transmitted to AI providers:** Email addresses, passwords, session tokens, internal user UUIDs, or complete database dumps.
- User prompts and retrieved external metadata are treated as untrusted text and cannot trigger privileged backend actions.

### Account Deletion & Retention Limitations
- Account deletion (`POST /api/account/delete`) requires an authenticated session and explicit confirmation.
- Primary user rows cascade-delete via foreign keys; however, point-in-time Supabase database backups (managed by Supabase infrastructure) are not instantaneously purged on deletion.
- No regulatory compliance certification (e.g., GDPR/CCPA legal attestation) is claimed without independent legal review.

---

## 4. Credential Handling & Rotation

- Privileged keys (`TMDB_API_KEY`, `TMDB_READ_ACCESS_TOKEN`, `OMDB_API_KEY`, `WATCHMODE_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) must **never** use the `NEXT_PUBLIC_` prefix and must never be committed to Git.
- Only `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_APP_URL` are exposed to the browser.
- **Incident / Rotation Procedure:**
  1. Revoke the affected key in the provider dashboard (Supabase, TMDB, OMDb, Watchmode, Gemini, Groq, Vercel).
  2. Update the key in Vercel Environment Variables (`production` / `preview`) and local `.env.local`.
  3. Trigger a fresh Vercel deployment and re-run `scripts/test-security-hardening.mjs`.

---

## 5. Known Security Limitations

1. **In-Memory Rate Limiting:** `src/lib/rateLimit.ts` uses process-local memory on serverless functions without paid Redis; only database-level advisory locks (`pg_advisory_xact_lock`) provide cross-instance concurrency guarantees.
2. **CSP `'unsafe-inline'` / `'unsafe-eval'`:** Retained in `next.config.ts` for Next.js runtime/inline theme script compatibility; strict nonce-based CSP is a future hardening target.
3. **Dev Dependency Advisory:** `npm audit --omit=dev` reports **0** runtime vulnerabilities; `tar@<=8.0.1` (`high`) remains nested under dev-only `@capacitor/cli`.
4. **Live Two-Account QA:** Cross-account browser isolation requires two verified disposable accounts in the QA Supabase environment before closed beta.

To report a security issue, contact the repository owner privately through GitHub repository security advisories (`https://github.com/sahilrathod360/CINNOIR/security/advisories`).
