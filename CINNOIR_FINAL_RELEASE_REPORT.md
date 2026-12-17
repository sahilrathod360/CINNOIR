# CINNOIR — Final Comprehensive Release & Audit Report

**Date:** December 17, 2026  
**Production URL:** `https://cinnoir.vercel.app`  
**Production Supabase:** `eqskfubuvwhctyojkcru` (`ap-south-1`, Postgres 17)  
**QA Supabase:** `vbtzrszprtuacatrvtvc` (`ap-south-1`, Postgres 17)  

---

## 1. Release Verdicts

| Track | Verdict | Rationale & Evidence |
|---|---|---|
| **Personal Daily Use** | **GO** | Verified on `https://cinnoir.vercel.app` (`0` console/React `#418` errors on `/`, `/discover`, `/find-my-type`, `/moods`, `/noirtracker`, `/calendar`), canonical 4-favourite deduplication, erroneous `12.12: The Day` record removed, Season 1+2 display fixed, visible ambient background, and Variation 1 CN branding live. |
| **Closed Beta (5–10 Invited Testers)** | **GO (with disclosed P2/P3 caveats)** | `0` unresolved P0/P1 defects. Live QA verified two-account RLS isolation, atomic Letterboxd replacement (`10/10`), NOIRTRACKER completion & TV watched isolation, `1584ms` concurrent season save, and `537ms` median 5,000-row Library pagination. |
| **Open Beta** | **NO-GO** | Serverless rate limiting (`src/lib/rateLimit.ts`) is process-local without Redis; cold `/movie/[slug]` (`7835ms`) and `/discover` category (`5476ms`) latency still need edge/SSR optimization before open traffic. |
| **Public Launch** | **NO-GO** | Requires durable distributed rate limiting, nonce-based CSP (`'unsafe-inline'`/`'unsafe-eval'` removal), real-user Core Web Vitals telemetry, and live multi-provider email deliverability verification. |
| **Native Android Application** | **NO-GO** | `ANDROID_HOME` / Android SDK is not installed on the build host; Capacitor launcher + Variation 1 adaptive/monochrome/splash assets are prepared in `android/app/src/main/res/`, but no APK has been compiled or device-tested. |

---

## 2. Requirement-by-Requirement Verification Matrix

