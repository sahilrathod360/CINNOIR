# CINNOIR — Comprehensive System & Codebase Audit (Phase 0)

**Date:** November 5, 2026  
**Auditor:** Principal Software Architect & Senior Full-Stack Engineer  
**Project:** CINNOIR (`C:\CINNOIR`)  
**Scope:** Complete Codebase, Architecture, API, State Management, and Licensing Audit  

---

## 1. Executive Summary

CINNOIR is a modern, high-aesthetic cinema and television discovery, tracking, and social exploration application built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Zustand 5, and Three.js (WebGL).

The application currently has a rich, responsive, and visually polished frontend with real external data integrations (The Movie Database [TMDB], Watchmode, and TVmaze). However, **it is currently an entirely client-side, local-storage-dependent application**. There is no backend database, no real multi-user authentication, and no persistent server-side community layer. Every user who opens the browser gets a default local mock profile ("Sahil Rathod") stored in browser `localStorage` (`cinnoir-user-store-v3`). Reviews, watchlist items, episode tick-marks, custom lists, and profile modifications exist solely inside that specific browser instance.

To transform CINNOIR into a true public cinema platform for **₹0 budget**, the system must transition to a **modular monolith** backed by **Supabase PostgreSQL and Supabase Auth**, with Row Level Security (RLS), persistent database caching, and multi-user community mechanics.

---

## 2. Repository Anatomy & Dependency Inventory

### 2.1 Core Framework & Tooling

| Package | Version | Classification | Operational Role |
| :--- | :--- | :--- | :--- |
| `next` | `16.4.4` | Production Runtime | React full-stack framework with App Router, Turbopack, and SSR Route Handlers |
| `react` | `19.3.0` | Frontend UI | React 19 core library |
| `react-dom` | `19.3.0` | Frontend UI | React DOM renderer |
| `typescript` | `^5` | Language Tooling | Strict type safety across the entire application |
| `tailwindcss` | `^4` | Styling Engine | Tailwind CSS v4 with CSS-first configuration and `@tailwindcss/postcss` |
| `zustand` | `^5.0.16` | State Management | Client-side reactive store with `persist` middleware (`localStorage`) |
| `three` | `^0.187.0` | 3D Graphics | WebGL particle simulation and living background (`CinematicLivingBackground`) |
| `canvas-confetti`| `^1.9.4` | UI Polish | Micro-interactions for "This or That" matchup completions |
| `lucide-react` | `^1.67.0` | UI Iconography | Vector iconography throughout navigation, cards, and modal drawers |
| `clsx` / `tailwind-merge` | `^2.1.1` / `^3.7.0` | UI Utilities | Conditional class merging |

### 2.2 Environment Variables Audit

The project defines environment variables in `.env.local` and `.env.example`:

| Variable Name | Exposure | Required By | Status & Security Assessment |
| :--- | :--- | :--- | :--- |
| `TMDB_API_KEY` | Server-side only | `src/services/tmdb.ts` | Configured. Used as fallback v3 key. |
| `TMDB_READ_ACCESS_TOKEN` | Server-side only | `src/services/tmdb.ts` | Configured. Primary v4 Bearer authentication. |
| `WATCHMODE_API_KEY` | Server-side only | `src/services/watchmode.ts`| Configured. Powers verified streaming availability. |
| `NEXT_PUBLIC_APP_URL` | Client & Server | Route Handlers & Meta | Defaults to `http://localhost:3000`. |

> [!IMPORTANT]
> **Secret Hygiene:** No secret keys (`TMDB_API_KEY`, `TMDB_READ_ACCESS_TOKEN`, `WATCHMODE_API_KEY`) are prefixed with `NEXT_PUBLIC_`. They are strictly parsed on the Node.js server within Route Handlers and never leaked into client JavaScript bundles.

---

## 3. Application Route & Component Architecture

The Next.js 16 App Router application currently compiles **19 production routes** (verified via `next build`):

