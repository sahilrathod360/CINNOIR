# CINNOIR Developer & Maintenance Handbook (`GUIDEME.md`)

---

## A. Project Introduction

CINNOIR is a Next.js App Router entertainment intelligence platform for film and television discovery, season-level rating/reviewing, opt-in episode tracking (`NOIRTRACKER`), and personalised recommendations (`Find My Type`, `AI Chat`, `Taste DNA`, `This or That`).

### Core Architectural Principles
1. **Canonical Movie/TV Identity:** Movie and TV TMDB numeric IDs collide (e.g., movie `1396` vs TV `1396`). All internal records use typed canonical keys (`tmdb-movie-<id>`, `tmdb-tv-<id>`, or `letterboxd-<slug>`).
2. **Tracking Isolation:** Marking a title watched or adding it to Watchlist never creates `NOIRTRACKER` records. Tracking is strictly opt-in inside `/noirtracker`.
3. **Honest Metadata:** Missing external ratings (IMDb/RT/Metacritic), awards, runtimes, or dubbing availability are never fabricated.
4. **Zero Paid Infrastructure:** Uses free-tier TMDB, OMDb, Watchmode, Wikidata SPARQL, TVmaze, Gemini, Groq, Supabase, and Vercel.

---

## B. Technology Stack

| Layer | Technology | Version / Notes |
| --- | --- | --- |
| Framework | Next.js (App Router, Webpack) | `16.4.6` |
| UI Runtime | React / React DOM | `19.x` |
| Language | TypeScript | `5.x` |
| Styling | Tailwind CSS | `v4` (`@tailwindcss/postcss`) |
| State & Caching | Zustand, SWR, IndexedDB | `publicCatalogCache.ts` + `CinnoirDataProvider.tsx` |
| Database & Auth | Supabase (Postgres + Auth + RLS) | `@supabase/ssr` |
| AI Providers | Google Gemini + Groq | `gemini-3.5-flash-lite`, `openai/gpt-oss-20b` + deterministic fallback |
| Mobile / PWA | Service Worker + Capacitor | `public/sw.js` (`cinnoir-static-v4`), `@capacitor/cli` `9.1.1` |

---

## C. Complete Folder Structure

```text
CINNOIR/
├── android/ & android-shell/     # Capacitor Android launcher shell (SDK required for APK)
├── docs/archive/                 # Historical audit reports, roadmaps, and checklists
├── public/                       # Manifest, sw.js, icons, static assets
├── scripts/                      # Verification, evaluation, security & QA test suites
├── supabase/migrations/          # Ordered SQL schema, RLS, index, and RPC migrations
└── src/
    ├── app/                      # Next.js App Router pages and /api/* route handlers
    │   ├── api/                  # Auth, AI, Media, User, Social, Collections, Notifications
    │   ├── fonts/                # Locally bundled Cinzel & Plus Jakarta Sans (OFL)
    │   ├── movie/[slug]/         # Movie detail SSR + MovieDetailClient
    │   ├── tv/[slug]/            # TV detail SSR + TVDetailClient (season selector)
    │   ├── find-my-type/         # Personalised discovery UI
    │   ├── noirtracker/          # Opt-in episode & release tracker
    │   ├── discover/             # Multi-genre AND catalogue explorer
    │   └── profile/[username]/   # Own & external public/private profile views
    ├── components/               # Reusable UI (home/, layout/, media/, profile/, auth/, pwa/)
    ├── hooks/                    # Shared React hooks (useHydrated, etc.)
    ├── lib/                      # Awards, news, rateLimit, publicCatalogCache, supabase/
    ├── services/                 # Core engines: tmdb, findMyTypeEngine, aiProvider, plotFilter,
    │                             # watchedExclusion, centralTasteEngine, letterboxdImport/Replacement
    ├── store/                    # Zustand store (useCinnoirStore.ts)
    └── types/                    # Shared TypeScript interfaces
```

---

## D. Prerequisites

- **Node.js:** `20.x` or `22.x` LTS
- **npm:** `10.x`+
- **Git:** `2.40`+
- **Optional (Android APK only):** JDK `21`, Android Studio / Android SDK (API `37`, `ANDROID_HOME` configured)

