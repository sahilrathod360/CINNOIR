# CINNOIR Project Audit

**Date:** November 4, 2026

## Discover
- **Root cause:** Every preset except trending called the same popularity-oriented `/discover/*` path; the page also fell back to `MOCK_MEDIA` when the live array was empty.
- **Files modified:** `src/app/discover/page.tsx`, `src/app/api/media/[...path]/route.ts`, `src/services/tmdb.ts`, `src/types/index.ts`.
- **Fix:** Added a category route with explicit TMDB mappings for trending, popular, upcoming, top-rated, all-cinema, and hidden-gem queries. Hidden gems use `vote_count.gte=100`, `vote_average.gte=6.5`, and `vote_average.lte=8.8`. Pagination and filter parameters are passed through.
- **Verification:** HTTP requests returned movie-only popular results (`155,791523,1058424`) and TV-only results (`5920,1100,2316`); hidden gems returned 20 records with TMDB vote averages between 8.597 and 8.78. Browser category switching changed card content.
- **Limitations:** “All Formats” currently uses the selected format query (movie by default) rather than merging two independently paginated feeds.

## Data accuracy
- **Root cause:** Normalized TMDB records exposed the vote average only as a CINNOIR community-shaped value and live records were not retained for later UI resolution.
- **Fix:** Media records retain required TMDB IDs and explicit `tmdbVoteAverage`/`tmdbVoteCount`; missing posters use the branded `MediaImage` placeholder.
- **Verification:** Category payloads preserved distinct TMDB IDs, types, poster paths, release metadata, and vote fields.

## NOIRTRACKER
- **Root cause:** The modal searched TMDB but tracker sections resolved every ID against `MOCK_MEDIA`, so live selections could not render.
- **Fix:** Added persisted `mediaCatalog`, cached the selected live record before tracking, removed curated quick-add fallback, and preserved unknown release dates as empty/TBA rather than inventing dates.
- **Verification:** Browser search for “Inception” returned live TMDB results; selecting it immediately added a countdown card and the card remained after browser reload.
- **Limitations:** Live TV selections without fetched season detail show tracking state but require the existing detail route to load full episode metadata.

## Profile favourites
- **Root cause:** The profile had no separate movie/TV top-five selection model.
- **Fix:** Added persisted `favoriteMovieIds` and `favoriteTVIds`, live TMDB search, duplicate prevention, five-item caps, removal, ordered display, and clickable public-profile cards. New profiles start empty.
- **Verification:** Profile edit UI exposes separate movie/TV search controls and persisted ranked selections in the Zustand user profile.

## Cinematic background
- **Root cause:** The background was mounted at `-z-10`, making it easy to place behind the page background, and reduced-motion settings disabled the canvas entirely.
- **Fix:** Mounted the atmosphere at `z-0`, content at `z-10`, added a second depth layer, and render one static WebGL frame when motion is disabled.
- **Verification:** Browser inspection found one visible canvas sized `733x777`; a screenshot showed visible particles behind the Discover content.
- **Limitations:** WebGL capability fallback is intentionally visual-only; unsupported browsers receive the CSS atmosphere and branded grain.
