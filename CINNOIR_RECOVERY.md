# CINNOIR recovery | 15 December 2026

## Bind the recovery preview to the isolated QA project

Vercel configuration inspection showed NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY existed for beta-audit and production only. The recommendations handler calls createClient before catalogue retrieval. Missing variables throw SupabaseConfigError there. Added both settings exclusively to recovery/dec15-discovery previews using CINNOIR QA's public client configuration. Retest after rebuild. Production settings untouched.

## Latest hosted result

Recovery commit 2153739eb83c331cc530dca9de03a51c7ddeefac is READY at https://cinnoir-adqsbuyxt-sahil-c92b.vercel.app. All five GitHub files matched the tested copies. TypeScript, lint on the four changed code files and both beta regression scripts passed. The preview served HTML for /taste-analysis and /find-my-type, but GET /api/media/recommendations?genres=Crime&avoided=Horror returned HTTP 503 for a guest. No live recommendations verified. The catch block covers both history and catalogue calls, so the message alone cannot identify the failed service. First check preview QA configuration and isolate the failed stage. Never bypass exclusion checks when history is unavailable. Production homepage returned CINNOIR content. No production changes.

Personal use of this candidate, closed beta, public launch and Android release are all NO-GO. Existing production remains unchanged. No production database operation is authorized by this report.

## Baseline and safeguards

- [x] Checked GitHub main and Vercel production bd27405, beta-audit and preview e1eb3e7. Local beta-audit dc48b95 started with 41 modified and three untracked files. Preserve them. Do not push the local tree over remote beta. Start integration from the remote recovery branch and compare outstanding work file by file.
- [x] Compared the changed sources against GitHub beta. No layout, navigation, styling, animation or dependency edits in this batch. No account or history writes. Free resources only. Never touch InsightLens. Production migrations require separate explicit approval.
- [x] Read the current and historical beta checklist. Historical passes are not evidence for the new candidate. Supabase listed both projects as healthy. QA SQL, table and advisor requests returned INVALID_ARGUMENT. Production migration listing ended with 20261105000014_fix_rls_recursion_and_table_grants. Check actual definitions before drawing conclusions about manually applied SQL.
- [x] TypeScript noEmit passed. ESLint passed for the three changed files. Source scan found 39 set-state-in-effect errors and one purity error across 25 files, plus 135 warnings. Re-run after repairs without relaxing rules.
- [x] Local tsx scripts passed for beta-phase2, beta-regressions, letterboxd-atomic, ai-providers, media-identity, library-profile-repair, multi-account-isolation, multi-account-security and watchlist-simplification. These checks do not establish hosted account isolation. The simulated 403 in phase 2 tests provider failure. Live taste-intelligence exited 2. Shell DNS for GitHub failed. Use connectors where possible.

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
