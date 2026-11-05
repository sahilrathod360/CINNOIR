# CINNOIR — Security Architecture, Privacy & Threat Model (Phase 0)

**Date:** November 5, 2026  
**Security Lead:** Principal Software Architect & Application Security Engineer  
**Security Framework:** OWASP Top 10 + STRIDE Threat Modeling + Defense in Depth  
**Data Compliance:** GDPR, India Digital Personal Data Protection (DPDP) Act 2023  
**Budget:** STRICTLY ₹0 (Zero-Cost Operational Mandate)  

---

## 1. Threat Model (STRIDE Methodology)

| Threat Category | Identified Attack Vector | Impact on CINNOIR | Engineered Countermeasure |
| :--- | :--- | :--- | :--- |
| **Spoofing** | Attacker spoofs session token or impersonates another cinephile to post fake reviews. | Compromised user reputation and corrupted taste analytics. | Cryptographically signed JWTs in HTTP-only, `SameSite=Lax`, `Secure` cookies managed by `@supabase/ssr`. Constant-time session verification on every mutating route. |
| **Tampering** | Malicious actor modifies another user's review, watchlist item, or custom list via IDOR. | Unauthorized data alteration and malicious content injection. | Mandatory PostgreSQL Row Level Security (RLS) enforcing `USING (auth.uid() = user_id)`. Direct Object References validated at both Route Handler and database engine. |
| **Repudiation** | User denies posting an abusive review or performing administrative moderation actions. | Inability to audit security incidents or enforce community guidelines. | Immutable `system_audit_logs` table recording user ID, action, timestamp, IP address, and metadata. |
| **Information Disclosure** | Scraping private profiles, exposing user email addresses, or leaking provider API keys. | Privacy violation under DPDP/GDPR; external API quota exhaustion. | `profiles` table completely omits email addresses (stored only in isolated `auth.users`). Environment secrets (`TMDB_API_KEY`, `WATCHMODE_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) are server-only and excluded from client bundles. Private profiles restricted via RLS. |
| **Denial of Service** | Bot script floods review creation or discovery search, exhausting external TMDB/Watchmode quotas. | Service unavailability, 429 rate limit locks, and 402 quota exhaustion. | Server-side IP and user token-bucket rate limiters. Aggressive persistent caching in `provider_cache` (72h TTL for streaming). Watchmode circuit breaker fallback to TMDB. |
| **Elevation of Privilege** | Standard user alters their own role to `moderator` or `admin` via profile update payload. | Full administrative takeover of community content. | Role updates prohibited in `public.profiles` RLS policy; `role` column can only be modified via database service role or secure server-side administrative procedure. |

---

## 2. Authentication & Authorization Architecture

### 2.1 Defense-in-Depth Paradigm

Security is enforced at **three distinct perimeters**:

```mermaid
flowchart LR
    Browser["Client Browser"] -->|1. SameSite Cookie| Middleware["Next.js Middleware & Route Handler"]
    Middleware -->|2. Server-side Validation| ServiceLayer["Domain Services (Zod + Sanitizer)"]
    ServiceLayer -->|3. Authenticated DB Client| Postgres["PostgreSQL Engine (RLS Policies)"]
```

1. **Perimeter 1: Next.js Server Route Handlers**
   - Extracts session from cookies using `@supabase/ssr`.
   - Rejects unauthenticated requests with HTTP 401 before business logic executes.
2. **Perimeter 2: Domain Service Input Validation**
   - Enforces strict Zod schemas on all request payloads.
   - Strips malicious HTML/scripts via DOMPurify / sanitize-html.
3. **Perimeter 3: PostgreSQL Row Level Security (RLS)**
   - Even if application code has a bug or bypass, PostgreSQL itself enforces that queries executing with `authenticated` role can only select, insert, update, or delete records permitted by RLS policies.

### 2.2 Key Separation & Environment Hygiene

- **`NEXT_PUBLIC_SUPABASE_URL`:** Public. Identifies the Supabase project endpoint.
- **`NEXT_PUBLIC_SUPABASE_ANON_KEY`:** Public. Safely exposed in browser; grants access only to public endpoints and tables governed by RLS.
- **`SUPABASE_SERVICE_ROLE_KEY`:** **STRICTLY CONFIDENTIAL**. Server-side only. Bypasses RLS. Used exclusively for administrative procedures (e.g. system audit logging, account deletion cascades). Never bundled in client code.
- **`TMDB_READ_ACCESS_TOKEN` / `WATCHMODE_API_KEY`:** **STRICTLY CONFIDENTIAL**. Server-side only.

---

## 3. Input Validation, XSS & SQL Injection Defense

### 3.1 Strict Schema Validation (Zod)

All API routes parse payloads through strict schemas before processing:

```typescript
// Example: Review Submission Schema
export const CreateReviewSchema = z.object({
  mediaId: z.string().uuid("Invalid media ID format"),
  rating: z.number().int().min(1).max(5),
  reviewText: z.string().trim().min(10, "Review must be at least 10 characters").max(5000, "Review cannot exceed 5000 characters"),
  containsSpoilers: z.boolean().default(false),
});
```

### 3.2 Stored XSS Neutralization

User-submitted text fields (`bio`, `review_text`, `content`, `description`, `notes`) are sanitized on input:
- HTML tags are stripped or strictly whitelisted.
- Encoded HTML entities are stored safely.
- React's default JSX escaping ensures that even if malicious text is returned, it is rendered as harmless plain text, not executable JavaScript.

### 3.3 SQL Injection Immunity

CINNOIR exclusively uses the Supabase PostgREST client and parameterized prepared statements. Raw SQL string concatenation (`"SELECT * FROM users WHERE username = '" + input + "'"` ) is strictly prohibited across the entire codebase.

---

## 4. Anti-Abuse, Rate Limiting & Moderation Controls

### 4.1 Zero-Cost In-Memory / Database Token Bucket Rate Limiter

To avoid paying for third-party rate-limiting SaaS, CINNOIR deploys a serverless-friendly sliding window rate limiter:

| Endpoint Group | Rate Limit (Per User / IP) | Action Upon Exceeded |
| :--- | :--- | :--- |
| **Auth Routes (`/api/auth/*`)** | 5 attempts per 15 minutes | HTTP 429 + Exponential delay (anti-brute-force) |
| **Reviews & Comments (`POST /api/reviews`)** | 10 per hour | HTTP 429 + Toast: *"Please take time to craft thoughtful cinema reviews."* |
| **Reactions & Likes** | 60 per minute | HTTP 429 (anti-spam) |
| **Discovery & Search (`/api/media/*`)** | 120 per minute | HTTP 429 + Cached response fallback |

### 4.2 Content Reporting & Quarantine Pipeline

1. Any authenticated user can click **Report** on a review, comment, or custom list.
2. Select reason: *Spam*, *Harassment*, *Unmarked Spoilers*, *Hate Speech*, *Misinformation*.
3. Creates record in `public.content_reports`.
4. **Automated Shield:** If a review or comment accumulates $\ge 3$ distinct reports, a database trigger automatically sets `is_quarantined = true`. Quarantined items are immediately hidden from public feeds pending moderator review.

---

## 5. Privacy Rights, Account Deletion & Data Export

In compliance with modern privacy standards (GDPR Article 17/20, India DPDP Act 2023):

### 5.1 Single-Click Data Export (`GET /api/profiles/export`)
- Authenticated users can request an instant export of their entire cinema vault.
- Returns a structured JSON archive containing:
  - Account Profile metadata.
  - All 1–5 star ratings with timestamps.
  - All authored reviews and like counts.
  - Complete watchlist and shelf categories.
  - TV show and episode tracking records.
  - Personal cinema journal entries.
  - Custom lists and items.

### 5.2 Irreversible Account Deletion (`DELETE /api/profiles/me`)
- Users have the absolute right to erasure.
- Initiating account deletion requires password re-authentication.
- Execution calls `supabase.auth.admin.deleteUser(userId)`.
- PostgreSQL foreign key constraints (`ON DELETE CASCADE`) automatically and permanently purge:
  - Profile, settings, follows, blocks.
  - User ratings, reviews, review likes.
  - Watchlist items, journal logs, tracked shows, tracked episodes.
  - Custom lists, list items, comments, reactions, notifications.
- Zero orphaned personal data is retained.

---

## 6. Comprehensive Security Verification Test Plan

| # | Test Scenario | Execution Methodology | Expected Result | Pass Criteria |
| :- | :--- | :--- | :--- | :--- |
| **SEC-01** | Unauthorized Rating Modification | User A attempts `PATCH /api/ratings` with User B's `rating_id`. | RLS policy rejects query with 0 rows affected or 403 Forbidden. | User B's rating remains unchanged. |
| **SEC-02** | Private Profile Leakage | Unauthenticated client requests `/api/profiles/private_user/ratings`. | RLS filters out ratings (`is_private = true` and `viewer != owner`). | Empty array or 403 Forbidden returned. |
| **SEC-03** | Stored XSS Injection | User submits `<script>alert(1)</script>` in review text. | Server sanitizes payload; React renders harmless escaped text. | Zero script execution in browser. |
| **SEC-04** | Role Escalation Tampering | User submits `PATCH /api/profiles/me` with `{"role": "admin"}`. | Server validation strips `role`; RLS rejects role update. | Profile role remains `'user'`. |
| **SEC-05** | Service Role Secret Inspection | Inspect client production JS bundle for `SUPABASE_SERVICE_ROLE_KEY`. | String search across `.next/static/chunks`. | Zero matches; secret never leaves server. |
| **SEC-06** | Brute Force Protection | Script executes 20 failed login attempts in 10 seconds. | Auth rate limiter blocks IP after 5 failed attempts. | HTTP 429 Too Many Requests returned. |
| **SEC-07** | Blocked User Isolation | User A blocks User B; User B queries User A's public review. | RLS query automatically excludes records where blocker is User A. | User B cannot view User A's content. |
| **SEC-08** | Account Deletion Cascade | User deletes account; verify database for remaining records. | Query `user_ratings`, `reviews`, `watchlist_items` for deleted `user_id`. | Zero records found; complete cascade deletion. |