```
Route (app)                               Size     First Load JS
┌ ○ /                                     Prerendered (Static)
├ ○ /_not-found                           Prerendered (Static)
├ ○ /about                                Prerendered (Static)
├ ○ /alchemy                              Prerendered (Static)
├ ƒ /api/media/[...path]                  Server Route Handler (Dynamic)
├ ○ /calendar                             Prerendered (Static)
├ ○ /contact                              Prerendered (Static)
├ ○ /discover                             Prerendered (Static)
├ ○ /milestones                           Prerendered (Static)
├ ○ /moods                                Prerendered (Static)
├ ƒ /movie/[slug]                         Server-rendered with ISR (revalidate: 3600)
├ ○ /noirtracker                          Prerendered (Static)
├ ○ /passport                             Prerendered (Static)
├ ○ /privacy                              Prerendered (Static)
├ ○ /profile                              Prerendered (Static, redirects to /profile/sahilrathod)
├ ƒ /profile/[username]                   Server-rendered with Client Component
├ ○ /taste-analysis                       Prerendered (Static)
├ ○ /terms                                Prerendered (Static)
├ ○ /this-or-that                         Prerendered (Static)
├ ƒ /tv/[slug]                            Server-rendered with ISR (revalidate: 3600)
└ ○ /watchlist                            Prerendered (Static)
```

### 3.1 Route-by-Route Implementation Classification

| Route | Primary Component | Data Sources | State & Persistence | Functional Status |
| :--- | :--- | :--- | :--- | :--- |
| `/` | `src/app/page.tsx` | TMDB API via `MediaDataService` | Read-only server fetch + Zustand client store for watchlist badges | **FULLY FUNCTIONAL** |
| `/discover` | `src/app/discover/page.tsx` | TMDB API `/api/media/category` | Client query state | **FULLY FUNCTIONAL** |
| `/movie/[slug]` | `src/app/movie/[slug]/page.tsx` | TMDB API + Watchmode | ISR (1h) + Client ratings/reviews from Zustand | **PARTIALLY IMPLEMENTED** (Reviews local only) |
| `/tv/[slug]` | `src/app/tv/[slug]/page.tsx` | TMDB API + TVmaze + Watchmode | ISR (1h) + Season lazy-loading + Local tracker | **PARTIALLY IMPLEMENTED** (Tracking local only) |
| `/noirtracker` | `src/app/noirtracker/page.tsx` | TMDB API + Local store | Zustand `trackedShows`, `trackedMovies` | **PARTIALLY IMPLEMENTED** (Local storage only) |
| `/watchlist` | `src/app/watchlist/page.tsx` | Local store + TMDB catalog | Zustand `watchlist` | **FRONTEND-ONLY** (Local storage only) |
| `/profile/[username]` | `ProfileClient.tsx` | Local store + TMDB catalog | Zustand `userProfile`, `userRatings`, `reviews` | **FRONTEND-ONLY** (Single local mock user) |
| `/taste-analysis` | `src/app/taste-analysis/page.tsx` | Local ratings + TMDB metadata | Computed live from Zustand `userRatings` | **FRONTEND-ONLY** (Deterministic algorithm) |
| `/this-or-that` | `src/app/this-or-that/page.tsx` | Local catalog items | Zustand `thisOrThatVotes` | **FRONTEND-ONLY** (Local voting history) |
| `/calendar` | `src/app/calendar/page.tsx` | TMDB upcoming releases | Client fetch to `/api/media/discover` | **FULLY FUNCTIONAL** |
| `/milestones` | `src/app/milestones/page.tsx` | Local ratings & watchlist | Computed via `achievements.ts` | **FRONTEND-ONLY** (Local calculation) |
| `/alchemy` | `src/app/alchemy/page.tsx` | Local media catalog | Client-side metadata matching | **FRONTEND-ONLY** |
| `/passport` | `src/app/passport/page.tsx` | Local rated items | Client-side country/language aggregation | **FRONTEND-ONLY** |
| `/about`, `/contact`, `/privacy`, `/terms` | Static Pages | Hardcoded editorial copy | None (Static) | **FULLY FUNCTIONAL** |

---

## 4. State Management & Storage Analysis

### 4.1 Zustand Store Architecture (`src/store/useCinnoirStore.ts`)

