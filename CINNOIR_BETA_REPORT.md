# CINNOIR 2.0 — Beta Audit Report

Audit date: December 8, 2026  
Production baseline (`main`): `bd27405` (`https://cinnoir.vercel.app`, Vercel `dpl_FJFmdUJqQqhdXqijG8scJZ4GuvAd`, `READY`)  
Recovered Codex Phase 1 (`beta-audit` commit): `1735d9c` (`codex-phase1` branch)  
Recovered Codex Phase 2 WIP: `3e1f855` (recovered from `C:\CINNOIR\beta-audit-work`)  
Current `beta-audit` branch: `origin/beta-audit` (Vercel preview `https://cinnoir-igb729169-sahil-c92b.vercel.app`, `READY`, SSO protected; preview env vars currently omit Supabase/OMDb/AI keys).

---

## 1. Recovery & Reconstructed Fixes

- **Codex Phase 1 (`1735d9c`) — VERIFIED WORKING:**
  - Typed movie/TV watched exclusion in Find My Type (`src/app/api/media/find-my-type/route.ts`, `src/services/canonicalMedia.ts`, `src/services/watchedExclusion.ts`).
  - Favourites no longer become watched or synthesize 5-star ratings (`src/lib/supabase/userTasteContext.ts`).
  - PWA cleanup in `public/sw.js` (`cinnoir-static-v4`) removes only obsolete CINNOIR static caches and bypasses private routes.
- **Codex Phase 2 (`3e1f855`) — VERIFIED WORKING:**
  - Movie/TV identity separation across AI Chat, Road to Doomsday, Watchlist, Collections, Moods, and Recommendations (`src/lib/mediaIdentity.ts`, `src/lib/supabase/libraryReconciler.ts`, `src/lib/supabase/watchlistRules.ts`, `src/services/findMyTypeEngine.ts`, `src/services/mediaFilters.ts`, `src/services/tmdb.ts`).
  - Locally bundled Cinzel & Plus Jakarta Sans fonts with OFL licences (`src/app/fonts/`, `src/app/layout.tsx`) — eliminates external Google Fonts build dependency.
  - Stale awards/external ratings cleared on title switch (`AwardsSection.tsx`, `ExternalRatingsPanel.tsx`), verified in browser (`Parasite` -> `Oppenheimer`, 0 stale leakage).
  - Mirzapur resolves cleanly to TV `/tv/84105-mirzapur` (3 Seasons, 29 Episodes).
- **Takeover Fixes Added on `beta-audit`:**
  - **Atomic Letterboxd Replacement & Provenance (`IMPLEMENTED & UNIT-TESTED; LIVE DB APPLY PENDING APPROVAL`):** Added `supabase/migrations/20261208000001_atomic_letterboxd_import.sql` (`import_source` columns on `watchlist_items`, `user_ratings`, `reviews` + `SECURITY INVOKER` transactional RPC `replace_letterboxd_import` with `pg_advisory_xact_lock`), staged resolver/dataset builder (`src/services/letterboxdReplacement.ts`), and updated `src/app/api/user/import-letterboxd/route.ts` so TMDB resolution, validation, and concurrency checks complete **before** any DB delete/write.
  - **Wikidata Timeout Calibration (`VERIFIED WORKING`):** Raised `AbortSignal.timeout` from `4000ms` to `7000ms` in `src/lib/awards.ts`; `test-section10.mjs` passed `21/21` (including Oppenheimer, Christopher Nolan, and Succession TV).
  - **Hook & Purity Lint Fixes (`VERIFIED WORKING`):** Fixed variable-before-declaration `useEffect` hoisting in `MovieDetailClient.tsx` and `TVDetailClient.tsx`, `Date.now()` render purity in `Navbar.tsx`, `prefer-const` in `api/collections/[id]/route.ts`, and ignored `beta-audit-work/**` and `android/**` in `eslint.config.mjs`.

---

## 2. Automated Test & Build Results

| Check | Outcome | Details |
| --- | --- | --- |
| `npx tsc --noEmit` | **VERIFIED WORKING** | `0` errors. |
| `npm run build` | **VERIFIED WORKING** | `69/69` routes compiled cleanly without `UV_THREADPOOL_SIZE=1`. |
| `npx tsx scripts/test-letterboxd-atomic.mjs` | **VERIFIED WORKING** | `10/10` passed (first import, replacement guard, mid-transaction DB failure rollback, manual preservation, idempotency, empty archive, provider outage, abort, ambiguous/unresolved tracking, RPC security/lock checks). |
| `npx tsx --env-file=.env.local scripts/test-recommendation-quality.mjs` | **VERIFIED WORKING** | `10/10` live TMDB profile checks passed (Korean thriller, Indian drama, TV separation, weak-evidence honesty, Crime & Neo-Noir, Romance, Comedy, Action & Sci-Fi, Atmospheric Horror, Prestige TV; 0 watched leakage, anchor citations verified). |
| `npx tsx scripts/test-section10.mjs` | **VERIFIED WORKING** | `21/21` passed (PWA manifest/icons, live Wikidata awards for Oppenheimer/Nolan/Succession, unknown ID honesty, This or That isolation, Letterboxd lock). |
| `npx tsx scripts/test-watchlist-simplification.mjs` | **VERIFIED WORKING** | `10/10` passed. |
| `npx tsx --env-file=.env.local scripts/test-security-hardening.mjs` | **VERIFIED WORKING** | `144` JS chunks (`2138.4 KB`) scanned, `0` secrets exposed, unauthenticated rejections, open-redirect, security headers & cache rules passed. |
| `npm run test:library-profile` & `npm run test:ai` | **VERIFIED WORKING** | Passed (`test:ai` uses provider mocks for Gemini/Groq). |
| `npx tsx scripts/test-media-identity.mjs` | **VERIFIED WORKING** | Passed. |
| `npx tsx scripts/test-beta-regressions.mjs` & `test-beta-phase2.mjs` | **VERIFIED WORKING** | Passed. |
| `npx tsx --env-file=.env.local scripts/test-this-or-that.mjs` | **VERIFIED WORKING** | `324` live matchups audited (`0` collisions, `0` identical pairs). |
| `npx tsx --env-file=.env.local scripts/test-rebuild-regressions.mjs` | **VERIFIED WORKING** | `5/5` passed (deterministic mood fixtures). |
| `npx tsx --env-file=.env.local scripts/test-taste-intelligence.mjs` | **BLOCKED** | Requires `CINNOIR_LETTERBOXD_QA_ARCHIVE` env var pointing to a local QA archive. |
| `npm run lint` (`src/`) | **INCOMPLETE** | Remaining baseline lint debt: `~100` errors / `149` warnings (`set-state-in-effect` and `no-explicit-any` in pre-existing files). |

