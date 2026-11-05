# CINNOIR — Master Implementation Roadmap (Phase 0)

**Date:** November 5, 2026  
**Architect:** Principal Software Architect & Lead Full-Stack Engineer  
**Execution Strategy:** Phased, Zero-Regression Incremental Delivery  
**Budget:** STRICTLY ₹0 (Zero Paid Subscriptions, Zero Credit Cards)  

---

## 1. Roadmap Overview & Dependency Graph

```mermaid
flowchart TD
    Phase0["Phase 0: Audit & Architecture (COMPLETE)"] --> Phase1["Phase 1: Database Foundation & Auth"]
    Phase1 --> Phase2["Phase 2: Core User Data & LocalStorage Migration"]
    Phase2 --> Phase3["Phase 3: Community & Social Layer"]
    Phase3 --> Phase4["Phase 4: Realtime Engine & Notifications"]
    Phase4 --> Phase5["Phase 5: Journal, DNA Engine & Moderation"]
    Phase5 --> Phase6["Phase 6: Production Hardening & Deployment"]
```

---

## 2. Phase-by-Phase Execution Plan

### Phase 1 — Database Foundation, Supabase Setup & Authentication

**Objective:** Establish the persistent database, configure server-side Supabase clients, and implement user accounts.

**Tasks:**
1. Install Supabase client dependencies: `@supabase/supabase-js`, `@supabase/ssr`.
2. Apply database migrations `001` through `003` (Extensions, `profiles`, `user_settings`, `user_follows`, `user_blocks`).
3. Implement `src/server/db/supabase.server.ts` and `src/server/db/supabase.admin.ts` using `@supabase/ssr`.
4. Create authentication API routes:
   - `POST /api/auth/signup`
   - `POST /api/auth/login`
   - `POST /api/auth/logout`
   - `GET /api/auth/user`
   - `GET /api/auth/callback`
5. Create sleek, cinematic Auth Modals (Sign In / Sign Up / Reset Password) matching the CINNOIR obsidian-and-gold aesthetic.
6. Connect `Navbar.tsx` user avatar/profile button: if authenticated, shows real user menu; if unauthenticated, shows "Sign In" button.

**Deliverables:**
- Fully operational Supabase Auth with secure HTTP-only cookies.
- Automatic creation of profile and settings upon user signup via PostgreSQL trigger.
- Zero client-side storage of auth secrets.

---

### Phase 2 — Core User Data & LocalStorage Migration

**Objective:** Transition user ratings, watchlists, and TV/movie tracking from browser `localStorage` to Supabase PostgreSQL.

**Tasks:**
1. Apply migrations `004` through `007` (`media_items`, `user_ratings`, `watchlist_items`, `tracked_shows`, `tracked_episodes`, `tracked_movies`).
2. Build `MediaService` to upsert canonical titles into `media_items` whenever rated or tracked.
3. Build `RatingReviewService` and `TrackingService` route handlers:
   - `GET /api/ratings`, `POST /api/ratings`, `DELETE /api/ratings`
   - `GET /api/watchlist`, `POST /api/watchlist`, `DELETE /api/watchlist`
   - `GET /api/tracker/shows`, `POST /api/tracker/shows`, `POST /api/tracker/episodes/toggle`
   - `GET /api/tracker/movies`, `POST /api/tracker/movies`
4. Build the **One-Time LocalStorage Importer**:
   - Detects existing `cinnoir-user-store-v3` in browser.
   - Prompts newly signed-in user: *"Import your existing browser cinema vault?"*
   - Sends payload to `POST /api/user/migrate-local-store` to atomically populate database tables.
5. Update `StarRatingWidget`, `MediaPosterCard`, `WatchlistPage`, and `NoirTrackerPage` to read from server state with optimistic UI updates.

**Deliverables:**
- Persistent user library and TV progress stored in PostgreSQL.
- Existing user data preserved and safely migrated.
- RLS enforced: Users can only write to their own library rows.

---

### Phase 3 — Community, Reviews, Comments, Lists & Social Graph

**Objective:** Transform CINNOIR into an authentic cinephile community with social feeds, public/private lists, and reviews.

**Tasks:**
1. Apply migrations `008` and `009` (`reviews`, `review_likes`, `custom_lists`, `custom_list_items`, `comments`, `reactions`).
2. Implement Social Graph routes:
   - `POST /api/social/follow`, `POST /api/social/unfollow`
   - `POST /api/social/block`, `POST /api/social/unblock`