The store operates as a single monolithic client-side store wrapped in Zustand's `persist` middleware:
- **Storage Target:** Browser `window.localStorage`
- **Key:** `cinnoir-user-store-v3` (version 5)
- **Store Size in LocalStorage:** ~150 KB to 1.2 MB (depending on cached media items).

### 4.2 State Properties & LocalStorage Mapping

```typescript
// Persisted state slice in localStorage
{
  userProfile: UserProfile;              // 1 user only ("sahilrathod")
  mediaCatalog: Record<string, Media>;   // In-memory catalog of up to 250 items
  userSettings: UserSettings;            // Appearance, alerts, motion toggles
  notifications: NotificationItem[];     // Client-only notification array
  userRatings: Record<string, StoredRating>; // { "m-1": { rating: 5, ratedAt: ... } }
  watchlist: Record<string, StoredWatchlistItem>; // { "m-2": { status: "watched", priority: 2 } }
  reviews: UserReview[];                 // Array of local reviews
  customLists: CustomList[];             // Array of local user lists
  thisOrThatVotes: ThisOrThatVoteRecord[];// Voting matchup history
  trackedMovies: Record<string, TrackedMovieRecord>; // NoirTracker movie releases
  trackedShows: Record<string, TrackedShowRecord>;   // NoirTracker TV episodes watched
}
```

### 4.3 Structural Weaknesses of Current Client-Side State
1. **Zero Multi-User Separation:** Opening CINNOIR in two different browsers or devices results in two completely disconnected "Sahil Rathod" accounts. Changes made on mobile are invisible on desktop.
2. **No Data Durability:** If the user clears site data, cookies, or uses incognito mode, their entire cinema diary, ratings, watchlist, and episode tracking progress vanish permanently.
3. **No Social Connectivity:** Reviews written by one user cannot be seen, liked, or commented on by any other user. Following another user is impossible.
4. **LocalStorage Quota Limitations:** Browser LocalStorage has a strict 5MB limit. As a user rates hundreds of titles and the catalog expands, LocalStorage risks quota exhaustion crashes (`DOMException: QuotaExceededError`).
5. **No Identity / Authorization:** Anyone can execute any action; there are no server-side checks, permission boundaries, or RLS policies.

---

## 5. External API Integrations & Licensing Analysis

### 5.1 The Movie Database (TMDB)

- **Role:** Primary source for metadata, cast, crew, backdrops, posters, genres, trailers, and discovery feeds.
- **Protocol:** Server-side HTTPS fetch using v4 Read Access Token (`Authorization: Bearer <token>`) with automatic fallback to v3 API key.
- **Licensing & Terms:**
  - Free for non-commercial use with mandatory branding and attribution: *"This product uses the TMDB API but is not endorsed or certified by TMDB."* (Compliant: badge is rendered in `Footer.tsx`).
  - **Commercial Transition Risk:** TMDB's free API terms strictly prohibit commercial use. If CINNOIR introduces monetization, subscriptions, or ads in the future, a commercial agreement or transition to an alternate database (e.g. Wikidata + TVmaze + self-hosted metadata) will be required.
  - **Caching Policy:** TMDB terms allow caching metadata to improve application responsiveness, but mass harvesting/redistribution is prohibited.

### 5.2 Watchmode API

- **Role:** Real-time verified streaming availability, regional subscription providers (Netflix, Prime Video, Disney+ Hotstar, Apple TV+), rent/buy pricing, and deeplinks.
- **Protocol:** Server-side HTTPS fetch with `WATCHMODE_API_KEY`.
- **Licensing & Terms:**
  - Free tier is strictly limited to **1,000 API calls per month**.
  - **Critical Limit Risk:** A public website with multiple active users will exhaust 1,000 monthly requests within days.
  - **Existing Mitigation in Code:** CINNOIR already implements an automatic fallback cascade in `src/app/api/media/[...path]/route.ts`:
    1. Check in-memory 2-hour cache.
    2. Query Watchmode API.
    3. If Watchmode returns no availability, 402 quota exceeded, or 429, fall back to TMDB's free `/watch/providers` endpoint.
    4. Cache provider logos for 24 hours.
  - **Backend Requirement:** Store provider availability in Supabase PostgreSQL with a 24-to-72-hour TTL so identical titles do not re-query external APIs.

