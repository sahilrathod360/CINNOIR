# CINNOIR known issues

| Severity | Issue | Status |
| --- | --- | --- |
| P1 | Find My Type treated typed movie/TV viewing history as untyped in one exclusion path. It could hide an unwatched title with the same numeric ID. | Fixed in beta code. Regressions passed for typed imported history and legacy IDs. |
| P1 | Taste context treated profile favourites as watched and assigned a five-star rating without user input. | Fixed in beta code. Regression preserves a genuine rating and leaves a favourite-only title unrated and unwatched. |
| P1 | Other consumers still compare movie and TV TMDB IDs using shared numeric sets. Source examples are AI Chat, Road to Doomsday and watchlist rules. | Open. Verify each workflow with paired same-number titles before changing these independent paths. |
| P1 | Account isolation, production RLS and import rollback are release gates without live verification. | Blocked pending two disposable accounts and a reachable Supabase environment. No data or schema changes made. |
| P2 | Worker cleanup removed unrelated origin cache names and immutable-asset lookup could read obsolete caches. | Fixed in beta code. Worker unit check passed. Browser migration remains pending. |
| P2 | Find My Type can fall back to client history when server history fails. Taste context also has a one-minute cache. | Open. Immediate watched exclusion after mutations or during a provider outage requires end-to-end verification. |
| P2 | Live This or That test produced zero samples and the mood suite aborted on an empty catalogue. | Open. Retry with provider connectivity and distinguish empty response from provider outage in the test harness. |
| P2 | Google Fonts build fetch and TMDB/Supabase integration cannot be verified from this shell. | Blocked by network access. Baseline prerender also hit a local filesystem permission error. |
| P2 | Repository-wide lint found 111 errors and 152 warnings on the baseline. | Open. The changed source and test files were checked separately. |
| P2 | Poster and awards latency, responsive layouts, hydration, offline app installation and native Android behaviour lack comparative measurements. | Open. |

No P0 finding was established by the checks run. Security and privacy readiness remain unverified.