3. Implement Reviews and Comments routes:
   - `GET /api/reviews` (paginated, sorted by recent/popular)
   - `POST /api/reviews` (with server-side validation and XSS sanitization)
   - `POST /api/reviews/[id]/like`
   - `GET /api/comments`, `POST /api/comments`
   - `POST /api/reactions` (like, fire, heart, applause)
4. Update `/profile/[username]` to render **real public profiles**:
   - If profile is public (`is_private = false`), display author's real ratings, reviews, lists, and stats.
   - If profile is private (`is_private = true`), display locked shield unless viewer is approved follower or account owner.
5. Update `MovieDetailClient` and `TVDetailClient` to display real community reviews with spoiler warnings and like counters.

**Deliverables:**
- Genuine multi-user social network.
- Working following/blocking system.
- Public and private lists.

---

### Phase 4 — Realtime Engine & Persistent Notifications

**Objective:** Deliver instant notifications for social interactions and premiere alerts via Supabase Realtime.

**Tasks:**
1. Apply migration `010` (`notifications`, `provider_cache`, `content_reports`).
2. Implement `NotificationService` backend triggers:
   - Create notification on new follower.
   - Create notification on review like or comment.
   - Create notification for upcoming tracked release.
3. Integrate Supabase Realtime in `NotificationDrawer.tsx`:
   - Subscribe to PostgreSQL change events: `supabase.channel('user-notifications').on('postgres_changes', ...)`
   - Instant in-app gold toast on new alert.
   - Unread badge counter updates in real time.
4. Implement notification management routes:
   - `GET /api/notifications`
   - `PATCH /api/notifications/[id]/read`
   - `POST /api/notifications/read-all`
   - `DELETE /api/notifications/[id]`

**Deliverables:**
- Live WebSocket notifications delivered to the user drawer without page refresh.
- Persistent notification history stored in PostgreSQL.

---

### Phase 5 — Personal Cinema Journal, DNA Engine & Moderation

**Objective:** Deliver deep cinephile journaling, server-side taste calculations, and anti-abuse protection.

**Tasks:**
1. Implement `cinema_journal_entries` table and routes:
   - `GET /api/journal`, `POST /api/journal`, `DELETE /api/journal`
   - UI: Chronological diary view in profile showing watch dates, rewatch badges, and personal thoughts.
2. Build server-side **Recommendation DNA Engine** (`RecommendationDnaService`):
   - Computes archetype, genre balance, and narrative preference vectors in PostgreSQL.
   - Generates personalized recommendations from `media_items` using genre overlap and rating weights.
   - Updates `/taste-analysis` to run live from database ratings.
3. Build **Reporting and Moderation Pipeline**:
   - `POST /api/moderation/report`
   - Auto-quarantine trigger when content receives $\ge 3$ reports.
   - Admin moderation review dashboard at `/admin/moderation`.

**Deliverables:**
- Complete cinema diary with rewatch logs.
- Server-side CINNOIR DNA taste engine (zero external AI cost).
- Abuse reporting and automated content shielding.

---

### Phase 6 — Production Hardening, Zero-Cost Verification & Deployment

**Objective:** Final security audit, rate-limiting enforcement, and deployment to Vercel and Supabase.

**Tasks:**
1. Execute full automated security test plan (`CINNOIR_SECURITY_AND_PRIVACY.md`):
   - Test RLS boundary enforcement (ensure User A cannot read/write User B's private data).
   - Test XSS sanitization and rate-limiting triggers.
   - Verify zero secrets in client bundles.
2. Implement sliding-window token bucket rate limiter on sensitive endpoints.
3. Create `.github/workflows/keepalive.yml` to prevent Supabase free tier inactivity pausing.
4. Configure Resend custom SMTP in Supabase Auth.
5. Deploy to Vercel Hobby Tier:
   - Connect GitHub repository.
   - Set production environment variables.
   - Run production verification and lighthouse audit.

**Deliverables:**
- Live, secure, fully backend-connected public entertainment platform deployed for **₹0**.

---

## 3. Decision Points Requiring Approval Before Starting Phase 1

Before starting development on Phase 1, the following key product decisions must be confirmed:

1. **Supabase Project Provisioning:**
   - Should we create a new free Supabase project now, or do you already have existing Supabase project credentials (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`)?
2. **Auth Verification Policy:**
   - Should email confirmation be strictly required before login, or should users be permitted to log in immediately upon signup with optional background email verification? (Allowing immediate login reduces onboarding friction while email confirmation prevents bot accounts).
3. **Username Reservation Policy:**
   - Should existing hardcoded username `sahilrathod` be permanently reserved for your administrative owner account?
4. **LocalStorage Migration UX:**
   - When an unauthenticated user with existing local library data signs up, should the app automatically import their local data or prompt them with a confirmation dialog?
