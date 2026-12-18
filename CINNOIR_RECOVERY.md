# CINNOIR recovery | 15 December 2026

## Bind the recovery preview to the isolated QA project

Vercel configuration inspection showed NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY existed for beta-audit and production only. The recommendations handler calls createClient before catalogue retrieval. Missing variables throw SupabaseConfigError there. Added both settings exclusively to recovery/dec15-discovery previews using CINNOIR QA's public client configuration. Hosted recommendation retests passed after rebuild. Production settings remained untouched.

## Latest hosted result

Recovery code commit 7ced59bd54fcfb5ba1ff1c56cea53d6e3587dfff is READY at https://cinnoir-2gecftzm4-sahil-c92b.vercel.app. The exact preview served /noirtracker and live TMDB-backed recommendations with HTTP 200. A nonexistent public profile returned the expected HTTP 404 instead of a policy or function error. The earlier 25bcd22 build generated 69 routes. Guest requests to /api/user/tracker and /api/user/season-ratings returned HTTP 401 with private no-store headers.

The original recommendation HTTP 503 was caused by missing NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in recovery previews. The recommendations handler initialized Supabase before catalogue retrieval, so it failed before TMDB could run. Both public client settings were added only to recovery/dec15-discovery previews using the isolated CINNOIR QA project. Production settings were untouched. A hosted retest on the exact candidate returned HTTP 200 with source tmdb_live for Crime while avoiding Horror.

The candidate remains NO-GO for personal daily use, closed beta, public launch and Android release. Authenticated two-account workflows, database-backed tracker writes, full lint, interactive browser coverage, performance measurements, PWA recovery and Android device checks remain open. Existing production remains unchanged. No production database operation is authorized by this report.

## Baseline and safeguards

- [x] Checked GitHub main and Vercel production bd27405, beta-audit and preview e1eb3e7. Local beta-audit dc48b95 started with 41 modified and three untracked files. Preserve them. Do not push the local tree over remote beta. Start integration from the remote recovery branch and compare outstanding work file by file.
- [x] Compared the changed sources against GitHub beta. No layout, navigation, styling, animation or dependency edits in this batch. No account or history writes. Free resources only. Never touch InsightLens. Production migrations require separate explicit approval.
- [x] Read the current and historical beta checklist. Historical passes are not evidence for the new candidate. Supabase listed both projects as healthy. QA SQL, table and advisor requests returned INVALID_ARGUMENT. Production migration listing ended with 20261105000014_fix_rls_recursion_and_table_grants. Check actual definitions before drawing conclusions about manually applied SQL.
- [x] TypeScript noEmit passed. ESLint passed for the three changed files. Source scan found 39 set-state-in-effect errors and one purity error across 25 files, plus 135 warnings. Re-run after repairs without relaxing rules.
- [x] Local tsx scripts passed for beta-phase2, beta-regressions, letterboxd-atomic, ai-providers, media-identity, library-profile-repair and watchlist-simplification. The multi-account-isolation and multi-account-security scripts exited successfully after skipping because disposable authenticated accounts were unavailable. They are not passes. The simulated 403 in phase 2 tests provider failure. Live taste-intelligence exited 2. Shell DNS for GitHub failed. Use connectors where possible.

## Reproduced discovery failures and fixes

- [x] A detective request returned both a lower-rated procedural and a higher-rated inheritance story. After watching the procedural only the irrelevant story remained. Now only the procedural survives, then zero. Synthetic fixtures also exercise AND, OR, exclusions, missing synopsis placeholders, wrongful conviction, revenge and unrestricted crime searches. Five English topic families use synopsis text. Short descriptions can omit real matches and negation in complex sentences remains imperfect. Do not generalize this result to live relevance.
- [x] An IMDb-only Letterboxd fixture for Oldboy (2003) leaked through when the TMDB candidate lacked IMDb metadata. Require matching type, normalized title and year as fallback. The remake, TV and conflicting IMDb fixtures stay eligible. Identically named releases in the same year can still collide.
- [ ] Test live cold, sparse, extensive and opposing profiles against manually judged candidate sets. Record exact examples and false positives. Check negative intent, language, country, movie versus TV, season history, exclusions after sign-in and refresh across Find My Type, AI Chat, This or That, Taste DNA, Moods, homepage, similar titles, Search and Discover.

## Remaining acceptance checks

All unchecked rows lack fresh end-to-end evidence. Keep the original December 15 brief as scope. Record route, build SHA, fixture, action, expected and actual results on every pass.

