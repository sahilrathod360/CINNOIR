# CINNOIR — Software Architecture & Systems Design

**Version:** Production Phase 4  
**Framework:** Next.js 16.4.4 (App Router) + React 19.3.0 + TypeScript 5 (Strict Mode)  
**Styling & Design System:** Tailwind CSS v4, Custom CSS Tokens, Glassmorphism, Chiaroscuro Noir Palette  
**3D Engine:** Three.js (WebGL, Celluloid Particle Constellations, Volumetric Light Sweeps, Mouse Parallax)  
**State Architecture:** Zustand 5 with Local Vault Persistence (`cinnoir-user-store-v3`)  
**Data Integration:** The Movie Database (TMDB) API v4 (Bearer Read Token) & v3 Server-Side Proxying

---

## 1. High-Level System Architecture

CINNOIR is architected as a high-performance, client-first entertainment platform designed for deep discovery, personal tracking, and taste analysis.

```
┌────────────────────────────────────────────────────────────────────────┐
│                          CLIENT BROWSER                                │
│                                                                        │
│   ┌────────────────────────────────────────────────────────────────┐   │
│   │                    React 19 Presentation Layer                 │   │
│   │   - Cinematic Living Background (Three.js WebGL, Z: 0)         │   │
│   │   - App Router Views (/discover, /noirtracker, /profile, etc.) │   │
│   │   - Interactive Modals (Settings, Notifications, Search)       │   │
│   └───────────────────────────────┬────────────────────────────────┘   │
│                                   │                                    │
│   ┌───────────────────────────────▼────────────────────────────────┐   │
│   │            Zustand Store ("cinnoir-user-store-v3")             │   │
│   │   - User Profile & Top 5 Movies/TV (Ranked 1–5)                │   │
│   │   - Personal Ratings (1–5 Stars) & Reviews Vault               │   │
│   │   - NOIRTRACKER Show & Movie Progress (Seasons/Episodes)       │   │
│   │   - Watchlist & Shelves (Want to Watch, Watching, Watched)     │   │
│   │   - Notification History & Platform Preferences                │   │
│   └───────────────────────────────┬────────────────────────────────┘   │
└───────────────────────────────────┼────────────────────────────────────┘
                                    │ HTTP Requests
┌───────────────────────────────────▼────────────────────────────────────┐
│                       NEXT.JS SERVER / API ROUTE                       │
│                                                                        │
│   ┌────────────────────────────────────────────────────────────────┐   │
│   │                /api/media/[...path] Proxy Layer                │   │
│   │   - /category (All, Trending, Upcoming, Top Rated, Gems)       │   │
│   │   - /search (Multi-search: movies, tv, people)                 │   │
│   │   - /tv-details/{id} (Full seasons, episode checklists)        │   │
│   │   - /movie-details/{id} (Credits, trailers, similar titles)    │   │
│   │   - /upcoming-episodes (Real TV on-the-air broadcast lineup)   │   │
│   └───────────────────────────────┬────────────────────────────────┘   │
│                                   │ Secure Server-Side Authorization   │
│                                   │ (Bearer Token from .env.local)     │
└───────────────────────────────────┼────────────────────────────────────┘
                                    │ HTTPS (API v3 / v4)
                                    ▼
                     ┌─────────────────────────────┐
                     │     TMDB Cloud Endpoints    │
                     │  - api.themoviedb.org/3     │
                     │  - image.tmdb.org/t/p       │
                     └─────────────────────────────┘
```

---

## 2. Data Flow & Entertainment Retrieval

### A. Discover Engine Routing
TMDB static list endpoints (`/movie/popular`, `/tv/popular`, `/movie/upcoming`, `/trending/...`) do not support query filtering by genres, language, country, or rating thresholds. CINNOIR implements intelligent query routing:
1. **Unfiltered Preset Browsing:** Maps directly to dedicated collection endpoints (`/trending/movie/week`, `/trending/tv/week`, `/movie/upcoming`, `/tv/on_the_air`, `/movie/popular`, `/tv/popular`).
2. **Filtered Queries:** When any filter is applied (genre, original language, origin country, min rating, max runtime, or custom sorting), the request automatically routes through `/discover/movie` or `/discover/tv`.
3. **Dual-Format ("All Cinema"):** Concurrently queries both `/discover/movie` and `/discover/tv`, normalizes each item with format-specific properties, and interleaves the results 1-to-1 without duplicates.

### B. Safe Image Component (`MediaImage`)
To eliminate broken images and random stock photography:
- Primary: Renders official TMDB paths (`https://image.tmdb.org/t/p/...`).
- Fallback: Renders a custom typographic archive badge displaying the title, release year, and format badge (`Film` or `Tv`).

---

## 3. NOIRTRACKER Technical Architecture

1. **Episode Tracking Algorithm:**
   - Multi-season shows are populated with deterministic episode IDs: `tmdb-ep-{showId}-s{season}-e{episode}`.
   - `getNextUnwatchedEpisode`: Sorts seasons by `seasonNumber` ascending and episodes by `episodeNumber` ascending. Evaluates the user's `watchedEpisodeIds` set to identify the earliest unwatched episode sequentially (e.g. marking Episode 4 complete advances the next unwatched episode to Episode 5).
2. **Hydration Safeguard:**
   - On page mount, NOIRTRACKER verifies that every tracked show and movie in the user's vault has its full metadata cached in `mediaCatalog`. Any missing title is hydrated in the background via `/api/media/tv-details/{id}`.

---

## 4. User Profile & Canonical Top Fives

- **Top 5 Movies & Top 5 TV Shows:** Stored as `favoriteMovieIds` and `favoriteTVIds`.
- **Reordering Protocol:** Zero-latency array index swapping with Up (↑) and Down (↓) actions, supporting up to 5 selections per category.
- **Analytics Engine:** Computed dynamically from the user's actual rating records:
  - 1–5 star rating distribution percentages.
  - Media format ratio (Movies vs. TV).
  - Personal mean rating vs. TMDB aggregate rating.
  - Genre distribution percentages.
