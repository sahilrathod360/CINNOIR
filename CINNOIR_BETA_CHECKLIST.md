# CINNOIR 2.0 Beta Checklist

## Design restoration and follow-up verification

- Restored the homepage, rotating hero and footer from the commit immediately before the mobile homepage redesign. The homepage styles, hero and footer match the pre-redesign production source. Poster list links defer route loading until clicked or tapped.
- Find My Type ranks synopsis-backed plot matches ahead of broader results and keeps movie and television This or That signals separate. The homepage binds personalised requests to the current account and filters newly watched titles out of cached results.
- Concurrent news category requests share one RSS refresh per process. A cold-cache feed outage returns an uncached service-unavailable response so later requests can recover.
- The hosted preview returned 200 on 17 guest pages, the manifest and service worker. Live Movie discovery returned 20 results. Guest requests to the private Library and Friends endpoints returned 401. The Casting feed no longer included the retrospective that surfaced in the production comparison.
- The isolated QA database passed the rollback and two-account data isolation fixture with zero fixture users remaining. The six production tables inspected for the import have RLS enabled, and the production import RPC is pending migration approval.
- The social lookup permissions migration passed in isolated QA. Signed-out visitors retained public profile access, existing followers retained access under the profile policy, and client roles lost access to the unused privileged friendship lookup. The fixture left zero test users. Production still requires approval for this migration.
- The production build generated 69 routes. The client bundle scanner checked 144 chunks against configured secrets and found no matches. Repository-wide lint still reported 100 errors and 137 warnings, while lint passed for the modified application files.
- Production release still requires authenticated app and email flow verification, live-provider checks, and migration approval. The table below records earlier verification history.

## December 10, 2026 verification

The December 8 table below records the earlier audit. Use this section for the current release gates.

| Gate | Current evidence | Status |
| --- | --- | --- |
| Branch and deployments | GitHub and Vercel confirm `main` and live production at `bd27405`. The SSO-protected preview is `READY` at `0d68247`. `beta-audit` also contains `0dc1850` and `dc48b95`. | Verified |
| Provider connections | GitHub, Vercel, and Supabase respond. The local shell cannot resolve TMDB and other public hosts. The browser can reach production and Vercel SSO. | Partial |
| Build and types | TypeScript passed. The production build generated 69/69 pages with `UV_THREADPOOL_SIZE=1`. Provider-dependent prerenders logged DNS failures. | Build passed, live content pending |
| Identity and watched exclusion | Canonical identity, both beta regression suites, watchlist rules, and library/profile fixtures passed. The live recommendation-quality suite stopped at TMDB DNS preflight. | Fixture coverage passed |
| Letterboxd | The 10-case simulator suite passed. `scripts/test-letterboxd-postgres.sql` passed in CINNOIR QA and left zero fixture users. A real constraint failure preserved the pre-failure snapshots of library, watchlist, ratings, reviews, profile and taste. Half-stars, historical rows and manual edits were preserved. Two database sessions confirmed the import lock blocked the same account and allowed a different account. | PostgreSQL rollback and locking passed. Browser archive/API flow and published-review interactions pending. |
| Database schema, indexes, and RLS | Production catalog inspection found RLS enabled on all 11 inspected tables, the expected matching unique indexes, and no `replace_letterboxd_import` RPC. Migration history is incomplete relative to the actual schema. | Catalog verified, runtime policy and rollback pending |
| Isolated QA | `CINNOIR QA` (`vbtzrszprtuacatrvtvc`) is active in Mumbai at ₹0/month. The baseline schema and updated import migration were applied to QA with explicit approval. | Ready for app-level QA |
| Preview environment | Branch-scoped QA Supabase settings were added before the `READY` preview for `3d7d952` (`cinnoir-472vs7y9n-sahil-c92b.vercel.app`). Preview has TMDB credentials. OMDb, Gemini and Groq are production-scoped. | Authenticated app testing pending Vercel sign-in |
| Browser timing | Existing production homepage rendered 24 loaded images. One Parasite navigation rendered the heading by 1.125 s and award text by 2.426 s. Poster images had loaded by the follow-up check. | One production sample, beta and Core Web Vitals pending |
| Auth, onboarding, and privacy | Executed the import RPC with the `authenticated` role under two separate QA database identities. Each could see its own library, and the anonymous role lacked RPC execution. App signup, email, onboarding, account switch, and cross-account API tests are pending. | Database fixture passed, app workflows pending |
| Lint and remaining suites | Repository lint reported 100 errors and 149 warnings. Local build scanned 144 JS chunks without a credential match. The HTTP stage was blocked by loopback access. The live AI script now reports a failing exit when a configured provider fails. | Release gate open |
| Recommendation relevance | A production guest query for Korean psychological thrillers returned Movie links, including *Forgotten* and *Memoir of a Murderer*. The detective query returned only TV links, including *Stranger*, *Beyond Evil*, and *Signal*, but also ranked less detective-focused results higher. | Guest separation passed. Intent precision and personalised watched exclusion still open. |
| Cache and Android | PWA cache activation and public offline fallback fixtures passed. Browser offline and account-switch isolation are pending. Android is an independent release gate. | Partial |