- [ ] Reconnect isolated CINNOIR QA. Verify two disposable private inboxes, signup, confirmation, recovery, onboarding, persistence, switch and logout. Check RLS and RPC grants, private reads and writes, request validation, throttling, dependency audit, secrets and cache separation. Never use personal accounts.
- [ ] Compare migration definitions and indexes in QA. Review import and social lookup SQL before testing. Verify first import, replacement, rollback, concurrent requests, duplicates, manual edits, old activity, half stars, reviews and reactions. No destructive operations. Check account deletion migration prerequisites separately.
- [ ] Verify movie, TV, season, episode and person identity against original sources. Check posters, years, runtimes, language, cast, crew, ratings by provider, awards, Indian streaming, trailers and galleries. Audit synthetic episode fallbacks in tmdb.ts. Switch titles during slow requests.
- [ ] Test ratings, reviews, seasons, statistics, profile, watchlist, collections, NOIRTRACKER, friends, public profiles, notifications, calendar, news, Road to Doomsday and settings. Refresh and sign out/in after each permitted QA write.
- [ ] Compare landing, hero, footer and all routes at phone and desktop widths. Check keyboard, touch, scrolling, modals and filters. No new screenshots or benchmarks yet. Use matched browser/network settings on baseline and candidate, record cold/warm LCP, CLS, interaction latency, navigation, request counts and rerenders. Investigate duplicate requests, stale effects and loading timeouts.
- [ ] Verify PWA install, update, offline, network recovery and account cache isolation. Android requires a real build and device testing.
- [ ] Re-run full lint, typecheck, production build, integration tests and preview smoke on the exact release SHA. Do not merge or deploy until gates pass. Confirm deployment SHA and smoke after release. Retain known good deployment. For this isolated batch discard the branch or revert its commit. No database rollback needed. For a later release restore the prior verified compatible deployment and recheck guest and authenticated workflows.
- [ ] Maintain this ledger, record GitHub hashes, outstanding approvals and maintenance requirements. Recheck provider health, schema drift, cache isolation and recommendation regressions before each release. No quality percentages or live claims based on fixtures.

## Follow-up | metadata and Taste Analysis

- GitHub recovery/dec15-discovery at 438f46b built a READY Vercel preview. The Find My Type page returned its expected text. This is a smoke check only.
- A sparse provider record reproduced a 4/5 score with 500 votes. Removed those defaults, uniform themes, storytelling and subgenre labels, assumed English, invented season counts and 50-minute, 4.5-star episode defaults. Numeric zero marks unavailable in existing models. Check every display for zero-as-rating issues before release. A fixture preserves 7.6/10 as 3.8/5 and 56 votes, and 43 minutes for an episode with known duration.
- Taste Analysis previously clamped invented percentages between 72 and 98. Its badge now counts matched genres. Removed unsupported personality and pacing claims. Check live impact on sparse profiles. TMDB TV retrieval now uses profile genres where supported. Avoided genres are checked across shelves. Test cold, avoided and one-overlap fixtures in test-beta-phase2.
- Changed Taste Analysis requests to discard superseded results, scope responses by account and ratings, time out after 15 seconds and retry on demand. Exclusions now apply locally without sending the full library in the query string. Server history filtering remains. Verify real account transitions, very large histories, stale sessions and retry behavior in a browser.
- Verification commands are tsc --noEmit, ESLint on the changed files and tsx scripts/test-beta-phase2.mjs plus scripts/test-beta-regressions.mjs. Verify the new branch SHA and build independently. No release gate changed. Revert the metadata batch first, then 438f46b if both batches need to be withdrawn.


## Follow-up | 16 December 2026

### Discovery, history and account separation

- Recovery commits 7f5e8a3, ee71cc5, 7784cee and 2257569 restored the hosted recommendation path, added paged viewing-history exclusion, aligned AI Chat and Find My Type with account history, removed unsupported personal scores and stale request races, and kept browser caches separated by account generation.
- Hosted Crime while avoiding Horror returned six movies, six TV series and six hidden gems whose reported genres included Crime and excluded Horror. The same hosted route excluded tmdb-movie-278 and tmdb-tv-1396 when passed as watched identities. This is exact endpoint evidence for those fixtures. It does not prove broad recommendation quality.
- Hosted searches distinguished Oldboy 2003 from Oldboy 2013 and returned separate movie, TV, person and episode results. Oppenheimer, Severance, Christopher Nolan, Breaking Bad episode metadata, Shawshank runtime and India calendar responses were inspected. Wikidata award results were present for Oppenheimer, Nolan and Succession, but those records are partial source data and must not be presented as complete career totals.
- This or That now keeps movie and TV matchups type-consistent, avoids repeating the previous pair, and advances only after a signed-in vote is confirmed saved. Community ratings remain provider ratings. The UI no longer labels them as invented personal compatibility.

