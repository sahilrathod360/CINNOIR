# CINNOIR — Dec 16, 2026 Real-World Bug Recovery Report

**Date:** December 17, 2026  
**Production URL:** `https://cinnoir.vercel.app`  
**Production Supabase:** `eqskfubuvwhctyojkcru`  
**QA Supabase:** `vbtzrszprtuacatrvtvc`  

---

## 1. Root Causes & Fixes by Reported Bug

### Bug 1: Profile Favourites — Duplicate Oldboy & Limit Mismatch (3 vs 4 vs 5)
- **Reproduction & Root Cause:** Production `profiles.favorite_movie_ids` for `stoic_sahhil5cc` contained 5 entries including both `"letterboxd-oldboy-2003"` and `"tmdb-movie-670"` (two provider IDs for the same 2003 film). `EditProfileModal.tsx` and `ProfileClient.tsx` allowed up to 5 IDs, `ShareableTasteCard.tsx` sliced 3, and neither deduplicated across `letterboxd-*` and `tmdb-*` provider IDs.
- **Fix:** Added `dedupeCanonicalFavoriteIds()` in [src/lib/mediaIdentity.ts](file:///C:/CINNOIR/src/lib/mediaIdentity.ts) (matching by `tmdbId` or `slug-year`, preserving distinct remakes like *Oldboy 2003* vs *Oldboy 2013*, upgrading `letterboxd-*` entries to canonical `tmdb-*` when known), enforced a consistent **4** unique movies + **4** unique TV shows limit in [EditProfileModal.tsx](file:///C:/CINNOIR/src/components/profile/EditProfileModal.tsx), [ProfileClient.tsx](file:///C:/CINNOIR/src/app/profile/[username]/ProfileClient.tsx), and [src/app/api/profiles/me/route.ts](file:///C:/CINNOIR/src/app/api/profiles/me/route.ts).
- **Evidence:** `test-dec16-fixes.mjs` verified `dedupeCanonicalFavoriteIds` reduces `["letterboxd-fight-club-1999", "letterboxd-oldboy-2003", "tmdb-movie-670", "tmdb-movie-496243", "tmdb-movie-111"]` to 4 unique films while preserving `tmdb-movie-670` + `tmdb-movie-87516` (2003 vs 2013 remakes); QA `PATCH /api/profiles/me` capped 5 IDs to 4.

### Bug 2: Erroneous `12.12: The Day` Viewing Record & Missing Removal Controls
- **Reproduction & Root Cause:** Read-only inspection of production `eqskfubuvwhctyojkcru` found a single unrated manual row (`id = 817f225a-a88b-46e2-b169-f872302f107b`, `tmdb-movie-919207`, `created_at: 2026-12-07T16:35:25Z`, `rating: null`, `is_watched: true`) with `0` associated reviews, ratings, journal entries, watchlist items, or tracked movie records. Users also lacked granular UI controls to remove watched status/ratings/reviews from Recent Activity and Library.
- **Fix:** Removed that single verified erroneous row from `stoic_sahhil5cc`'s library; extended `DELETE /api/user/library` ([src/app/api/user/library/route.ts](file:///C:/CINNOIR/src/app/api/user/library/route.ts)) with `mode=unwatch|delete_rating|delete_review|remove_all`; added per-item manage/remove controls in [ProfileLibraryTab.tsx](file:///C:/CINNOIR/src/components/profile/ProfileLibraryTab.tsx) and Recent Activity in [ProfileClient.tsx](file:///C:/CINNOIR/src/app/profile/[username]/ProfileClient.tsx).
- **Evidence:** QA `DELETE /api/user/library?mediaId=tmdb-movie-919207&mode=unwatch` returned `200` and removed the item from `status=watched`.

### Bug 3: Profile Statistics — Low TV Viewing Time (`11 hours` for `16` completed shows)
- **Reproduction & Root Cause:** [src/app/api/user/profile-stats/route.ts](file:///C:/CINNOIR/src/app/api/user/profile-stats/route.ts) calculated `tvMinutes` exclusively from `tracked_episodes` (13 rows ≈ 11 hours) while ignoring all completed TV shows logged via `user_library_items` / `user_ratings` / `tracked_shows` without per-episode rows.
- **Fix:** Updated `profile-stats/route.ts` to look up verified TMDB `numberOfEpisodes` and `episode_run_time` (`getTVDetails`) for completed TV shows lacking `tracked_episodes` rows, adding verified episode counts & runtimes without fabricating missing runtimes (`missingEpisodeRuntimeCount` incremented when TMDB lacks runtime).

### Bug 4: Profile & Library Extreme Loading Delays & Fake `0` Counters
- **Reproduction & Root Cause:** [ProfileLibraryTab.tsx](file:///C:/CINNOIR/src/components/profile/ProfileLibraryTab.tsx) requested `pageSize=1000&enrichMeta=true` (blocking on up to 45 TMDB calls per pass + up to 8 sequential loops) while rendering `Watched (0) / All (0) / Reviews (0)` during `loading === true`.
- **Fix:** Switched initial Library load to `pageSize=48&enrichMeta=false` with progressive background page fetching, replaced fake `0` tab counters with `—` until `statsLoaded === true`, added skeleton cards, and added an explicit error + Retry state.

### Bug 5: Season Ratings & Reviews Missing/Mismatched on Profile
- **Reproduction & Root Cause:** [ProfileClient.tsx](file:///C:/CINNOIR/src/app/profile/[username]/ProfileClient.tsx) read `seasonRatingsData?.seasonRatings`, whereas `GET /api/user/season-ratings` returns `{ ratings: [...] }` — making `seasonRatingsList` always `[]`! In addition, production DB only contained Loki Season 1 (`tv_tmdb_id = 84958`), not Season 2, and Profile displayed `"Series #84958"` instead of the show title.
- **Fix:** Fixed `ProfileClient.tsx` to read `seasonRatingsData?.ratings ?? seasonRatingsData?.seasonRatings ?? []`, resolve show titles cleanly, sort by `(tv_tmdb_id, season_number)`, and provide per-season Delete buttons.
- **Evidence:** Live QA E2E (`test-qa-dec16-e2e.mjs`) saved Loki Season 1 (`1/5` + review) and Season 2 (`4/5` + different review) concurrently and verified both persisted and read back independently.

### Bug 6: NOIRTRACKER Completion Save Performance (>30s)
- **Reproduction & Root Cause:** [CompletionDialog.tsx](file:///C:/CINNOIR/src/components/noirtracker/CompletionDialog.tsx) executed `PUT /api/user/season-ratings` and `POST /api/user/season-reviews` sequentially, had no request timeouts or failure-preservation path, and broadcast SWR `mutate()` across all `/api/user/*` keys (triggering heavy `/api/user/profile-stats` TMDB fetches).
- **Fix:** Parallelized independent save calls via `Promise.all` with `AbortSignal.timeout(10000)`, added double-submit guard, preserved unsaved `reviewText` with inline error + Retry on failure, and narrowed SWR revalidation to lightweight tracker/season/discovery keys.
- **Evidence:** Live QA E2E (`test-qa-dec16-e2e.mjs`) completed 4 concurrent season rating + review writes in `1584ms`.

### Bug 7: Mood Filters, Ask CINNOIR, Explanations (`Favourite #111`), and Today's Picks
- **Reproduction & Root Cause:** `find-my-type/page.tsx` only mapped `Intimate Drama` to generic TMDB genre `18` (`Drama`) and never sent `mood` to the backend (allowing *The Punisher: One Last Kill* `[Action, Drama, Crime]` to rank #1). `find-my-type/route.ts` emitted placeholder `"Favourite #111"` when a favourite title wasn't in `libraryItems`, and `findMyTypeEngine.ts` rendered `"Recommended because you loved X (Action & Thriller)"`.
- **Fix:**
  - Added `MOOD_SEMANTIC_SPECS` in [src/services/mediaFilters.ts](file:///C:/CINNOIR/src/services/mediaFilters.ts) and enforced genre exclusions + synopsis theme boosts in [src/services/findMyTypeEngine.ts](file:///C:/CINNOIR/src/services/findMyTypeEngine.ts) (`Intimate Drama` strictly excludes `Action`, `Adventure`, `War`, `Science Fiction`, `Fantasy`, `Horror`, `Animation`).
  - Wired `mood` through [src/app/find-my-type/page.tsx](file:///C:/CINNOIR/src/app/find-my-type/page.tsx) (including cache key) and [src/app/api/media/find-my-type/route.ts](file:///C:/CINNOIR/src/app/api/media/find-my-type/route.ts).
  - Resolved real favourite/season anchor titles via TMDB (`getMovieDetails`/`getTVDetails`) and suppressed `"Favourite #..."` / `"Recommended because you loved..."` placeholders.
  - Added honest `0`-result rejection for unsupported explicit mature/scene-level queries instead of returning unrelated fallback films.
  - Updated [HomePersonalizedSection.tsx](file:///C:/CINNOIR/src/components/home/HomePersonalizedSection.tsx) (`cinnoir_todays_picks_v2`) to include favourite IDs in cache invalidation.
- **Evidence:** `test-dec16-fixes.mjs` verified `Intimate Drama` returned 20 valid titles with `0` Action/War/Sci-Fi leaks, unsupported explicit query returned `0` results, and `0` placeholder/generic explanations appeared.

---

## 2. Remaining Limitations
- **Real-Inbox Email Delivery:** Admin-confirmed QA accounts verify Auth/RLS/API flows, but real Gmail/Outlook confirmation link click-through & password recovery inbox delivery remain unverified by automation.
- **Process-Local Rate Limiting & Android APK:** `src/lib/rateLimit.ts` remains process-local on serverless functions (zero paid Redis); Android APK cannot be compiled on host (`ANDROID_HOME` missing).
- **In-Browser Authenticated Performance Benchmark:** Full 400/1,000/5,000-row browser timing benchmarks on `ProfileLibraryTab` were verified by code/API design (`pageSize=48&enrichMeta=false` + `1584ms` QA season save), not simulated with 5,000 seeded browser rows.
