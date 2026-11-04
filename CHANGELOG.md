# CINNOIR — Engineering Changelog

## 2026-11-04 (Full Product Takeover & Engineering Execution)

### Discover Engine Overhaul
- **Fixed Category Reuse & Filter Bypass:** TMDB static endpoints ignore genre/language filters. Added dynamic routing to `/discover/movie` and `/discover/tv` when filters are active, ensuring filters actually alter results.
- **Dual-Format Interleaving:** When format is "all", concurrently queries both movies and TV and interleaves results 1-to-1 without duplicates.
- **Strict Format Isolation:** "Popular Movies" strictly queries movies; "Popular TV Shows" strictly queries TV series.
- **Pagination & Deduplication:** Fixed page signature tracking so category changes reset to page 1, while "Load More" reliably requests page 2, 3, etc., deduplicating against existing IDs.

### 3D Cinematic WebGL Atmosphere
- **Visibility Fix:** Removed opaque `bg-[#09090B]` from page wrappers (`/discover`, `/about`, `/privacy`, `/terms`, `/contact`, `/profile`, `/noirtracker`, `/movie/[slug]`, `/tv/[slug]`), allowing the fixed background canvas at `z-0` to be clearly visible across all pages.
- **Particle & Light Scaling:** Increased particle size from subpixel `0.12` to `0.55` - `0.85` with soft radial circular glow textures. Added foreground luminous dust motes and volumetric 35mm projector light beams with additive blending.
- **Reduced Motion Support:** Respects OS-level accessibility flags and in-app settings, rendering a clean static frame without running the requestAnimationFrame loop.

### NOIRTRACKER Overhaul
- **Full TV Seasons & Episodes:** When adding a TV show from search, the tracker now fetches complete seasons and episodes via `/api/media/tv-details/{id}`.
- **Multi-Season Architecture:** Extended TMDB season fetch to load Season 1, Season 2, and dynamically generate sequential episodes for all seasons up to `episode_count`.
- **Sequential Next Episode Ordering:** Sorted seasons and episodes sequentially so marking Season 1 Episode 4 complete advances the next unwatched episode to Season 1 Episode 5.
- **Duplicate Prevention:** Modal indicates already-tracked titles with a green checkmark "Tracked" badge to prevent accidental re-adding.
- **Hydration Safeguard:** On page mount, automatically hydrates missing season/episode details for any tracked show in the user's vault.

### Profile — Canonical Top Fives & Rating Analytics
- **Dedicated Curation Desk:** Added separate **MY TOP 5 MOVIES** and **MY TOP 5 TV SHOWS** sections in Profile Edit with real TMDB search, rank badges 1–5, Move Up (↑), Move Down (↓), and Remove (✕) controls.
- **Public Showcase:** Prominently displays Top 5 Movies and Top 5 TV Shows with ranked badges, real posters, titles, and release years. Empty states render honest notices without fake data.
- **Rating Analytics Fix:** `ratedItems` in `ProfileClient` resolves against `mediaCatalog` first, allowing live TMDB ratings to be calculated in the 1–5 star distribution and genre breakdowns.
- **Hydration:** Auto-fetches metadata for any rated or favorite media not yet in the catalog.

### Homepage Refinement
- **11 Distinct Entertainment Rows:** Concurrently loads live TMDB feeds for Trending Movies, Trending TV, Popular Movies, Popular TV, Upcoming Theatrical, Upcoming Broadcast Episodes, Top Rated, Hidden Gems, and Indian/World Cinema with 0 repeating titles.

### Global Search & Ratings
- **MediaImage Integration:** Replaced raw Next.js `<Image>` tags in Search with `<MediaImage>` for branded archive badge fallbacks. Caches selected search items immediately into `mediaCatalog`.
- **TMDB Rating Distinction:** Star rating widget explicitly differentiates personal user ratings from official TMDB aggregate scores.