### NOIRTRACKER

- Reproduced a destructive read path in /noirtracker. Its GET response was replayed through trackShow, trackMovie, markSeasonWatched, toggleMovieReminder and setMovieWatched. Those store actions issue POST or DELETE requests for signed-in users, so opening the page could rewrite tracker rows and timestamps.
- Added hydrateTracker as a state-only replacement path. Empty server arrays now clear stale account state, episode identifiers are accepted only with valid season and episode numbers, and no S1E1 identity is invented for malformed rows.
- Corrected the season ratings client from seasonRatings to the API's actual ratings response. Tracker and season-rating SWR keys now include the signed-in viewer and are disabled for guests.
- Added a regression guard that rejects mutation action calls inside the tracker hydration effect, checks the response key and checks that hydration does not invent episode numbers.
- Vercel built commit 25bcd22 with the modified tracker page and store. Hosted guest boundaries behaved correctly. Authenticated tracker hydration and write persistence still require the two disposable QA accounts before this gate can close.

### Verification and constraints

- The exact candidate production build completed with 69 routes. Static source assertions confirmed the read-only hydration call, absence of mutation replay, correct ratings key and strict episode identity checks.
- The hosted candidate returned live TMDB-backed recommendations after the configuration repair. Private tracker APIs returned 401 to a guest and included private no-store cache protection.
- Visual browser navigation reached Vercel's protected-preview login boundary. No authenticated browser interaction, screenshots, layout comparison, performance benchmark or mobile touch result is claimed.
- Supabase reported the isolated QA project healthy, but SQL inspection requests repeatedly timed out. No database write, migration or schema claim was made.
- No personal account, personal history, production environment variable, production database, production deployment or InsightLens resource was changed.

### Open release gates

- [ ] Run signup, confirmation, recovery, onboarding, switch, logout and persistence with two private disposable inboxes in isolated CINNOIR QA.
- [ ] Run authenticated NOIRTRACKER episode, season, completed-status, rating, review and refresh workflows. Confirm no mutations occur on page load.
- [ ] Inspect QA RLS, RPC grants, migration definitions, indexes and advisor results after SQL access is stable.
- [ ] Run Letterboxd import replacement, rollback, duplicate, concurrent request and manual-edit preservation tests against disposable QA data.
- [ ] Complete full ESLint with zero errors, all integration scripts without skips, account isolation and dependency audit on the exact release SHA.
- [ ] Complete phone and desktop interaction testing, cold and warm performance measurements, PWA install and recovery, and Android build plus device testing.
- [ ] Judge cold, sparse, extensive and opposing recommendation profiles manually across every recommendation surface.

Production promotion remains held. The recovery branch is the rollback boundary. Revert 25bcd22, efcd7ea and 7b33f74 together to remove the NOIRTRACKER hydration batch. Earlier recovery commits remain independently revertible in reverse order.


## Follow-up | 17 December 2026

### QA database access and privilege audit

- Supabase SQL access recovered against isolated CINNOIR QA project vbtzrszprtuacatrvtvc. A read-only connection check completed at 17 December 2026 13:46 UTC. The project was ACTIVE_HEALTHY.
- The public schema contained 36 tables. Every listed table had RLS enabled and all row counts were zero. No personal account or history data was present.
- The migration ledger contained the five consolidated QA migrations from 10 December. The database also contained rate_limit_buckets and consume_rate_limit from newer work that was not present on recovery/dec15-discovery. Treat that as schema drift until its source and grants are reconciled.
- The security advisor found eight SECURITY DEFINER functions executable by anonymous users. Four were accidental exposure. create_social_notification and delete_own_account already authenticate internally but should not be guest-callable. handle_new_user and sync_season_review_likes_count are internal trigger functions and should not be PostgREST RPCs.
- Added 20261217000002_restrict_security_definer_execute.sql in commit 7ced59b. Applied only to CINNOIR QA. No table, policy or row was deleted or rewritten.
- Live privilege verification showed anon EXECUTE false for all four functions. Authenticated EXECUTE remained true only for create_social_notification and delete_own_account. handle_new_user remained available to supabase_auth_admin and service_role and stayed trigger-bound. sync_season_review_likes_count remained service-role accessible and trigger-bound.
- The security advisor count for anonymous SECURITY DEFINER exposure dropped from eight to four. Three remaining functions are public-profile RLS helpers. They return false without a viewer identity and must remain callable by anonymous profile queries under the current policy design. The fourth is consume_rate_limit, which accepts caller-supplied bucket keys. It belongs to newer schema drift and remains an unresolved security gate.
- A read-only production comparison found consume_rate_limit executable by anon and authenticated roles, and internal sync_season_review_likes_count executable by both roles. Production also exposes the event-trigger function rls_auto_enable to anon and authenticated roles. The two trigger functions cannot perform their intended work outside trigger context, but they should still be removed from the API surface. No production grant was changed.
- Performance advisors found three foreign keys without covering indexes, eleven auth RLS initialization-plan findings and multiple permissive-policy warnings. Unused-index warnings are not meaningful yet because every QA table is empty. No index was removed.
- The exact 7ced59b preview returned HTTP 200 for NOIRTRACKER and live Crime recommendations avoiding Horror. A missing public profile returned HTTP 404, confirming anonymous policy helpers still executed after the grant repair.

