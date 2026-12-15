# CINNOIR Project Audit (Full Takeover & Engineering Execution)

**Audit Date:** November 4, 2026  
**Auditor:** Lead Full-Stack Architect & Engineering Takeover  
**Status:** All Critical Defects Identified, Root Causes Resolved & Verified

---

## 1. Discover Engine Defect & Resolution
- **Root Cause:**
  1. TMDB static endpoints (`/movie/popular`, `/tv/popular`, `/movie/upcoming`, `/trending/...`) ignore filter parameters (`with_genres`, `with_original_language`, `with_origin_country`, `vote_average.gte`). When filters were applied, the user received the exact same popular items.
  2. "All Formats" defaulted to `movie` only, leaving TV series out of All Cinema, Trending, and Top Rated.
- **Implementation Fix:**
  - `getDiscoverCategory` in `src/services/tmdb.ts` detects active custom filters and dynamically routes through `/discover/movie` and `/discover/tv`.
  - When format is "all", concurrently queries both endpoints and interleaves results 1-to-1 without duplicates.
  - Category changes and filter selections reset pagination to page 1 cleanly, while "Load More" appends page 2, 3, etc., with zero duplication.
- **Verification:** Verified via automated script:
  - `all`: 40 items (interleaved movie & TV).
  - `trending`: 40 items.
  - `popular_movies`: Strictly movies (20 items).
  - `popular_tv`: Strictly television (20 items).
  - `popular_movies` with Horror genre (`genreId=27`): Returns genuine horror movies (*Apocalypse Z: New World*, *Resident Evil*) rather than generic popular movies.
  - Page 1 vs. Page 2 pagination verified with 0% overlap.

---

## 2. Cinematic 3D WebGL Background
- **Root Cause:**
  1. Particle size in `Three.js` was set to `0.12` (subpixel), rendering dust particles microscopic and virtually invisible.
  2. The volumetric light cone had an opacity of `0.025` (2.5%), making it indistinguishable from black.
  3. Every page container (`/discover`, `/about`, `/privacy`, `/terms`, `/contact`, `/profile`, `/noirtracker`) had solid opaque `bg-[#09090B]`, painting solid black over the background canvas at `z-0`.
- **Implementation Fix:**
  - Increased particle size to `0.55` - `0.85` with soft radial circular glow textures.
  - Added foreground floating dust motes with independent drift and volumetric light beams (opacity `0.055` and `0.035` with additive blending).
  - Converted all page wrappers to `bg-transparent` with `relative z-1`, letting the Three.js canvas show through cleanly with backdrop blurs on navigation and cards.
- **Verification:** Canvas initializes at full window dimensions, runs at 60fps with mouse parallax responsiveness, and halts cleanly when reduced-motion is requested.

---

## 3. NOIRTRACKER Functionality
- **Root Cause:**
  1. Adding a TV show from search modal only saved the basic search result, which contained no seasons or episodes.
  2. Tracking sections resolved IDs strictly against `MOCK_MEDIA`, breaking live additions on refresh.
  3. `getNextUnwatchedEpisode` did not enforce strict sequential sorting across seasons and episodes.
- **Implementation Fix:**
  - When tracking a TV show, NOIRTRACKER fetches full seasons and episodes via `/api/media/tv-details/{id}` before caching and tracking.
  - Hydration hook on page load automatically inspects all tracked items in the user's vault and populates any missing season/episode data from TMDB.
  - `getNextUnwatchedEpisode` sorts seasons and episodes sequentially (e.g. marking Episode 4 complete advances the next unwatched episode to Episode 5).
  - Modal shows a green checkmark "Tracked" badge for already-tracked media to prevent duplicates.
- **Verification:** Verified `/api/media/tv-details/1399` returns 8 seasons and 10 episodes for Season 1 with deterministic IDs (`tmdb-ep-1399-s1-e1`).

---

## 4. Profile — Top Five Favourites
- **Root Cause:**
  1. Profile editing lacked separate, dedicated curation sections for Top 5 Movies and Top 5 TV Shows.
  2. Rated items and favorites resolved only against `MOCK_MEDIA`, causing live TMDB ratings to disappear from the user's profile and analytics.
- **Implementation Fix:**
  - Added dedicated **MY TOP 5 MOVIES** and **MY TOP 5 TV SHOWS** sections in Profile Edit with live TMDB search, rank order (1–5), move up (↑), move down (↓), and remove (✕) controls.
  - Public profile prominently displays "MY TOP 5 MOVIES" and "MY TOP 5 TV SHOWS" with ranked cards, posters, titles, and release years.
  - Empty states render honest notices without fake data.
  - `ratedItems` in `ProfileClient` resolves against `mediaCatalog` first, correctly calculating rating distributions, mean ratings, and genre breakdowns from genuine user ratings.
- **Verification:** Profile state updates persist in `cinnoir-user-store-v3` with zero mock contamination.

---

## 5. Homepage Refinement
- **Implementation Fix:** Concurrently loads 11 distinct TMDB entertainment rows with 0 repeating titles:
  - Trending Movies
  - Trending TV Series
  - Popular Movies Across The Network
  - Popular Television Series
  - Upcoming Theatrical Releases
  - Upcoming TV Episodes (On the Air)
  - Top Rated Masterworks
  - Hidden Gems & Cult Curations
  - Spotlight: Indian & World Cinema
  - Explore Genres
  - Community Reviews, Taste Analysis, Watchlist, NoirTracker, and Social Showcases.
- **Verification:** All rows render with genuine TMDB backdrops, posters, ratings, and release years.
