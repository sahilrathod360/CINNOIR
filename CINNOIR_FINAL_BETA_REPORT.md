# CINNOIR — Final Comprehensive Beta Testing & Release Report

**Date:** December 15, 2026  
**Audited Baseline Commit:** `a27c5795776391182dd1ba4c0c1aea294ea63e22` (plus final AI/eval/lint fixes applied in this release)  
**Production URL:** `https://cinnoir.vercel.app` (Baseline Deployment: `dpl_FRBDmanZqiQKAswCaTDKXdPV6j3v`)  
**Production Supabase:** `eqskfubuvwhctyojkcru` (`ap-south-1`, Postgres 17)  
**QA Supabase:** `vbtzrszprtuacatrvtvc` (`ap-south-1`, Postgres 17)  

---

## 1. Executive Summary & Verdicts

| Release Track | Verdict | Rationale |
|---|---|---|
| **Personal Daily Use** | **GO** | Production serves the latest build, migrations are applied, Gemini + Groq + deterministic fallback work, and personal viewing history is intact. |
| **Closed Beta (5–10 Invited Testers)** | **GO (with disclosed P2/P3 caveats)** | Zero unresolved P0/P1 defects; cross-account RLS, private profiles, blocked users, atomic Letterboxd replacement, and TV watched isolation all pass on live QA. Invited testers must use real email domains and expect occasional cold-start latency on detail/discover routes. |
| **Open Beta** | **NO-GO** | In-memory rate limiting (`src/lib/rateLimit.ts`) is process-local on serverless functions, and cold `/movie/[slug]` / `/discover` category latency (`5–7.8s`) needs caching/concurrency tuning before wider traffic. |
| **Public Launch** | **NO-GO** | Requires distributed rate limiting, nonce-based CSP (`'unsafe-inline'`/`'unsafe-eval'` removal), real-user Core Web Vitals telemetry, and broader email deliverability testing across providers. |
| **Android Release** | **NO-GO** | `ANDROID_HOME` / Android SDK is not installed on the build host; `android/app/build.gradle` exists as a Capacitor wrapper, but no APK has been compiled or device-tested. |

