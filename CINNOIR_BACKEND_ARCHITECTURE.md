# CINNOIR — Master Backend Architecture (Phase 0)

**Date:** November 5, 2026  
**Architect:** Principal Software Architect & Senior Full-Stack Engineer  
**Architecture Pattern:** Modular Monolith within Next.js 16 App Router  
**Data Tier:** Supabase PostgreSQL + Supabase Auth + Supabase Realtime  
**Budget:** STRICTLY ₹0 (Zero-Cost Operational Mandate)  

---

## 1. Architectural Philosophy & Strategy

CINNOIR adopts a **Modular Monolith** architecture. This avoids the excessive overhead, distributed transaction failures, network serialization penalties, and deployment complexities of microservices, while maintaining strict domain separation, testability, and clear dependency boundaries.

### 1.1 Core Architectural Principles
1. **Single Deployable Unit:** The Next.js 16 application contains both the React 19 presentation layer and the server-side backend services, deployed seamlessly to a zero-cost serverless platform (Vercel Hobby).
2. **Database as Single Source of Truth:** User identity, ratings, reviews, watchlists, episode ticks, social follows, and journal logs live in Supabase PostgreSQL, governed by Row Level Security (RLS).
3. **Provider Isolation via Adapters:** External APIs (TMDB, Watchmode, TVmaze) are kept strictly behind abstract provider adapters. No frontend component or domain service calls an external provider URL directly.
4. **Defense in Depth:** Authentication and authorization are validated twice:
   - First, in Next.js Server Route Handlers using session JWTs via `@supabase/ssr`.
   - Second, natively in PostgreSQL engine via Row Level Security (RLS) policies.
5. **Zero-Cost Circuit Breakers:** Every external service call has strict timeout limits (3–6s), exponential backoff retries, and graceful degradation paths (e.g. falling back from Watchmode to TMDB watch providers when free quota is reached).

---

## 2. Layered Architecture Diagram

```mermaid
flowchart TD
    subgraph Presentation_Layer ["Presentation Layer (Client & Server Components)"]
        UI_Pages["Next.js Pages & Layouts (/movie, /tv, /profile, /noirtracker, /discover)"]
        UI_Components["React 19 Components (Navbar, Cards, Modals, Drawers, Skeletons)"]
        Client_Store["Zustand Client Store (UI State, Active Modals, Optimistic Updates)"]
    end

    subgraph API_Gateway ["API Gateway Layer (Next.js Route Handlers)"]
        Auth_Routes["/api/auth/* (login, signup, session, logout, callback)"]
        Profile_Routes["/api/profiles/* (get, update, privacy, export, delete)"]
        Social_Routes["/api/social/* (follow, unfollow, block, unblock)"]
        Media_Routes["/api/media/* (search, discover, details, providers, sync)"]
        Community_Routes["/api/community/* (reviews, comments, reactions, lists)"]
        Tracker_Routes["/api/tracker/* (shows, episodes, countdowns, journal)"]
        Notify_Routes["/api/notifications/* (list, mark-read, subscribe)"]
    end

    subgraph Domain_Services ["Modular Domain Services (Business Logic)"]
        Auth_Service["AuthService"]
        Profile_Service["ProfileService"]
        Social_Service["SocialService"]
        Media_Service["MediaService"]
        RatingReview_Service["RatingReviewService"]
        Tracking_Service["TrackingService"]
        List_Service["ListService"]
        Notification_Service["NotificationService"]
        Moderation_Service["ModerationService"]
        Dna_Service["RecommendationDnaService"]
        Journal_Service["CinemaJournalService"]
    end

    subgraph Data_Access ["Data Access & Storage Tier (Supabase)"]
        Supabase_Client["Supabase Server Client (@supabase/ssr)"]
        Postgres_DB["PostgreSQL 15 Database (RLS Enforced, Triggers, Views)"]
        Supabase_Auth["Supabase GoTrue Auth (JWT Sessions, Secure Cookies)"]
        Supabase_Realtime["Supabase Realtime (Logical Replication Websockets)"]
        Supabase_Storage["Supabase Storage (Public Avatars & List Banners)"]
    end

    subgraph External_Adapters ["Provider Adapters Layer"]
        TMDB_Adapter["TMDBAdapter (Metadata, Credits, Trailers, Fallback Streams)"]
        Watchmode_Adapter["WatchmodeAdapter (Verified Streams, Quota Guard)"]
        TVmaze_Adapter["TVmazeAdapter (Schedules, Broadcast Networks)"]
    end

    UI_Pages --> API_Gateway
    UI_Components --> API_Gateway
    Client_Store -.-> UI_Components

    API_Gateway --> Domain_Services
    Domain_Services --> Supabase_Client
    Supabase_Client --> Postgres_DB
    Supabase_Client --> Supabase_Auth
    Supabase_Client --> Supabase_Realtime
    Supabase_Client --> Supabase_Storage

    Domain_Services --> External_Adapters
    External_Adapters --> TMDB_Adapter
    External_Adapters --> Watchmode_Adapter
    External_Adapters --> TVmaze_Adapter
```