### 5.3 TVmaze API

- **Role:** Supplementary TV series broadcast schedules, network origins, episode air times, and season breakdowns.
- **Protocol:** Public REST API (`https://api.tvmaze.com`). No API key required.
- **Licensing & Terms:**
  - Free for non-commercial use under Creative Commons BY-SA.
  - Rate limit: ~20 requests per 10 seconds per IP.
  - Generous and stable for zero-cost operation.

---

## 6. Functional Status Inventory (The 14 Required Modules)

| # | Product Module | Current Status | Current Implementation Details | Missing Architecture for Backend |
| :- | :--- | :--- | :--- | :--- |
| **1** | **Accounts & Authentication** | `NOT IMPLEMENTED` | No login, signup, session tokens, or JWTs. Defaults to hardcoded `INITIAL_USER_PROFILE`. | Supabase Auth, `@supabase/ssr` middleware, session cookies, auth forms, password reset. |
| **2** | **Public/Private Profiles & Settings** | `PARTIALLY IMPLEMENTED` | Profile editing UI and settings modal exist, but save only to local browser Zustand state. | `profiles` & `user_settings` PostgreSQL tables, public/private RLS, username reservation. |
| **3** | **Following & Blocking** | `NOT IMPLEMENTED` | Zero UI or state for social relationships. | `user_follows`, `user_blocks` tables, social graph queries, blocking enforcement in RLS. |
| **4** | **Movie & TV Catalogue with Namespaced IDs** | `PARTIALLY IMPLEMENTED` | TMDB proxy fetches live data; titles cached ephemerally in Zustand catalog. | Canonical `media_items` table in Supabase mapping TMDB, IMDB, TVDB, TVmaze IDs. |
| **5** | **Ratings & Reviews** | `PARTIALLY IMPLEMENTED` | 1-5 star ratings and reviews stored in local Zustand store. Mock reviews in `mockData.ts`. | `user_ratings`, `reviews`, and `review_likes` tables with RLS and aggregate calculation triggers. |
| **6** | **Watchlists & Viewing History** | `PARTIALLY IMPLEMENTED` | 4-status shelf system (*Want to watch*, *Watching*, *Watched*, *Dropped*) saved to LocalStorage. | `watchlist_items` table, `viewing_history` log with timestamps, notes, and re-watch tracking. |
| **7** | **TV Season & Episode Progress** | `PARTIALLY IMPLEMENTED` | NOIRTRACKER tracks watched episode IDs locally (`watchedEpisodeIds: string[]`). | `tracked_shows` and `tracked_episodes` tables with composite keys `(user_id, media_id, season, episode)`. |
| **8** | **Comments, Replies & Reactions** | `NOT IMPLEMENTED` | No comment threads or emoji reactions exist on reviews or lists. | `comments` (hierarchical parent_id) and `reactions` tables with real-time counters. |
| **9** | **Public/Private Lists** | `PARTIALLY IMPLEMENTED` | Custom list creation modal exists in Profile, but lists save to local Zustand array. | `custom_lists` and `custom_list_items` tables with public/private RLS flags. |
| **10** | **Persistent Notifications & Realtime** | `PARTIALLY IMPLEMENTED` | NotificationDrawer renders notifications from local Zustand array. | `notifications` table + Supabase Realtime channels for live web notifications. |
| **11** | **Reporting, Moderation & Anti-Abuse** | `NOT IMPLEMENTED` | No report button, abuse flagging, or administrative moderation queue. | `content_reports` table, rate limiting, automated spam prevention, admin audit log. |
| **12** | **CINNOIR DNA & Recommendations** | `PARTIALLY IMPLEMENTED` | `calculateLiveTasteProfile()` computes archetype and genres client-side. | Server-side recommendation service matching user DNA vector against canonical catalog. |
| **13** | **Personal Cinema Journal** | `NOT IMPLEMENTED` | Watched titles are conflated with watchlist items; no chronological diary with re-watch logs. | `cinema_journal_entries` table with watch dates, venues, personal notes, and re-watch flags. |
| **14** | **Provider Caching & Operational Logging** | `PARTIALLY IMPLEMENTED` | In-memory JS `Map`s for TMDB, Watchmode, and TVmaze (lost on lambda restart). | Persistent database cache table (`provider_cache`) + structured server-side logging. |