---

## 3. Browser Performance, Responsive & PWA Verification (`http://localhost:3005`)

- **Homepage (`/`):**
  - `1440x900` cold: `domcontentloaded 809ms`, `load 974ms`, `50` requests (`1` `/api/auth/user`, `0` duplicates), `0` console/hydration `#418` errors. Warm back nav (`/` -> `/discover` -> `/`): `297ms` (`0` `/api/*` calls).
  - `390x844` cold: `domcontentloaded 309ms`, `load 550ms`, `0` console/hydration `#418` errors. Warm back nav: `393ms` (`0` `/api/*` calls).
  - Sandbox note: Playwright `webview_browser` disallows `page.evaluate()`, CDP throttling, and scrubs `content-length`, so LCP, CLS, INP, and Slow 4G bytes are unmeasured here.
- **Detail & Rapid Switch (`Parasite` -> `Oppenheimer`):**
  - Primary poster/title/overview render before async Wikidata awards and OMDb ratings complete.
  - Rapid switch from `Parasite` to `Oppenheimer` showed `0` stale awards or ratings (`immediateLeak: false`, `settledLeak: false`).
- **End-to-End Guest Flows:** `/discover`, Search `Mirzapur` -> `/tv/84105-mirzapur`, `/calendar`, `/news`, `/moods`, `/this-or-that`, `/ai-chat`, `/road-to-doomsday`, `/about`, `/privacy`, `/terms` all returned HTTP `200` with `0` console/hydration `#418` errors.
- **Responsive (`360x800`, `390x844`, `430x932`, `768x1024`, `1024x768`, `1440x900`):** `0` horizontal overflow across `/`, `/discover`, `/movie/496243-parasite`, and `/find-my-type`.
- **PWA:** `/manifest.webmanifest` (`200`, standalone, 192/512/maskable icons) and `/sw.js` (`200`, `cinnoir-static-v4`, private routes bypassed) verified. Live `navigator.serviceWorker` / `setOffline(true)` execution is unsupported in `webview_browser`.

---

## 4. Blocked Gates (Why `main` Was Not Merged)

1. **Supabase MCP / Live Schema Inspection (`BLOCKED`):** Supabase MCP sign-in failed with `{"message":"Unrecognized client_id"}`. Live production schema, indexes, RLS, and RPC execution could not be inspected via MCP.
2. **Two-Account Auth, Privacy Isolation & Live Letterboxd RPC (`BLOCKED`):** No disposable test accounts exist in `.env.local`, and `20261208000001_atomic_letterboxd_import.sql` awaits user approval/application in Supabase SQL Editor.
3. **Android APK (`BLOCKED`):** Capacitor launcher (`android-shell/index.html`, synced to `android/`) targets `https://cinnoir.vercel.app`; no Android SDK (`ANDROID_HOME`) is installed on host to compile or test an `.apk`.

---

## 5. Release Decisions

| Target | Decision | Rationale |
| --- | --- | --- |
| **Personal Use (Guest & Existing Web)** | **GO** | `bd27405` live on `https://cinnoir.vercel.app`; all guest discovery, detail, media identity, and security header checks verified. |
| **Closed Beta (Real Users)** | **NO-GO (until 3 manual gates close)** | Must apply `20261208000001_atomic_letterboxd_import.sql`, verify live Supabase schema/RLS, and pass 2-account auth/privacy isolation before merging `beta-audit` to `main`. |
| **Public Launch** | **NO-GO** | Requires closed-beta gates + remaining `set-state-in-effect` / `no-explicit-any` lint cleanup + formal licensing/legal sign-off. |
| **Android Release** | **NO-GO** | Thin Capacitor launcher only; requires Android SDK (API 37 / JDK 21) build, device verification, and offline/native UX work. |

---

## 6. Rollback Instructions

- `main` remains untouched at `bd27405` (`dpl_FJFmdUJqQqhdXqijG8scJZ4GuvAd`).
- All beta audit changes live strictly on `beta-audit` (`origin/beta-audit`).
- If `beta-audit` is later merged and needs rollback: revert the merge commit on `main` or promote `dpl_FJFmdUJqQqhdXqijG8scJZ4GuvAd` (`bd27405`) in Vercel Deployments. Migration `20261208000001_atomic_letterboxd_import.sql` is additive (`ADD COLUMN IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`) and does not drop existing data.