---

## 3. Directory & File Organization

The modular backend will reside cleanly within the existing Next.js project structure under `src/server`:

```
C:\CINNOIR\src\
├── app/
│   ├── api/
│   │   ├── auth/
│   │   │   ├── callback/route.ts
│   │   │   ├── login/route.ts
│   │   │   ├── signup/route.ts
│   │   │   ├── logout/route.ts
│   │   │   └── user/route.ts
│   │   ├── profiles/
│   │   │   ├── [username]/route.ts
│   │   │   ├── me/route.ts
│   │   │   └── export/route.ts
│   │   ├── social/
│   │   │   ├── follow/route.ts
│   │   │   └── block/route.ts
│   │   ├── media/
│   │   │   └── [...path]/route.ts (Existing TMDB proxy, updated with DB cache)
│   │   ├── reviews/
│   │   │   ├── route.ts
│   │   │   └── [id]/route.ts
│   │   ├── comments/
│   │   │   └── route.ts
│   │   ├── reactions/
│   │   │   └── route.ts
│   │   ├── lists/
│   │   │   ├── route.ts
│   │   │   └── [id]/route.ts
│   │   ├── tracker/
│   │   │   ├── shows/route.ts
│   │   │   ├── episodes/route.ts
│   │   │   └── movies/route.ts
│   │   ├── journal/
│   │   │   └── route.ts
│   │   ├── notifications/
│   │   │   └── route.ts
│   │   └── moderation/
│   │       └── report/route.ts
├── server/
│   ├── adapters/
│   │   ├── tmdb.adapter.ts
│   │   ├── watchmode.adapter.ts
│   │   └── tvmaze.adapter.ts
│   ├── db/
│   │   ├── supabase.server.ts (SSR cookie-based client)
│   │   ├── supabase.admin.ts (Service role client for trusted internal tasks)
│   │   └── schema.types.ts (Database type definitions)
│   ├── services/
│   │   ├── auth.service.ts
│   │   ├── profile.service.ts
│   │   ├── social.service.ts
│   │   ├── media.service.ts
│   │   ├── rating-review.service.ts
│   │   ├── tracking.service.ts
│   │   ├── list.service.ts
│   │   ├── notification.service.ts
│   │   ├── moderation.service.ts
│   │   ├── dna.service.ts
│   │   └── journal.service.ts
│   ├── utils/
│   │   ├── rate-limiter.ts (Token bucket in memory / DB)
│   │   ├── validation.ts (Zod schemas for all endpoints)
│   │   └── sanitizer.ts (XSS stripping for user text)
```

---

## 4. Module-by-Module Technical Architecture

### Module 1: Accounts and Authentication (`AuthService`)
- **Technology:** Supabase Auth (GoTrue) using email/password authentication and optional OAuth providers (Google/GitHub).
- **Session Model:** Secure, HTTP-only, SameSite=Lax cookies managed by `@supabase/ssr`.
- **Flow:**
  1. User submits registration (email, password, desired username).
  2. Server Route Handler validates credentials via Zod (minimum 8 characters, password strength score).
  3. Checks `profiles` table to ensure `username` is unique and not in reserved words (`admin`, `cinnoir`, `api`, `explore`).
  4. Calls `supabase.auth.signUp()`.
  5. PostgreSQL trigger `on_auth_user_created` automatically provisions the corresponding row in `public.profiles` and `public.user_settings`.
  6. Return sanitized session user.