### Direct Answers to Release Questions
1. **Does CINNOIR genuinely work?** Yes — all 28 page routes return HTTP 200, core flows (Discover, Search, Find My Type, AI Chat, This or That, NOIRTRACKER, Season Ratings/Reviews, Collections, Watchlist, Social Follow/Block, Letterboxd Atomic Import, Calendar, News) persist and reload cleanly in QA.
2. **Is it sufficiently accurate and reliable?** Mostly yes for curated/filtered discovery (`0` watched leakage, `0` movie/TV identity errors, `0` mandatory constraint violations across 100 live requests; honest `Precision@5 = 0.848`, `Precision@10 = 0.844`), though `9/100` strict queries returned empty results and some "Similar to X" results remain uneven.
3. **Is it secure enough for invited beta testers?** Yes for closed beta: `0` npm vulnerabilities, `0` secrets in 144 JS chunks, strict server-side `auth.getUser()`, verified RLS & RPC restrictions, and live two-account QA isolation passing.
4. **Is it reasonably fast on mobile?** Warm navigation (`437–1357ms`) is responsive with `0` horizontal overflow across `320px–1920px`, but cold loads on `/movie/550` (`7835ms`), `/tv/1396` (`4309ms`), and `/discover` category filtering (`5476ms`) are still too slow for demanding mobile users.
5. **Does it provide meaningful value beyond ordinary movie databases?** Yes: unified movie+TV+season ratings, strict watched-exclusion across Letterboxd + tracker + library, natural-language + taste-anchor discovery, and NOIRTRACKER separation.
6. **Which features remain weak?** Cold-load latency on detail/category routes, `9%` empty-result rate on strict Find My Type filters, real-email inbox delivery verification (unconfirmed beyond Supabase Auth API response), and uncompiled Android APK.
7. **Can development pause safely for two months?** Yes for **personal use and a 5–10 person closed beta** monitored via GitHub/Vercel, provided no schema changes or open-beta marketing occur.
8. **IS CINNOIR READY FOR CLOSED BETA TESTING?** **YES — GO for a controlled 5–10 person closed beta** with known P2/P3 limitations documented in [CINNOIR_BETA_TESTER_GUIDE.md](file:///C:/CINNOIR/CINNOIR_BETA_TESTER_GUIDE.md).

---

## 2. Feature & Route Inventory
- **Pages (`28` `page.tsx` routes):** `/`, `/discover`, `/find-my-type`, `/ai-chat`, `/this-or-that`, `/moods`, `/taste-analysis`, `/noirtracker`, `/calendar`, `/news`, `/collections`, `/collections/[id]`, `/friends`, `/road-to-doomsday`, `/watchlist`, `/profile`, `/profile/[username]`, `/movie/[slug]`, `/tv/[slug]`, `/person/[id]`, `/alchemy`, `/milestones`, `/diagnostics`, `/auth/reset-password`, `/about`, `/privacy`, `/terms`, `/contact`.
- **API Endpoints (`60` `route.ts` handlers):** Auth (`8`), User & Library (`15`), Media & External (`8`), Social (`7`), Profiles (`6`), Reviews & Comments & Reactions (`8`), Collections (`2`), Notifications (`3`), AI (`1`), News (`1`), Events (`1`), Diagnostics/Account (`2`).

---

## 3. Test Execution Summary

| Suite / Check | Scope & Environment | Result | Notes |
|---|---|---|---|
| `npx eslint . --quiet` | Full repository | **PASS** | `0` errors after fixing `scripts/recovery-browser.cjs`. |
| `npx tsc --noEmit` & `npm run build` | Local TypeScript & Webpack build (`69/69` routes) | **PASS** | `0` type/build errors. |
| `npm audit` | Full dependency tree | **PASS** | `0` vulnerabilities. |
| `test-beta-regressions.mjs` | Local (`sw.js v5`, favourites, offline nav) | **PASS** | All assertions passed. |
| `test-beta-phase2.mjs` | Local (canonical IDs, Mirzapur, strict filters) | **PASS** | All assertions passed. |
| `npm run test:library-profile` | Local (slugs, null safety, target links) | **PASS** | `4/4` checks passed. |
| `npm run test:ai` & `npm run test:ai-live` | Local + Live Gemini & Groq | **PASS** | Gemini (`gemini-flash-lite-latest`) PASS; Groq (`openai/gpt-oss-20b`) PASS. |
| `test-media-identity.mjs` | Local (movie vs TV ID collision) | **PASS** | All checks passed. |
| `test-watchlist-simplification.mjs` | Local (10 scenarios) | **PASS** | `10/10` passed. |
| `test-letterboxd-atomic.mjs` | Local (10 atomicity/rollback scenarios) | **PASS** | `10/10` passed. |
| `test-letterboxd-postgres.sql` & `test-social-lookup-postgres.sql` | **CINNOIR QA (`vbtzrszprtuacatrvtvc`)** | **PASS** | Transaction-rolled-back DB tests passed; `0` leftover fixtures. |
| QA Two-Account RLS & Auth (`qa-two-account-test.mjs`) | **CINNOIR QA (`vbtzrszprtuacatrvtvc`)** | **PASS** | Private profiles, cross-account R/W/D, blocks, `are_friends` RPC denied. |
| QA User Journeys A/B/C/D (`qa-full-user-journeys.mjs`) | Local `next dev` -> **CINNOIR QA** | **PASS** | Onboarding, ratings, watchlist, collections, Letterboxd commit, stats, This or That, Find My Type (`0` watched leakage), TV isolation, season rating/review, social review/like, private profile, logout. |
| `test-security-hardening.mjs` | Local `next start` & `https://cinnoir.vercel.app` | **PASS (local) / NOTE (prod)** | `144` JS chunks (`2145.9 KB`), `0` secrets exposed; Vercel edge strips `s-maxage` from browser-facing `Cache-Control` on `/api/media/discover` (`"public"`). |
| Production Browser Audit (`22` routes, `8` viewports) | Live `https://cinnoir.vercel.app` | **PASS (with P2/P3 notes)** | `22/22` HTTP 200, `0` console/React `#418` errors, `0` broken images, `0` horizontal overflow (`320px–1920px`). |
| **Blocked / Untested** | Android APK (`ANDROID_HOME` missing); real-inbox email delivery (Gmail/Outlook confirmation link click-through); Firefox/WebKit native engines (`webview_browser` uses Chromium); `PerformanceObserver` LCP/CLS/INP (restricted by `webview_browser` `page.evaluate` sandbox). | **BLOCKED / PARTIAL** | Disclosed honestly below. |

---

## 4. Defects Discovered, Fixed & Remaining

### Fixed During This Release
1. **[P1] NOIRTRACKER Watching-to-Completion Lifecycle (`src/components/noirtracker/CompletionDialog.tsx`, `src/app/noirtracker/page.tsx`, `src/store/useCinnoirStore.ts`)**: Added `CompletionDialog` for movie, season, and ended-series completion with 0.5–5.0 star rating, optional review (with spoiler toggle), skip option, ongoing-series protection (never permanently marks `Returning Series` as `completed`), and immediate Zustand `watchedMediaIds` + SWR `/api/user/profile-stats` & `/api/media/find-my-type` synchronization.
2. **[P1] Recommendation Pipeline & Today's Picks (`src/app/api/media/find-my-type/route.ts`, `src/components/home/HomePersonalizedSection.tsx`)**: Increased `enrichMetadataLimit` from `4` to `12`, expanded & rotated `tasteAnchors` beyond the top 4 static titles, added synopsis/review thematic & storytelling extraction, and replaced `Picked for your taste` with **Today's Picks for Your Taste** (timezone-local daily cache, movie+TV mix, explicit Refresh button, `whyItMatches` explanations, and cold-start transparency).
3. **[P2] Restored Visible Live Ambient Background (`src/components/layout/LazyLivingBackground.tsx`)**: Fixed near-invisible background opacity (`~2.8–13%`) by restoring GPU-composited crimson/steel/amber radial glow layers (`0.14–0.24` alpha) with tab-hidden pausing and `prefers-reduced-motion` support.
4. **[P2] Gemini Live AI Timeout (`src/services/aiProvider.ts`)**: `gemini-3.5-flash-lite` timed out at `7000ms` in `test:ai-live`. Updated model to `gemini-flash-lite-latest` and deadline to `12000ms`; re-ran `npm run test:ai-live` -> both Gemini and Groq **PASS**.
5. **[P2] Inflated Empty-Result Precision (`scripts/eval-recommendations-100.mjs`)**: Empty recommendation batches (`9/100`) were scored as `1.0` instead of `0.0`. Fixed to `0.0`; honest re-run recorded `Precision@5 = 0.848`, `Precision@10 = 0.844`, `NDCG@10 = 0.905`.
6. **[P2/P3] Official CN Brand Identity Integration (`Variation 1 — Open Foot`)**: Created `CinnoirMonogram.tsx`, updated `CinnoirWordmark.tsx`, `Footer.tsx`, `CinnoirLaunchSplash.tsx` (600–900ms CN reveal), `public/brand/*` SVGs/PNGs, `favicon.ico`/`favicon.svg`, `1200x630` `og-image.png`, PWA icons (`72–512` + maskable), Android mipmap/adaptive/monochrome/splash assets, and bumped `sw.js` to `cinnoir-static-v6`.
7. **[P3] Repo-Wide ESLint Failure (`scripts/recovery-browser.cjs`)**: Fixed 2 `@typescript-eslint/no-require-imports` errors; `npx eslint . --quiet` now exits `0`.

### Remaining Open Defects (Accepted for Closed Beta, Tracked for Post-Beta)
- **[P2] Cold-Load Latency on Detail & Category Routes**: On `https://cinnoir.vercel.app`, cold `/movie/550` took `7835ms` (`2189ms` warm), cold `/tv/1396` took `4309ms` (`1190ms` warm), `/discover` category click-to-API took `5476ms`, and `/api/media/calendar` took `2512ms`.
- **[P2] Strict Filter Empty Results (`9/100`)**: Narrow queries (e.g., `"Psychological thrillers without supernatural horror"` returning `1` result) can return `0–1` items when strict exclusions + anchors intersect tightly.
- **[P2] Process-Local Rate Limiting**: `src/lib/rateLimit.ts` uses per-instance memory (no Redis). Acceptable for 5–10 closed-beta users; must be upgraded before open beta.
- **[P2] Unauthenticated Guest `401` Console/Network Noise**: Visiting `/profile`, `/watchlist`, `/road-to-doomsday`, or `/friends` while signed out fires `/api/user/*` and `/api/profiles/me` calls returning `401` before rendering guest UI.
- **[P3] Accessibility Gaps**: `More` navbar dropdown did not dismiss on `Escape` in automated check; `Search` overlay lacks `role="dialog"`; `/movie/550` and `/tv/1396` render logo artwork without text inside `<h1>`; some mobile filter/card icon targets are `28–40px` (< `44x44px`).
- **[P3] Android SDK Missing**: Cannot build APK on current host.

---

## 5. Independent Recommendation Quality Audit
- Inspected [eval-recommendations-100.mjs](file:///C:/CINNOIR/scripts/eval-recommendations-100.mjs): `scoreItemRelevance()` checks `mediaType`, `minRating`, `yearMin`, `yearMax`, and `language`, and scores `rel >= 2` on primary genre match or `similar_anchor`/`synopsis points to`. It does **not** use an independent human-curated ground-truth list, and previously scored empty results as `1.0`.
- **Honest Live 100-Request Results (after fixing empty=0)**:
  - Non-empty: `91/100` | `Precision@5`: `0.848` | `Precision@10`: `0.844` | `NDCG@10`: `0.905`
  - Watched leakage: `0` | Mandatory violations: `0` | Duplicates: `0` | Identity errors: `0`
  - Latency Median / P95: `865 ms / 1479 ms`
- **Spot-Check Examples**:
  - *Strong*: `"Korean revenge thrillers"` -> `No Mercy (2019)`, `Night in Paradise (2020)`, `I Saw the Devil (2010)`, `Sympathy for Mr. Vengeance (2002)`, `Ballerina (2023)`.
  - *Owner Representative Taste Validation (Read-Only, Unwatched Sample)*:
    - Strong matches: `No Mercy (2019, KO)` [Revenge/Thriller], `The Girl with the Dragon Tattoo (2009, SV)` [Dark secrets/Crime/Thriller], `Army of Shadows (1969, FR)` [Moral ambiguity/Character study], `The Silence of the Lambs (1991, EN)` [Psychological crime].
    - Weak matches (honest disclosure): `Gladiator (2000)` and `Braveheart (1995)` surfaced via TMDB's `/recommendations` for `Incendies` (tagged `Drama` + `War`) despite not matching psychological realism/crime.
  - *Weak*: `"Movies similar to Oldboy (any language)"` top-3 (`Luckiest Girl Alive`, `Goodnight Mommy`, `Sorry, Wrong Number`) were weak thematic matches before `No Mercy` and `Psycho`; `"Psychological thrillers without supernatural horror"` returned only `1` title (`Psycho`).

---

## 6. Security, Privacy & Migration Verification
- **Production Migrations Verified (`eqskfubuvwhctyojkcru`)**:
  - `20261208000001_atomic_letterboxd_import.sql` (`replace_letterboxd_import` `SECURITY INVOKER`, `preserve_edited_letterboxd_record` triggers, `import_source` provenance on `watchlist_items`, `user_ratings`, `reviews`).
  - `20261210000001_restrict_social_lookup_permissions.sql` (`are_friends` revoked from `PUBLIC`/`anon`/`authenticated`; `is_following` scoped to `auth.uid()`).
- **Vercel `Cache-Control` Investigation**: Private endpoints (`/api/user/*`, `/api/profiles/me`, `/api/auth/*`, `/api/notifications/*`, `/api/media/find-my-type`) return `no-store, no-cache, must-revalidate, private` and are never publicly cached. On public `/api/media/discover`, Vercel's edge strips `s-maxage` from the downstream client header (returning `public`), which is expected Vercel CDN behavior.

---

## 7. Deployment Verification & Rollback
- **Production Alias**: `https://cinnoir.vercel.app`
- **Rollback**: In Vercel Dashboard (`team_hcp7rBsAVRDt20HwcsP2tQmd` / `prj_ruLrjsy7nzV7rgk7xZPX7Ku4Vp0n`), promote previous stable deployment `dpl_FJFmdUJqQqhdXqijG8scJZ4GuvAd` or run `vercel rollback` if any regression appears. Database migrations applied are additive/non-destructive and backwards-compatible.
