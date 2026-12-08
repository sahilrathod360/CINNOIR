# CINNOIR 2.0 beta audit report

Audit date December 8, 2026. Baseline `bd27405` matched local `origin/main` and the GitHub main commit independently. Production was reachable in the browser. Its deployed commit was unverified.

## Verified and blocked

| Check | Outcome |
| --- | --- |
| Production guest browser | Verified five checks covering populated homepage, guest Find My Type movies, switching to TV, opening Breaking Bad, and selecting Season 2. |
| `scripts/test-media-identity.mjs` | Passed baseline identity assertions and eight added structured-history assertions. |
| `scripts/test-beta-regressions.mjs` | Passed fixture assertions for favourite-only items, real rating preservation, typed exclusion and PWA worker behaviour. |
| `npm run test:library-profile` and `npm run test:ai` | Passed fixture suites. The AI test used provider mocks. |
| `scripts/test-watchlist-simplification.mjs` | Passed 10 checks. Storage was unavailable in Node, so cross-session persistence remains untested. |
| `scripts/test-this-or-that.mjs` | Category check passed. Live acceptance failed with 0 of 100 required matchups. |
| `scripts/test-taste-intelligence.mjs` | Nine checks passed before live TMDB DNS failed. No production imports performed. |
| `scripts/test-rebuild-regressions.mjs` | Three checks passed. Mood returned no results and the suite aborted. |
| `scripts/test-recommendation-quality.mjs` | Failed at the first Korean thriller assertion after TMDB DNS errors. Representative top-ten ranking and leakage evaluation remains incomplete. |
| `npm run lint` | Baseline failed with 111 errors and 152 warnings. |
| Isolated TypeScript, targeted ESLint and `git diff --check` | Passed after the fixes. |
| `npm run build` | Baseline compiled and type-checked, then hit an EPERM error prerendering Terms. Isolated build failed at external Google Fonts retrieval. |
| Live DB and release gates | Blocked for two-account verification, schema and index inspection, signup through session switching, and import rollback. Migration files were inspected by inventory only. |

Five automated script suites passed end-to-end and four exited with failures or blockers. The five guest browser checks passed. The checklist records skipped or partially exercised feature groups. This is a suite count because the existing scripts mix independent assertions, grouped checks and live requests.

Commands for the isolated checkout, which resolves tooling from the parent repository:

```powershell
node ..\node_modules\typescript\bin\tsc --noEmit --incremental false
node ..\node_modules\next\dist\bin\next build --webpack
node ..\node_modules\tsx\dist\cli.mjs scripts/test-media-identity.mjs
node ..\node_modules\tsx\dist\cli.mjs scripts/test-beta-regressions.mjs
node ..\node_modules\tsx\dist\cli.mjs scripts/test-watchlist-simplification.mjs
node ..\node_modules\tsx\dist\cli.mjs scripts/test-this-or-that.mjs
node ..\node_modules\tsx\dist\cli.mjs scripts/test-taste-intelligence.mjs
node ..\node_modules\tsx\dist\cli.mjs scripts/test-rebuild-regressions.mjs
node ..\node_modules\tsx\dist\cli.mjs scripts/test-recommendation-quality.mjs
git diff --check
```

Guest TV examples included Criminal Minds, The Rookie and Breaking Bad. The site attributed these to an acclaimed catalogue fallback. These examples verify the guest flow. Personalised relevance, account-specific watched exclusion, strict filters and subjective top-ten ratings are still open.

The shell DNS failures blocked matching before/after catalogue and awards timings. No measured improvement to LCP, CLS, INP, poster loading or awards latency is claimed. Existing source already uses both client-side and server-side catalog paths. The audit did not establish client-first coverage across every page.

## Changes

- Find My Type now carries media type through watched-title matching. Raw IDs without a recognised TMDB shape cannot contribute a numeric identity by accident.
- The shared taste loader retains favourite evidence without generating a watched flag or five-star rating. Typed season anchors resolve titles against TV entries.
- The service worker uses its own versioned static cache for lookups and activation cleanup. The fixture confirms public offline fallback and private-route bypass.

Code changes are in `public/sw.js`, `src/app/api/media/find-my-type/route.ts`, `src/lib/supabase/userTasteContext.ts`, `src/services/canonicalMedia.ts` and `src/services/watchedExclusion.ts`. Regression coverage is in `scripts/test-media-identity.mjs` and `scripts/test-beta-regressions.mjs`.

## Release decisions

| Target | Decision |
| --- | --- |
| Existing production for personal use | **GO for the guest paths checked.** Authenticated personal flows still need verification. |
| Closed beta with real users | **NO-GO.** Build, two-account privacy, auth, and data-integrity gates remain open. |
| Public launch | **NO-GO.** Closed-beta gates and provider licensing review remain open. |
| Android release | **NO-GO.** Thin Capacitor launcher serves a bundled shell that targets the hosted site. No SDK or APK was found in the checked paths. |

Android setup requires JDK 21, an Android SDK with API 37, SDK tools/build tools and platform-tools, and a configured SDK path using `ANDROID_HOME` or `android/local.properties`. Resolve the Gradle dependencies, run `npx cap sync android`, then run `.\gradlew.bat assembleDebug` in `android`. Verify the resulting APK on a device or emulator before considering signing or distribution.

The production deployment was left in place. No migrations were applied, no real-user data was written, and no beta changes were pushed. The parent of the beta commit is the source rollback point. If the beta is deployed later and needs reverting, redeploy the last known-good Vercel deployment or revert the beta commit on the deployment branch. Confirm the active Vercel deployment before choosing a rollback target.