### Module 2: Public/Private Profiles & Settings (`ProfileService`)
- **Visibility Model:**
  - `is_private = false` (Default): Profile, rated titles, watchlist, custom lists, and cinema journal are visible to anyone on the web at `/profile/[username]`.
  - `is_private = true`: Profile header (display name, avatar, bio) is public, but library tabs (ratings, watchlist, custom lists, journal entries) are restricted exclusively to approved followers or the account owner.
- **Settings Partitioning:** Account credentials and notification preferences are kept strictly isolated in `public.user_settings`, with RLS preventing any user other than the owner from querying it.

### Module 3: Following and Blocking (`SocialService`)
- **Following Graph:** `user_follows` table (`follower_id`, `following_id`, `created_at`).
  - If target user is public: Follow relationship activates immediately.
  - If target user is private: Creates a pending follow request (future enhancement) or prevents viewing private feed.
- **Blocking Mechanism:** `user_blocks` table (`blocker_id`, `blocked_id`, `created_at`).
  - Blocked users cannot view the blocker's profile, reviews, comments, or lists.
  - PostgreSQL RLS policies automatically filter out blocked records in all public queries.
  - Blocked users cannot comment on or react to blocker's content.

### Module 4: Movie & TV Catalogue with Namespaced IDs (`MediaService`)
- **Canonical Cache Table:** `public.media_items`.
- **Identity Resolution:**
  - Foreign external IDs are namespaced: `tmdb_id`, `imdb_id`, `tvdb_id`, `tvmaze_id`.
  - Primary key is internal UUID.
  - When a user rates, reviews, or tracks a movie/show:
    1. Check `media_items` by `tmdb_id` and `media_type`.
    2. If absent, ingest from TMDB API adapter and upsert record into `media_items`.
    3. User ratings, reviews, and tracking records link directly to this stable internal `media_items.id`.
- **Catalog Benefits:**
  - Avoids re-fetching TMDB metadata for previously rated or tracked titles.
  - Eliminates foreign key broken references if an external ID changes.
  - Enables instant SQL aggregate queries (`AVG(rating)`, `COUNT(*)`) across all platform media.

### Module 5: Ratings and Reviews (`RatingReviewService`)
- **Ratings:** 1 to 5 integer stars stored in `user_ratings` (`user_id`, `media_id`, `rating`, `rated_at`).
  - Unique constraint on `(user_id, media_id)` ensures idempotent ratings.
- **Reviews:** Long-form text stored in `reviews` (`user_id`, `media_id`, `rating`, `review_text`, `contains_spoilers`, `likes_count`).
  - Text sanitized on server via DOMPurify / sanitize-html to prevent stored XSS.
  - Reviews can be liked via `review_likes` table; database trigger maintains `likes_count` atomically.

### Module 6: Watchlists and Viewing History (`TrackingService`)
- **Watchlist Shelves:** `watchlist_items` with status enum:
  - `want_to_watch`
  - `watching`
  - `watched`
  - `dropped`
  - Includes priority (1: High, 2: Medium, 3: Low), custom personal notes, and timestamps.
- **Viewing History:** Whenever an item is marked `watched`, a corresponding entry is created in `cinema_journal_entries`.

### Module 7: TV Season and Episode Progress (`TrackingService`)
- **Tracked Shows:** `tracked_shows` links user to `media_id` with status (`watching`, `completed`, `paused`, `dropped`).
- **Granular Episode Ticks:** `tracked_episodes` stores `(user_id, media_id, season_number, episode_number, watched_at)`.
  - Composite primary key prevents duplicates.
  - Highly optimized B-tree index on `(user_id, media_id)` allows fetching an entire show's watched episodes in <5ms.
- **Tracked Movies:** `tracked_movies` links user to upcoming theatrical/digital releases with release reminder flags.

### Module 8: Comments, Replies and Reactions (`CommunityService`)
- **Comments Threading:** `comments` table with optional `parent_id` foreign key referencing `comments.id` for single-level or multi-level reply trees.
- **Target Polymorphism:** Uses `target_type` (`review` | `list`) and `target_id` (UUID).
- **Reactions:** `reactions` table supporting emoji codes (`like`, `fire`, `heart`, `applause`) with unique constraint `(user_id, target_type, target_id, reaction_type)` to prevent duplicate reactions.

