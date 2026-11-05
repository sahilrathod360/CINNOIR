# CINNOIR — Zero-Cost Deployment Architecture & Free-Tier Blueprint (Phase 0)

**Date:** November 5, 2026  
**Architect:** Principal Software Architect & DevOps Engineer  
**Budgetary Constraint:** STRICTLY ₹0 (Zero Paid Subscriptions, Zero Credit Cards, Zero Surprise Invoices)  
**Hosting Model:** Serverless Next.js on Vercel Hobby + Supabase Free Tier  

---

## 1. Hosting Platform Evaluation for CINNOIR

We evaluated viable free hosting platforms against the real requirements of the existing CINNOIR codebase (Next.js 16.4.4 App Router, React 19, Server Components, Route Handlers, and WebGL Three.js client rendering).

| Evaluation Criteria | Vercel (Hobby Tier) | Netlify (Starter Tier) | Cloudflare Pages | Render (Free Tier) |
| :--- | :--- | :--- | :--- | :--- |
| **Next.js 16 App Router Support** | **Native First-Party Support** | Supported via OpenNext adapter | Requires Edge runtime (`@cloudflare/next-on-pages`) | Node.js Docker container |
| **Server Route Handlers** | Automatic zero-config serverless | Supported | Limited (Node.js API compatibility quirks) | Supported |
| **Bandwidth (Monthly)** | **100 GB** (Free) | 100 GB (Free) | Unlimited | 100 GB |
| **Serverless Invocations** | 1,000,000 Edge / 100 GB-hrs | 125,000 requests | Unlimited workers (100k/day) | Free instance spins down after 15m |
| **Cold Start Latency** | Instant (~50–150ms) | Low (~200ms) | Instant (<10ms) | **Severe (50+ second spin-up)** |
| **Image Optimization** | 1,000 source images/month | 2,500 transformations | Cloudflare Images (Paid add-on) | Manual sharp in Docker |
| **Credit Card Requirement** | **NO credit card required** | NO credit card required | NO credit card required | NO credit card required |
| **Cost Risk Assessment** | Hard-capped; no automatic billing | Hard-capped | Free plan has rate caps | Hard-capped |
| **Verdict** | **OPTIMAL CHOICE** | Secondary Alternative | Incompatible with some Node packages | Unacceptable cold starts |

### Recommended Decision: Vercel Hobby Tier
Vercel is the primary maintainer of Next.js. Deploying CINNOIR to Vercel Hobby provides zero-configuration builds, automatic ISR cache propagation, optimal Edge CDN distribution, and 100% compatibility with React 19 and Next.js 16 without needing translation adapters.

---

## 2. Supabase Free Tier Quota & Capacity Budgeting

Supabase provides the entire backend infrastructure (Database, Auth, Storage, Realtime) on their permanent Free Tier without requiring a credit card:

| Resource | Free Tier Quota | Estimated CINNOIR Consumption | Capacity Runway |
| :--- | :--- | :--- | :--- |
| **PostgreSQL Database Storage** | **500 MB** | ~12 MB for 1,000 active users with 50,000 ratings | $\approx 25,000$ active users before approaching 500MB |
| **Monthly Active Users (MAU)** | **50,000 MAU** | 500 – 5,000 users initially | 10x headroom |
| **Supabase Storage (Buckets)** | **500 MB** | Avatar images & custom list banners | $\approx 5,000$ optimized avatars at 100 KB each |
| **Concurrent Realtime Connections** | **200 Concurrent WebSockets** | Peak concurrent active listeners | Ample for organic community traffic |
| **Database Bandwidth (Egress)** | **2 GB per month** | ~300 MB/month with selective fields | Well within limits |

### 2.1 Database Storage Math (500 MB Breakdown)

To ensure the 500 MB limit is never breached:
- 1 `media_items` row $\approx$ 1.2 KB (10,000 cached movies/shows = **12 MB**).
- 1 `user_ratings` row $\approx$ 64 bytes (100,000 ratings = **6.4 MB**).
- 1 `reviews` row $\approx$ 500 bytes (10,000 written reviews = **5.0 MB**).
- 1 `tracked_episodes` row $\approx$ 48 bytes (200,000 tracked episodes = **9.6 MB**).
- 1 `profiles` row $\approx$ 400 bytes (10,000 profiles = **4.0 MB**).
- Indexes and overhead $\approx$ 30 MB.
- **Total Projected Storage for 10,000 users:** **~67 MB** (only 13.4% of the 500 MB free allocation).