### Current decisions

Personal daily use remains NO-GO because authenticated persistence and completion flows are unverified. Closed beta remains NO-GO until disposable two-account testing, secure durable rate limiting, full lint and browser interaction gates pass. Public and Android releases remain NO-GO. Production was not changed, migrated or redeployed during this recovery step.

### Remaining database gates

- [x] Reconciled rate limiting on the recovery branch and isolated QA with an authenticated-only, account-bound RPC using fixed policies. Production still exposes the older caller-controlled RPC and requires a separately approved migration before any promotion.
- [ ] Prepare a separately approved production migration that revokes API execution from sync_season_review_likes_count and rls_auto_enable. Do not apply it during recovery while production changes are prohibited.
- [ ] Add covering indexes for ai_messages.user_id, user_season_review_comments.user_id and user_season_review_likes.user_id after comparing query plans and source migrations.
- [ ] Review the eleven auth RLS initialization-plan findings and the overlapping permissive policies against intended public-profile behavior.
- [ ] Test create_social_notification and delete_own_account with disposable authenticated QA accounts. Do not use personal accounts or delete any existing user.
- [ ] Verify signup still fires handle_new_user and season-like changes still fire sync_season_review_likes_count when private disposable inboxes are available.

Rollback for this database-only batch is a grant reversal on the four named functions. No data rollback is required. Keep the restrictive grants unless a verified authenticated workflow proves an intended caller was omitted.


## Follow-up | 18 December 2026

### Account-bound distributed rate limiting

- Re-read AGENTS.md, this ledger and the original 15 December brief before changing code. The Windows `C:\CINNOIR` worktree was not mounted, so no local file was compared, modified or overwritten.
- Confirmed the implementation on the divergent main-line commit 09a7217 granted `anon` and `authenticated` direct access to `consume_rate_limit(p_key, p_max, p_window_ms)`. A caller could choose a fresh key and arbitrary limit, bypassing the intended policy. It was not copied unchanged.
- Added `20261218000001_secure_rate_limit_rpc.sql` and application wiring in recovery commit 46e8bbb. `consume_user_rate_limit(p_scope)` accepts only `ai-chat` and `find-my-type`, fixes their policies at 20/minute and 30/minute, derives the bucket from `auth.uid()`, and is executable only by `authenticated` and `service_role`. Guest requests retain the process-local burst shield; no privileged guest RPC remains.
- Applied the exact migration only to isolated CINNOIR QA. The old caller-controlled function now reports EXECUTE false for both `anon` and `authenticated`. The replacement reports false for `anon` and true for `authenticated`.
- A synthetic authenticated QA identity exercised 21 atomic calls: calls 1–20 were allowed and call 21 was blocked with a 60-second retry. The synthetic bucket is expired and eligible for the migration's bounded cleanup; it contains no real account or viewing data.
- The post-migration security advisor reports three anonymous SECURITY DEFINER functions, down from four. They are the previously documented public-profile RLS helpers. It also reports the new function under the authenticated SECURITY DEFINER advisory; this exposure is intentional and constrained by `auth.uid()` plus the fixed scope allow-list.
- Vercel built exact commit 46e8bbb as READY at https://cinnoir-odflvk8sc-sahil-c92b.vercel.app. On that deployment, live TMDB recommendations returned HTTP 200, NOIRTRACKER rendered with HTTP 200, and a nonexistent public profile returned the expected HTTP 404.
- A fresh read-only production check found the old `consume_rate_limit` still executable by both `anon` and `authenticated`, while `consume_user_rate_limit` does not exist. No production grant, migration, environment, deployment, account or history was changed in this run.

### Release impact

The recovery/QA rate-limiting design gate is closed, but the production security gate remains open. A production migration is not authorized and was not attempted. Authenticated browser workflows, disposable two-account isolation, Letterboxd mutation tests, full lint/integration coverage, performance measurements, PWA recovery and Android device verification remain required. Personal use, closed beta, public launch and Android therefore remain NO-GO.
