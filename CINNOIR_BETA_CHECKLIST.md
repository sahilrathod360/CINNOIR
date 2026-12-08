# CINNOIR 2.0 Beta Checklist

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