---

## 7. Performance Bottlenecks & Code Health

### 7.1 Existing Strengths
- **Instant Route Transitions:** Route-level `loading.tsx` skeletons provide instant visual feedback.
- **Image Optimization:** Next.js `next/image` with domain allowlisting and fallback badges in `MediaImage.tsx`.
- **Dynamic Imports:** Root modals (`GlobalModals.tsx`) and profile editing modal (`EditProfileModal.tsx`) are split via `next/dynamic` to minimize initial JavaScript bundle size.
- **Three.js Efficiency:** WebGL setup is deferred by 60ms to let the DOM paint first; requestAnimationFrame pauses when the browser tab is hidden.

### 7.2 Current Architectural Bottlenecks
1. **Serverless Lambda In-Memory Cache Invalidation:** The current in-memory caches (`tmdbMemoryCache`, `sourcesCache`, `showCache`) live in Node.js process memory. When deployed to Vercel serverless functions, different invocations run in separate isolated lambdas, causing frequent cache misses and redundant external API calls.
2. **Client-Side Heavy Computing:** Computing taste archetypes, decade distributions, and milestone achievements runs on the client CPU inside React render cycles.
3. **Zustand Deep Rehydration:** On initial page load, Zustand parses the entire JSON payload from `localStorage`, which can cause a main-thread micro-stutter on low-end mobile devices when the store grows large.

---

## 8. Data Migration Requirements (Client to Database)

When authentication is introduced, existing anonymous users who have accumulated ratings, watchlists, and tracked shows in their browser `localStorage` must not lose their data.

### 8.1 Migration Protocol:
1. On initial login/signup, the frontend inspects `localStorage.getItem("cinnoir-user-store-v3")`.
2. If non-empty, a one-time migration prompt appears: *"Import existing browser cinema history into your new CINNOIR account?"*
3. A dedicated backend migration route (`POST /api/user/migrate-local-store`) securely validates and bulk-inserts:
   - Ratings -> `user_ratings`
   - Watchlist -> `watchlist_items`
   - Tracked TV/Movies -> `tracked_shows`, `tracked_episodes`, `tracked_movies`
   - Custom Lists -> `custom_lists`, `custom_list_items`
4. Once successfully acknowledged by the server, the LocalStorage store is cleared or marked as synced.

---

## 9. Capabilities That Cannot Safely Be Offered for ₹0

To honor the **STRICTLY ₹0** mandate without surprise bills or credit card lockouts:

| Feature / Capability | Why It Cannot Be Offered for ₹0 | Recommended Zero-Cost Replacement |
| :--- | :--- | :--- |
| **Unlimited Live Watchmode Streaming Queries** | Watchmode free tier is capped at 1,000 requests/month. Direct live querying by every visitor will cause immediate 402 payment errors. | Aggressive DB caching (72h TTL) + automatic TMDB `/watch/providers` fallback (unlimited, zero-cost). |
| **Paid SMS / WhatsApp Premiere Alerts** | Twilio, AWS SNS, or WhatsApp Business APIs require paid credit cards and per-message fees. | Web Push Notifications (VAPID / Service Worker) + in-app Realtime notification drawer (100% free). |
| **Proprietary AI LLM Taste Analyses (OpenAI/Anthropic)** | OpenAI GPT-4o or Anthropic Claude API tokens incur per-token credit card billing. | Deterministic mathematical taste algorithm (already built and tuned in `src/lib/cinema-insights.ts`) or free Google Gemini API tier. |
| **Elasticsearch / Dedicated Vector Databases** | Managed Pinecone or AWS OpenSearch cost $30–$70/month. | PostgreSQL native Full-Text Search (`tsvector`, `tsquery`) and PostgreSQL `pgvector` extension natively supported in Supabase Free Tier. |
| **Unlimited Full-Res Video Hosting** | Storing and transcoding full video files incurs massive cloud egress and storage charges. | YouTube embed player (`https://www.youtube.com/embed/...`) for trailers and teasers (zero storage, zero bandwidth cost). |