### Module 9: Public and Private Lists (`ListService`)
- **Custom Lists:** `custom_lists` (`user_id`, `title`, `description`, `is_private`).
- **List Items:** `custom_list_items` (`list_id`, `media_id`, `display_order`, `notes`).
- **RLS Enforcement:** Private lists are only visible to the author. Public lists appear on the author's profile and discovery feeds.

### Module 10: Persistent Notifications & Realtime (`NotificationService`)
- **Table:** `notifications` (`user_id`, `actor_id`, `type`, `title`, `message`, `link`, `read`, `created_at`).
- **Events:**
  - New follower.
  - New like or comment on a review.
  - Tracked movie approaching release date.
  - New episode broadcast for a tracked show.
- **Realtime Delivery:**
  - In-app notification drawer connects to a Supabase Realtime channel listening for `INSERT` on `notifications:user_id=eq.{auth.uid()}`.
  - When an event occurs, an immediate toast appears in the client UI without polling.

### Module 11: Reporting, Moderation and Anti-Abuse (`ModerationService`)
- **Content Reports:** `content_reports` (`reporter_id`, `target_type`, `target_id`, `reason`, `details`, `status`).
- **Anti-Abuse Controls:**
  - Server-side rate limiter: Maximum 10 reviews/hour and 30 comments/hour per user.
  - Duplicate text filter: Reject identical reviews/comments posted within 60 seconds.
  - Profanity & harassment keyword scanning.
  - Auto-quarantine: If content receives $\ge 3$ unique reports from different users, its status is flagged `quarantined` and hidden until administrative review.

### Module 12: CINNOIR DNA & Recommendation Engine (`RecommendationDnaService`)
- **Algorithm Architecture:**
  - Runs as an optimized server-side pipeline.
  - Aggregates user's $\ge 4$-star ratings across genres, subgenres, storytelling preferences, and release decades.
  - Computes a mathematical Archetype Vector (e.g. *The Psychological Explorer*, *The Speculative Visionary*).
  - Matches the Archetype Vector against the canonical `media_items` table using PostgreSQL array overlap operators (`&&`) and genre weighting.
  - Zero external AI API costs; executed entirely within Supabase PostgreSQL.

### Module 13: Personal Cinema Journal (`CinemaJournalService`)
- **Table:** `cinema_journal_entries`.
- **Capabilities:**
  - Log exact date watched, optional re-watch flag, theater/home venue, personal diary reflection, and rating.
  - Chronological activity timeline rendered on the user's profile.
  - Statistical insights: movies watched per month, yearly recap, most-watched directors.

### Module 14: Provider Caching & Operational Logging (`OperationalService`)
- **Provider Cache Table:** `provider_cache` (`cache_key` TEXT PK, `provider` TEXT, `payload` JSONB, `expires_at` TIMESTAMPTZ).
  - Replaces volatile in-memory Node.js `Map`s with persistent, cross-serverless caching.
  - Watchmode streaming results cached for 72 hours.
  - TMDB discovery feeds cached for 6 hours.
  - TVmaze schedules cached for 24 hours.
- **Audit Logs:** `system_audit_logs` records security events (password changes, account deletions, moderation actions, failed login spikes).

---

## 5. Provider Adapters Pattern

To ensure clean isolation and zero coupling to specific external API vendors:

```typescript
// Interface contract
export interface CinemaMetadataProvider {
  getMovieDetails(tmdbId: number): Promise<MediaItem | null>;
  getTVDetails(tmdbId: number): Promise<MediaItem | null>;
  search(query: string, type: "movie" | "tv" | "all"): Promise<MediaItem[]>;
  discover(params: DiscoverParams): Promise<{ items: MediaItem[]; totalPages: number }>;
}

export interface StreamingProvider {
  getAvailability(params: {
    tmdbId: number;
    type: "movie" | "tv";
    region: string;
    imdbId?: string;
  }): Promise<StreamingAvailability>;
}

export interface TVScheduleProvider {
  getShowSchedule(params: {
    title?: string;
    imdbId?: string;
    tvdbId?: number;
  }): Promise<TVmazeShowInfo | null>;
}
```

If TMDB or Watchmode terms change in the future, the application only swaps the corresponding adapter implementation without changing any domain service or React component.