### 2.2 Inactivity Pausing Safeguard

> [!WARNING]
> **Supabase Free Project Pausing:** Supabase pauses free-tier databases if there is zero database activity for 7 consecutive days.

**Zero-Cost Solution:**
Create a free GitHub Action (`.github/workflows/keepalive.yml`) that executes once every 48 hours to make a single lightweight `GET /api/media/trending` request or pings a Supabase health check endpoint. This ensures the database stays continuously warm and active for ₹0.

---

## 3. Transactional Email Strategy (Zero Cost)

User registration, email confirmation, and password resets require transactional email delivery.

| Email Provider | Free Tier Allocation | Credit Card Required? | Notes |
| :--- | :--- | :--- | :--- |
| **Supabase Default SMTP** | Rate-limited (3–4 emails/hour) | No | Intended only for testing; easily rate-limited in production. |
| **Resend** | **3,000 emails/month (100/day)** | **NO** | First-class modern developer API; easy SMTP configuration in Supabase. |
| **Brevo (Sendinblue)** | **300 emails/day (9,000/month)** | **NO** | Generous daily volume; supports custom domain SPF/DKIM. |

### Recommended Solution: Resend Free Tier
Configure Resend as the custom SMTP provider inside the Supabase Auth settings. 3,000 emails per month is more than sufficient for user signups and password recovery on a growing community platform without spending a single rupee.

---

## 4. External API Quota Shields & Circuit Breakers

| Provider | Free Limit | Failure Mode if Exceeded | Engineered Zero-Cost Safeguard |
| :--- | :--- | :--- | :--- |
| **The Movie Database (TMDB)** | Fair use (~40 req/s) | HTTP 429 Too Many Requests | In-memory Next.js cache + 6-hour database cache in `provider_cache`. |
| **Watchmode** | **1,000 requests/month** | HTTP 402 Payment Required | **1. Persistent 72-hour DB cache.**<br>**2. Immediate automatic fallback to TMDB watch providers.**<br>**3. Informative UI empty state.** Zero crashes. |
| **TVmaze** | ~20 req / 10s | HTTP 429 | 24-hour cache in `provider_cache` for schedules. |

---

## 5. Step-by-Step Zero-Cost Deployment Runbook

### Step 1: Provision Free Supabase Project
1. Log in to [supabase.com](https://supabase.com) using GitHub.
2. Click **New Project** -> Select Region (e.g. `ap-south-1` Mumbai or `eu-central-1` Frankfurt).
3. Set a strong database password.
4. Go to **Project Settings** -> **API** and copy:
   - Project URL -> `NEXT_PUBLIC_SUPABASE_URL`
   - Anon Public Key -> `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Service Role Key -> `SUPABASE_SERVICE_ROLE_KEY` (Store securely).

### Step 2: Apply Database Migrations
1. Open the Supabase **SQL Editor**.
2. Run the migration scripts from `CINNOIR_DATABASE_DESIGN.md` in sequence:
   - DDL schema tables, constraints, indexes, triggers, and RLS policies.
3. Confirm all tables appear in the Table Editor with RLS shields active.

### Step 3: Configure Auth & Resend SMTP
1. In Supabase Dashboard -> **Authentication** -> **URL Configuration**:
   - Set Site URL to your production domain (e.g. `https://cinnoir.vercel.app`).
   - Add redirect URL: `https://cinnoir.vercel.app/api/auth/callback`.
2. In **SMTP Settings**:
   - Enable Custom SMTP using Resend API credentials (`smtp.resend.com`, port 465, user `resend`, pass `<resend_api_key>`).

### Step 4: Deploy to Vercel
1. Push `C:\CINNOIR` repository to GitHub.
2. In [vercel.com](https://vercel.com), import the Git repository.
3. In **Environment Variables**, add:
   - `NEXT_PUBLIC_APP_URL` = `https://your-cinnoir.vercel.app`
   - `NEXT_PUBLIC_SUPABASE_URL` = `<supabase_project_url>`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = `<supabase_anon_key>`
   - `SUPABASE_SERVICE_ROLE_KEY` = `<supabase_service_role_key>`
   - `TMDB_READ_ACCESS_TOKEN` = `<your_tmdb_token>`
   - `TMDB_API_KEY` = `<your_tmdb_key>`
   - `WATCHMODE_API_KEY` = `<your_watchmode_key>`
4. Click **Deploy**. Vercel will run `npm run build` and publish the live production site.
