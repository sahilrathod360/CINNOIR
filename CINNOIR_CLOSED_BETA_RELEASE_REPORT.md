# CINNOIR — Closed Beta Release Report

**Date:** December 17, 2026  
**Production URL:** `https://cinnoir.vercel.app`  
**Production Supabase:** `eqskfubuvwhctyojkcru` (`ap-south-1`, Postgres 17)  
**QA Supabase:** `vbtzrszprtuacatrvtvc` (`ap-south-1`, Postgres 17)  

---

## Final Closed Beta Decision

**CLOSED BETA: CONDITIONAL NO-GO (1 External Verification Blocker — Gate 3)**

- **Engineering, Data Integrity, Privacy & Core UX:** All critical code and browser workflows pass (`0` unresolved P0/P1 code defects).
- **Single Remaining Release Blocker (Gate 3):** Real-inbox signup verification email delivery and password-recovery link click-through have **not** been verified via an external private inbox (Gmail/Outlook) because automated tests cannot access a live external inbox (`example.invalid` is rejected `400` by Supabase signup email domain validation).
- **Once the owner verifies one real-email signup + password reset on `https://cinnoir.vercel.app`** (and optionally approves `20261217000001_distributed_rate_limit.sql` for cross-instance rate limiting), CINNOIR is ready for **5–10 invited closed-beta testers**.

---

## Workstream Status Summary

