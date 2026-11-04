# CINNOIR Test Report

**Date:** November 4, 2026

| Area | Test | Result |
|---|---|---|
| Discover | Popular movies endpoint returns only `movie` records | PASS |
| Discover | Popular TV endpoint returns only `tv` records | PASS |
| Discover | Upcoming and popular movie IDs differ | PASS |
| Discover | Hidden gems applies vote-count and vote-average rules | PASS |
| Discover | Browser category switch changes rendered cards | PASS |
| Tracker | Live TMDB search returns title, year, type, and poster/placeholder | PASS |
| Tracker | Add live movie immediately appears in countdowns | PASS |
| Tracker | Added movie survives browser reload | PASS |
| Tracker | Duplicate records display as already tracked | PASS |
| Profile | Separate movie/TV favourite controls and five-item cap render | PASS |
| Background | WebGL canvas exists in browser | PASS |
| Background | Canvas is visible behind content with particles | PASS |
| Build | `npm run build` | PASS |
| Lint | Modified-file ESLint run | BLOCKED by pre-existing tracker/profile warnings/errors; no new background error |

## Manual browser evidence

- `http://localhost:3000/discover` rendered live TMDB cards and a visible canvas.
- `http://localhost:3000/noirtracker` searched and added “Inception”, then retained it after reload.
- `http://localhost:3000/profile` displayed the new “MY CINEMATIC FAVOURITES” section and edit controls.

## Remaining verification

Automated browser tests for TV season-detail hydration, watched episode progression, five-item drag reordering, and mobile performance are not yet present.