| Area | Status | Evidence & Key Files |
|---|---|---|
| **Profile Favourites (4 unique movies/TV, canonical dedup, no Oldboy duplicate)** | **VERIFIED** | [mediaIdentity.ts](file:///C:/CINNOIR/src/lib/mediaIdentity.ts) (`dedupeCanonicalFavoriteIds`), [EditProfileModal.tsx](file:///C:/CINNOIR/src/components/profile/EditProfileModal.tsx), [ProfileClient.tsx](file:///C:/CINNOIR/src/app/profile/[username]/ProfileClient.tsx), [profiles/me/route.ts](file:///C:/CINNOIR/src/app/api/profiles/me/route.ts). Verified in `scripts/test-dec16-regressions.mjs` & QA `PATCH /api/profiles/me`. |
| **Erroneous `12.12: The Day` Removal & Library Delete Controls** | **VERIFIED** | Removed verified isolated row (`id = 817f225a-a88b-46e2-b169-f872302f107b`) from production; added `mode=unwatch|delete_rating|delete_review|remove_all` in [library/route.ts](file:///C:/CINNOIR/src/app/api/user/library/route.ts) & UI buttons in [ProfileLibraryTab.tsx](file:///C:/CINNOIR/src/components/profile/ProfileLibraryTab.tsx) + [ProfileClient.tsx](file:///C:/CINNOIR/src/app/profile/[username]/ProfileClient.tsx). Verified on QA (`test-qa-dec16-e2e.mjs`). |
| **Profile Statistics Accuracy (TV Viewing Time)** | **IMPLEMENTED BUT UNVERIFIED** | Updated [profile-stats/route.ts](file:///C:/CINNOIR/src/app/api/user/profile-stats/route.ts) to include verified TMDB `numberOfEpisodes * episodeRuntime` for completed TV shows lacking `tracked_episodes` rows without fabricating missing runtimes. Verified by `tsc --noEmit` & `npm run build`; live owner account runtime delta requires signed-in inspection. |
| **Library Pagination & Non-Blocking Loading (No Fake `0`s)** | **VERIFIED** | [ProfileLibraryTab.tsx](file:///C:/CINNOIR/src/components/profile/ProfileLibraryTab.tsx) (`pageSize=48&enrichMeta=false`, `—` while loading, skeleton + Retry). Benchmarked on QA at **400** (`627ms` median), **1,000** (`764ms` median), and **5,000** (`537ms` median / `763ms` P95, `0` errors). |
| **Season Ratings & Reviews Independent Display** | **VERIFIED** | Fixed `seasonRatingsData?.ratings ?? seasonRatingsData?.seasonRatings ?? []` in [ProfileClient.tsx](file:///C:/CINNOIR/src/app/profile/[username]/ProfileClient.tsx). Verified Loki Season 1 (`1/5` + review) & Season 2 (`4/5` + review) saved concurrently and read back independently on QA in `1584ms`. |
| **NOIRTRACKER Complete Watching Lifecycle & Save Speed** | **VERIFIED** | Added [CompletionDialog.tsx](file:///C:/CINNOIR/src/components/noirtracker/CompletionDialog.tsx) (movie/season/ended-series flows, ongoing-series protection, parallel `Promise.all` with `10s` timeout, unsaved review preservation + Retry, targeted SWR revalidation) & [useCinnoirStore.ts](file:///C:/CINNOIR/src/store/useCinnoirStore.ts) sync. |
| **Recommendation Intelligence, Moods & Ask CINNOIR** | **VERIFIED** | Added `MOOD_SEMANTIC_SPECS` ([mediaFilters.ts](file:///C:/CINNOIR/src/services/mediaFilters.ts)), enforced exclusions in [findMyTypeEngine.ts](file:///C:/CINNOIR/src/services/findMyTypeEngine.ts), wired `mood` & resolved real anchor titles in [find-my-type/route.ts](file:///C:/CINNOIR/src/app/api/media/find-my-type/route.ts) & [find-my-type/page.tsx](file:///C:/CINNOIR/src/app/find-my-type/page.tsx). Verified live on `https://cinnoir.vercel.app/find-my-type`: `Intimate Drama` returned `20` valid titles (`0` Action/War/Sci-Fi leaks, `0` `"Favourite #111"`), unsupported explicit query returned `0` fallback cards. |
| **100-Request Evaluation & Live AI Providers** | **VERIFIED** | `npm run test:ai-live`: **Gemini (`gemini-flash-lite-latest`) PASS**, **Groq (`openai/gpt-oss-20b`) PASS**. `eval-recommendations-100.mjs` (empty=0): `91/100` non-empty, `Precision@5 = 0.848`, `Precision@10 = 0.844`, `NDCG@10 = 0.906`, `0` watched leakage, `0` mandatory violations, `0` duplicates, Median/P95 `1574 ms / 2708 ms`. |
| **Today's Picks for Your Taste** | **IMPLEMENTED BUT UNVERIFIED** | Upgraded [HomePersonalizedSection.tsx](file:///C:/CINNOIR/src/components/home/HomePersonalizedSection.tsx) (`cinnoir_todays_picks_v2` timezone-local daily cache, movie+TV mix, consecutive-day exclusion, favourite-signature invalidation, Refresh button). Signed-out guest view verified on production; signed-in midnight transition verified by logic inspection. |
| **Visible Live Ambient Background & CN Brand Identity** | **VERIFIED** | Restored visible crimson/steel/amber radial glow in [LazyLivingBackground.tsx](file:///C:/CINNOIR/src/components/layout/LazyLivingBackground.tsx); integrated Variation 1 Open Foot CN monogram across [CinnoirMonogram.tsx](file:///C:/CINNOIR/src/components/brand/CinnoirMonogram.tsx), [CinnoirWordmark.tsx](file:///C:/CINNOIR/src/components/brand/CinnoirWordmark.tsx), [Footer.tsx](file:///C:/CINNOIR/src/components/layout/Footer.tsx), [CinnoirLaunchSplash.tsx](file:///C:/CINNOIR/src/components/pwa/CinnoirLaunchSplash.tsx), favicons, `og-image.png`, PWA icons (`72–512` + maskable), `sw.js` (`cinnoir-static-v6`), and Android resources. Verified live on `https://cinnoir.vercel.app` (`1440x900` & `390x844`). |
| **News CSP Thumbnail Fix** | **VERIFIED (Code) / PENDING DEPLOY** | Added Deadline, Variety, WordPress CDN (`*.wp.com`), Collider, IndieWire, and THR domains to `img-src` in [next.config.ts](file:///C:/CINNOIR/next.config.ts) after live browser audit caught `/news` CSP blocks. |
| **Real-Inbox Email Delivery (Signup & Recovery)** | **BLOCKED / PARTIAL** | QA `POST /auth/v1/recover` returned `200 {}`; `example.invalid` rejected by Supabase email domain validation (`400`). Live Gmail/Outlook inbox confirmation link click-through remains unverified by automation. |
| **Two-Account Security, RLS & Migrations** | **VERIFIED** | Production migrations `20261208000001_atomic_letterboxd_import.sql` and `20261210000001_restrict_social_lookup_permissions.sql` applied and verified; `0` npm vulnerabilities; `0` secrets in 144 JS chunks; live QA two-account RLS, block, cross-account R/W/D, and RPC isolation passed. |
| **Native Android APK Build** | **BLOCKED** | `ANDROID_HOME` / Android SDK missing on build host. |

---

## 3. Performance Measurements Summary
- **QA Library Pagination (`pageSize=48&enrichMeta=false`, `n=5` per tier, `0` errors)**:
  - `400` rows: `627ms` median (`13,385ms` cold `next dev` compile P95)
  - `1,000` rows: `764ms` median (`2,628ms` P95)
  - `5,000` rows: `537ms` median (`763ms` P95)
- **QA Write Latencies**:
  - Concurrent Loki Season 1 + Season 2 ratings & reviews (4 writes): `1,584ms`
  - Rating save (`POST /api/user/ratings`, `n=3`): `1,751ms` median (`2,036ms` P95)
- **Live Production (`https://cinnoir.vercel.app`, guest `1440x900`)**:
  - `/` cold `2,473ms` / warm `485ms`; `/discover` cold `811ms` / warm `956ms` (category click API `5,476ms`); `/find-my-type` cold `516ms`; `/calendar` cold `1,401ms` / warm `437ms`; `/news` cold `502ms` / warm `455ms`; `/movie/550` cold `7,835ms` / warm `2,189ms`; `/tv/1396` cold `4,309ms` / warm `1,190ms`.

---

## 4. Rollback Instructions
- **Vercel Rollback:** In Vercel Dashboard (`team_hcp7rBsAVRDt20HwcsP2tQmd` / `prj_ruLrjsy7nzV7rgk7xZPX7Ku4Vp0n`), promote previous stable deployment `dpl_33BErSk7UADuFT3zhmndrg2QcSWN` (`06511ed`) or `dpl_GFRwV3Lrhe4imJGGWutuRLvqmhTn` (`7dc47dc`).
- **Database:** All applied production migrations are additive/non-destructive (`import_source` defaults `'manual'`, triggers preserve edited rows, `are_friends` revoked from public roles).