---

## E. Local Setup

```bash
git clone https://github.com/sahilrathod360/CINNOIR.git
cd CINNOIR
npm install
cp .env.example .env.local
```

Run commands:
```bash
npm run dev                  # Local development server (port 3000)
npx next typegen             # Generate Next.js route types
npx tsc --noEmit             # Strict TypeScript check
npm run lint                 # ESLint check
npm run build                # Production Webpack build
npx next start -p 3005       # Local production server
```

---

## F. Environment Variables

| Variable | Scope | Required | Provider | Behaviour When Missing |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Public + Server | Yes | Supabase | Auth & DB queries fail (`SupabaseConfigError`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public + Server | Yes | Supabase | Auth & DB queries fail |
| `NEXT_PUBLIC_APP_URL` | Public | Recommended | Self | Auth redirects fall back to request origin |
| `TMDB_API_KEY` | Server-only | Yes | TMDB | Catalogue endpoints return empty/unavailable |
| `TMDB_READ_ACCESS_TOKEN` | Server-only | Recommended | TMDB | Falls back to `TMDB_API_KEY` query auth |
| `OMDB_API_KEY` | Server-only | Optional | OMDb | IMDb/RT/Metacritic show unavailable |
| `WATCHMODE_API_KEY` | Server-only | Optional | Watchmode | Streaming providers show unavailable |
| `GEMINI_API_KEY` | Server-only | Optional | Google AI | Falls back to Groq or deterministic parser |
| `GROQ_API_KEY` | Server-only | Optional | Groq | Falls back to deterministic parser |
| `SUPABASE_SERVICE_ROLE_KEY` | Script-only | Optional | Supabase | Only for local QA/admin scripts; never bundle |

---

## G. Supabase Setup

1. Create separate Supabase projects for **Production** and **QA** (`cinnoir-qa`).
2. Apply SQL migrations in `supabase/migrations/` in chronological timestamp order (`20261105000001` through `20261210000001`).
3. Configure Auth Site URL and Redirect URLs (`/api/auth/callback`, `/auth/reset-password`).
4. Keep **RLS enabled** on all tables; never disable RLS or expose `service_role` in client code.
5. Note pending production migrations: `20261208000001_atomic_letterboxd_import.sql` and `20261210000001_restrict_social_lookup_permissions.sql`.

---

## H. External API Setup

- **TMDB:** Free API key/token; respect rate limits; image CDN (`image.tmdb.org`) served directly via `unoptimized` Next `<Image>` at `w185`, `w342`, `w500`, `w780`, `w1280`.
- **Wikidata SPARQL (`src/lib/awards.ts`):** `7000ms` timeout, in-flight coalescing, 24h positive/empty cache, 15m error cooldown.
- **OMDb / Watchmode / TVmaze:** Server-only calls with timeouts and `s-maxage=3600, stale-while-revalidate=86400`.

---

## I. AI Architecture (`src/services/aiProvider.ts`, `src/app/api/ai/chat/route.ts`)

1. **Provider Chain:** `GeminiProvider` -> `GroqProvider` -> `deterministicQueryParser` (within `7000ms` deadline + 1 retry on 429/5xx).
2. **Grounding:** AI Chat executes **retrieval-first** TMDB discovery (`p1`, `p2`, `p3`, title references) and instructs the LLM to recommend **only** verified TMDB candidates.
3. **Privacy:** Never sends emails, tokens, passwords, or user UUIDs to AI providers.

---

## J. Recommendation Engine (`src/services/findMyTypeEngine.ts`)

Multi-stage pipeline:
- **Stage A (Intent):** Parses language, country, genres, excluded genres, year range, runtime (`<= 120m`), and plot/negation rules (`plotFilter.ts`), while avoiding false language locks on `"not necessarily <language>"`.
- **Stage B (Retrieval):** TMDB `/discover` + extra pages + `/recommendations` & `/similar` from up to 4 taste anchors (`profiles` favourites, `>= 4.5★` season ratings, library ratings) + explicit prompt title references (`similar to <title>`).
- **Stage C (Eligibility):** Strict media type, `WatchedExclusionEngine` + `accountExclusion`, `excludedGenreIds`, year, rating, runtime, country, language, and `plotFilter`.
- **Stage D–E (Ranking & Diversity):** Scores genre/theme/trait/director/origin/anchor evidence, then caps franchise stems (`<= 2`) and single anchors (`<= 4`) in the top 10.

---

## K. Database Schema

```mermaid
erDiagram
  profiles ||--o{ user_library_items : owns
  profiles ||--o{ watchlist_items : owns
  profiles ||--o{ user_ratings : owns
  profiles ||--o{ reviews : writes
  profiles ||--o{ user_season_ratings : owns
  profiles ||--o{ user_season_reviews : writes
  profiles ||--o{ tracked_shows : tracks
  profiles ||--o{ tracked_episodes : logs
  profiles ||--o{ tracked_movies : tracks
  profiles ||--o{ collections : curates
  profiles ||--o{ notifications : receives
  profiles ||--|| user_taste_profiles : computes
```

Key tables use `user_id` foreign keys referencing `public.profiles(id) ON DELETE CASCADE`, with RLS enforcing `auth.uid() = user_id`.

---

## L. API Reference (Selected Core Routes)

| Route | Methods | Auth | Purpose | Rate Limit / Cache |
| --- | --- | --- | --- | --- |
| `/api/auth/login`, `/signup`, `/logout` | `POST` | Public / Session | Auth lifecycle | `no-store` |
| `/api/media/find-my-type` | `POST` | Optional (strict server history if authed) | Personalised recommendations | `no-store` |
| `/api/ai/chat` | `GET`, `POST`, `DELETE` | Optional / Authed for history | Grounded AI curator | `no-store` |
| `/api/user/import-letterboxd` | `POST` | Required (`401`) | Staged parse + atomic RPC replacement | `5 req / 5m` per user, `no-store` |
| `/api/user/tracker`, `/watchlist`, `/ratings` | `GET`, `POST`, `DELETE` | Required (`401`) | Personal library & tracker CRUD | `no-store` |
| `/api/user/profile-stats` | `GET` | Required (`401`) | Aggregated movie/TV/season stats | `no-store` |
| `/api/media/discover`, `/movie-details/*`, `/tv-details/*` | `GET` | Public | Catalogue metadata | `s-maxage=600` |
| `/api/media/awards`, `/external-ratings` | `GET` | Public | Progressive secondary metadata | `s-maxage=3600` |

Example request (`POST /api/media/find-my-type`):
```json
{
  "mediaType": "movie",
  "filters": { "mediaType": "movie", "naturalQuery": "Korean revenge thrillers", "minRating": 7.5 }
}
```

---

## M. Feature Workflows

- **Mark Watched:** Updates `user_library_items` + `userRatings` + Profile stats; removes item from Watchlist and normal recommendations; **never** writes to `tracked_shows`/`tracked_movies`.
- **Letterboxd Replacement:** Parses & validates ZIP (`<= 25MB`, `<= 100` entries, no `..`) -> resolves TMDB IDs -> executes single PostgreSQL transaction `replace_letterboxd_import` (preserves `import_source <> 'letterboxd'`).

---

## N. Caching & Performance

- **SWR (`CinnoirDataProvider.tsx`):** Deduplicates `/api/collections`, `/api/profiles/me`, `/api/user/season-ratings`, `/api/user/tracker`; `clearPrivateSwrCache()` runs on logout/account switch.
- **IndexedDB (`publicCatalogCache.ts`):** Caches public catalogue endpoints only (`details` 24h, `discover` 30m, `calendar` 15m, `search` 5m) with bounded eviction.
- **Direct TMDB CDN:** Hero backdrops (`w1280`), detail posters (`w500`), grid posters (`w342`), cast/thumbs (`w185`) bypass `/_next/image`.

---

## O. Design System

- **Palette (`src/app/globals.css`):** Obsidian `#07080A` canvas, Carbon `#0E1013` surfaces, `rgba(255,255,255,0.08)` hairlines, Ivory `#F2EFE9`, Silver `#969BA3`, Cinema Crimson `#A62633` / `#791B24`, Gold `#C8A96E` for ratings.
- **Typography:** Locally bundled `Cinzel` (display) & `Plus Jakarta Sans` (UI/body).
- **Motion & Background:** GPU-composited `LazyLivingBackground` (`cinnoirDriftA`/`B`) + `cinnoir-ken-burns`, paused on `document.hidden` and disabled for `prefers-reduced-motion: reduce`.

---

## P. Testing

```bash
npm run test:library-profile                                        # Profile/library unit checks
npm run test:ai                                                     # AI parser & mocked fallback
npx tsx --env-file=.env.local scripts/test-live-ai.mjs              # Live Gemini + Groq APIs
npx tsx scripts/test-media-identity.mjs                             # Movie/TV ID collision tests
npx tsx scripts/test-beta-regressions.mjs                           # Phase 1-2 beta regressions
npx tsx scripts/test-beta-phase2.mjs                                # Metadata & exclusion fixtures
npx tsx scripts/test-watchlist-simplification.mjs                   # Watchlist rules
npx tsx scripts/test-letterboxd-atomic.mjs                          # 10 atomic/rollback checks
npx tsx --env-file=.env.local scripts/test-rebuild-regressions.mjs  # Calendar/Mood/Episode checks
npx tsx --env-file=.env.local scripts/test-this-or-that.mjs         # Live matchup pairing audit
npx tsx --env-file=.env.local scripts/test-recommendation-quality.mjs # 10 profile checks
npx tsx --env-file=.env.local scripts/eval-recommendations-100.mjs  # 100-request live benchmark
npx tsx --env-file=.env.local scripts/test-security-hardening.mjs   # Bundle secret & header scan
```

---

## Q. Deployment & Rollback

- **Branches:** `main` (production `https://cinnoir.vercel.app`); feature/release branches trigger Vercel previews.
- **Env Scopes:** Ensure preview branches targeting QA Supabase do not mix production Supabase credentials.
- **Rollback:** In Vercel Deployments, re-promote the last verified `READY` production deployment (e.g., `bd27405` / `dpl_FJFmdUJqQqhdXqijG8scJZ4GuvAd`), or run `git revert <merge-commit>` on `main`.

---

## R. PWA & Android

- **PWA:** `public/manifest.webmanifest` + `public/sw.js` (`cinnoir-static-v4`, private route bypass).
- **Android (`android-shell/`, `android/`):** Run `npx cap sync android`, then build via `cd android && ./gradlew assembleDebug` (requires JDK 21 + Android SDK `ANDROID_HOME`). Not yet built/verified on device.

---

## S. Security & Privacy

See [SECURITY.md](./SECURITY.md) for full OWASP, RLS, AI privacy, and credential-rotation procedures.

---

## T. Troubleshooting

- **Missing `.next/types` in `tsc`:** Run `npx next typegen` before `npx tsc --noEmit`.
- **`503` on `/api/media/find-my-type` in Preview:** Verify `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set for the Vercel `preview` environment.
- **TMDB / Wikidata timeouts:** Check provider keys in `.env.local` and network egress; `awards.ts` uses a 15m error cooldown to avoid hammering Wikidata.

---

## U. Maintenance Guide

- Update dependencies via `npm update` / targeted `npm audit fix` (never `--force` blindly).
- Add new SQL changes only as additive, timestamped files in `supabase/migrations/`.
- Run the full test & build suite (`P`) before every merge to `main`.

---

## V. AI Agent Handover Rules

1. **Preserve user data:** Never mutate real accounts or run unapproved production migrations.
2. **Verify actual state:** Check `git status`, `git branch -a`, and deployed commits before editing.
3. **Never expose secrets:** Never print `.env.local` values or commit credentials.
4. **Never touch InsightLens:** Strictly out of bounds.
5. **No paid infrastructure:** Keep all integrations within free tiers.
6. **Honest reporting:** Only mark checks `VERIFIED WORKING` after running them on the exact commit.