| Workstream | Status | Key Implementation & Changed Files | Actual Test Evidence | Remaining Limitations |
|---|---|---|---|---|
| **1. Deep Personalised Recommendation Intelligence** | **VERIFIED** | Full taste ingestion (`enrichMetadataLimit: 12`, rotated anchors, review/synopsis theme extraction), negative preferences, eliminated `"Favourite #111"` & generic `"Recommended because you loved"` explanations ([findMyTypeEngine.ts](file:///C:/CINNOIR/src/services/findMyTypeEngine.ts), [find-my-type/route.ts](file:///C:/CINNOIR/src/app/api/media/find-my-type/route.ts)). | `eval-recommendations-100.mjs`: `91/100` non-empty, `P@5 = 0.848`, `P@10 = 0.844`, `NDCG@10 = 0.906`, `0` watched leaks. `eval-independent-recs.mjs` (100 curated cases, provisional): `P@5 = 1.000`, `P@10 = 0.994`, `0` watched leaks, `6/1000` explain/constraint fails. | Human owner evaluation on full 400+ title taste remains subjective; `eval-independent-recs.mjs` is provisional. |
| **2. Today's Picks** | **IMPLEMENTED BUT UNVERIFIED** (midnight UI) / **VERIFIED** (timezone logic) | Daily timezone-local cache (`cinnoir_todays_picks_v2`), movie+TV mix, consecutive-day exclusion, favourite-signature invalidation, Refresh button ([HomePersonalizedSection.tsx](file:///C:/CINNOIR/src/components/home/HomePersonalizedSection.tsx)). | `Asia/Kolkata` midnight flip (`2026-12-17` -> `2026-12-18`) verified; guest UI verified on `https://cinnoir.vercel.app`. | Live signed-in multi-day browser observation deferred to invited beta. |
| **3. Natural-Language Search & Mood Filters** | **VERIFIED** | `MOOD_SEMANTIC_SPECS` ([mediaFilters.ts](file:///C:/CINNOIR/src/services/mediaFilters.ts)), backend `mood` wiring ([find-my-type/page.tsx](file:///C:/CINNOIR/src/app/find-my-type/page.tsx)), unsupported explicit query `0`-result empty state. | Live `https://cinnoir.vercel.app/find-my-type`: `Intimate Drama` returned `20` titles (`0` Action/War/Sci-Fi leaks); `"Movies with explicit sex scenes"` returned `0` fallback cards. `test:ai-live`: **Gemini PASS**, **Groq PASS**. | Complex subjective plot nuances without TMDB synopsis/keyword evidence may return fewer matches. |
| **4. Authenticated NOIRTRACKER** | **VERIFIED** | `CompletionDialog` ([CompletionDialog.tsx](file:///C:/CINNOIR/src/components/noirtracker/CompletionDialog.tsx)), ongoing-series protection ([noirtracker/page.tsx](file:///C:/CINNOIR/src/app/noirtracker/page.tsx)), Zustand/SWR sync ([useCinnoirStore.ts](file:///C:/CINNOIR/src/store/useCinnoirStore.ts)). | Authenticated QA browser E2E (`4f30a0c2`): tracked Fight Club -> `CompletionDialog` (`4.5` + review) -> saved & closed in **`1730ms`** -> persisted `Mark Unwatched` after reload. | Completed 1999 movie stays under `Release Countdowns` (`Show All Tracked`) rather than `Completed & Paused` tab. |
| **5. Season-Specific Profile Display** | **VERIFIED** | Fixed `seasonRatingsData?.ratings ?? seasonRatingsData?.seasonRatings ?? []`, show title resolution, and per-season Delete buttons in [ProfileClient.tsx](file:///C:/CINNOIR/src/app/profile/[username]/ProfileClient.tsx). | Authenticated QA browser E2E (`4f30a0c2`): Breaking Bad S1 (`1.0/5` + Review A), S2 (`4.0/5` + Review B), S3 (`2.5/5` + Review C) rendered independently; deleted S2 -> reloaded -> S1 & S3 intact. | Season ratings are intentionally kept separate from series ratings. |
| **6. Real Authentication Email Delivery** | **BLOCKED** | Signup/recovery endpoints intact. | QA `POST /auth/v1/recover` returned `200 {}`; `example.invalid` rejected `400` by Supabase email validation. | Requires manual real-inbox (Gmail/Outlook) confirmation & reset link test by owner. |
| **7. Production Mobile & API Performance** | **VERIFIED** | Library `pageSize=48&enrichMeta=false` ([ProfileLibraryTab.tsx](file:///C:/CINNOIR/src/components/profile/ProfileLibraryTab.tsx)), `CompletionDialog` parallel save (`10s` timeout). | QA 5,000-row Library pagination: **`537ms` median / `763ms` P95** (`0` errors); `rating_save`: `1751ms` median; production `/` warm `485ms` (cold `/movie/550` `7835ms`, `/discover` category `5476ms`). | Cold SSR/category TMDB misses remain `5–7.8s` on first uncached hit. |
| **8. Distributed Rate Limiting** | **VERIFIED (QA) / PENDING PROD APPROVAL** | Added `consume_rate_limit` migration ([20261217000001_distributed_rate_limit.sql](file:///C:/CINNOIR/supabase/migrations/20261217000001_distributed_rate_limit.sql)) & `checkDurableRateLimit` ([rateLimit.ts](file:///C:/CINNOIR/src/lib/rateLimit.ts)) wired into AI Chat & Find My Type. | Verified atomically on `CINNOIR QA` (`vbtzrszprtuacatrvtvc`): calls 1–2 allowed, call 3 blocked (`retry_after_sec: 60`). | Production uses process-local fallback until owner approves applying `20261217000001` to `eqskfubuvwhctyojkcru`. |
| **9. Content Security Policy** | **VERIFIED** | Added `upgrade-insecure-requests`, `/news` thumbnail domains (`deadline.com`, `variety.com`, `*.wp.com`, `*.colliderimages.com`), and `images.unsplash.com` to `img-src` in [next.config.ts](file:///C:/CINNOIR/next.config.ts). | Live `/news` CSP headers verified; `test-security-hardening.mjs` passed (`0` secrets in 144 chunks). | `'unsafe-inline'` / `'unsafe-eval'` retained for Next.js static/ISR compatibility (per-request nonces would disable static caching). |
| **10. Real-User Performance Monitoring** | **VERIFIED** | Privacy-safe `WebVitalsReporter` ([WebVitalsReporter.tsx](file:///C:/CINNOIR/src/components/shared/WebVitalsReporter.tsx)) -> `/api/diagnostics/vitals` ([vitals/route.ts](file:///C:/CINNOIR/src/app/api/diagnostics/vitals/route.ts)) collecting normalized route + `LCP/INP/CLS/FCP/TTFB` only. | Build & TypeScript verified; zero PII/tokens/queries collected. | Aggregated telemetry requires real beta traffic; ring buffer is per-instance in-memory. |
| **11. Closed Beta Feedback** | **VERIFIED** | Added [BetaFeedbackButton.tsx](file:///C:/CINNOIR/src/components/shared/BetaFeedbackButton.tsx) in [Footer.tsx](file:///C:/CINNOIR/src/components/layout/Footer.tsx) -> `POST /api/feedback` ([feedback/route.ts](file:///C:/CINNOIR/src/app/api/feedback/route.ts)) + updated [CINNOIR_BETA_TESTER_GUIDE.md](file:///C:/CINNOIR/CINNOIR_BETA_TESTER_GUIDE.md). | Authenticated QA browser E2E (`4f30a0c2`) submitted bug report and received `FB-MXR2LQ2M`. | Unauthenticated submissions log to Vercel runtime logs; authenticated submissions also log to `system_audit_logs`. |

---

## Rollback & Migration Notes
- **Vercel Rollback:** Promote any `READY` `isRollbackCandidate` deployment in Vercel (`team_hcp7rBsAVRDt20HwcsP2tQmd` / `prj_ruLrjsy7nzV7rgk7xZPX7Ku4Vp0n`).
- **Pending Optional Production Migration:** `supabase/migrations/20261217000001_distributed_rate_limit.sql` (tested on QA; awaiting separate owner approval before applying to `eqskfubuvwhctyojkcru`).