Updated: December 8, 2026 (`beta-audit` branch).  
Status classifications: `VERIFIED WORKING`, `IMPLEMENTED BUT NOT VERIFIED`, `INCOMPLETE`, `BLOCKED`, `FAILED`.

| Area | Status | Evidence |
| --- | --- | --- |
| **Codex Work Recovery** | **VERIFIED WORKING** | Recovered `1735d9c` (`codex-phase1`) and uncommitted Phase 2 (`3e1f855`) from `C:\CINNOIR\beta-audit-work` onto `beta-audit`; `main` untouched at `bd27405`. |
| **TypeScript & Production Build** | **VERIFIED WORKING** | `npx tsc --noEmit` (`0` errors); `npm run build` (`69/69` routes compiled cleanly without `UV_THREADPOOL_SIZE=1`, local fonts in `src/app/fonts/`). |
| **Homepage** | **VERIFIED WORKING (Guest)** | Cold `1440x900` (`domcontentloaded 809ms`, `load 974ms`, `0` hydration `#418` errors), warm back nav `297ms` (`0` `/api/*` calls). `LCP`/`CLS` unmeasured in sandbox. |
| **Discover & Search** | **VERIFIED WORKING** | `All` (`40,002`), `Movies` (`20,001`), `TV` (`20,001`), `Crime + Hindi` (`270`); Search `Mirzapur` resolves to `/tv/84105-mirzapur`. |
| **Movie & TV Details + Rapid Switch** | **VERIFIED WORKING (Guest)** | `Parasite` renders primary details before async Wikidata/OMDb; rapid switch `Parasite` -> `Oppenheimer` had `0` stale awards/ratings; `Mirzapur` shows 3 Seasons / 29 Episodes. |
| **Find My Type** | **VERIFIED WORKING (Live TMDB + Guest)** | `test-recommendation-quality.mjs` passed `10/10` profiles (`0` watched leakage, `0` movie/TV collisions, anchor citations); guest browser movie/TV flow passed. Authenticated live check pending disposable accounts. |
| **This or That, Moods, Calendar, News, AI Chat, Road to Doomsday** | **VERIFIED WORKING (Guest / Suites)** | `test-this-or-that.mjs` (`324` live matchups, `0` collisions), `test-rebuild-regressions.mjs` (`5/5`), `test:ai` (mocked fallback), `test-section10.mjs` (`21/21`), and all guest routes returned HTTP `200` with `0` console errors. |
| **Letterboxd Atomic Replacement & Rollback** | **IMPLEMENTED / UNIT-VERIFIED; LIVE DB PENDING** | `20261208000001_atomic_letterboxd_import.sql` + `letterboxdReplacement.ts` + `test-letterboxd-atomic.mjs` (`10/10` passed). Live RPC apply & disposable account test blocked on Supabase approval. |
| **Supabase Schema & RLS Audit** | **BLOCKED** | Supabase MCP OAuth failed with `{"message":"Unrecognized client_id"}`. |
| **Vercel Preview** | **VERIFIED (Config Gap Noted)** | `beta-audit` preview `https://cinnoir-igb729169-sahil-c92b.vercel.app` is `READY` (`dpl_29DJx6GaKC5PhzA181LZxLj24Zuk`), SSO-protected; `NEXT_PUBLIC_SUPABASE_*`, `OMDB_API_KEY`, `GEMINI_API_KEY`, `GROQ_API_KEY` are scoped to `production` only. |
| **Two-Account Auth & Privacy Isolation** | **BLOCKED** | Requires 2 disposable test accounts / inboxes. |
| **Responsive (`360px`–`1440px`)** | **VERIFIED WORKING** | `0` horizontal overflow across `360x800`, `390x844`, `430x932`, `768x1024`, `1024x768`, `1440x900` on `/`, `/discover`, `/movie/496243-parasite`, `/find-my-type`. |
| **PWA & Security Headers** | **VERIFIED WORKING (Static/HTTP)** | `/manifest.webmanifest` (`200`), `/sw.js` (`200`, `cinnoir-static-v4`, private bypass), `test-security-hardening.mjs` (`144` chunks, `0` secrets, headers/cache passed). Live `setOffline(true)` unsupported in sandbox. |
| **ESLint (`src/`)** | **INCOMPLETE** | Critical hook hoisting & purity fixed; `~100` legacy errors / `149` warnings remain in pre-existing files. |
| **Android APK** | **BLOCKED** | Thin Capacitor launcher only; Android SDK (`ANDROID_HOME`) missing on host. |
