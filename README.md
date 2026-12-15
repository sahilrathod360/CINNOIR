# CINNOIR

**Every story leaves a mark.**

CINNOIR is a cinema and television intelligence, tracking, and discovery platform built with Next.js, TypeScript, Supabase, and multi-source catalogue verification. Rather than acting as a generic metadata wrapper, CINNOIR combines strict movie/TV canonical identity separation, season-level tracking and ratings, evidence-based taste modelling, and natural-language discovery grounded in verified catalogue records.

---

## Release Status

- **Production (`main`):** `bd27405` — [https://cinnoir.vercel.app](https://cinnoir.vercel.app)
- **Active Release Candidate (`intel/cinnoir-quality`):** `546cfcc` + security/documentation hardening — **Preview verified**; awaiting explicit production migration approval and two-account QA sign-off before merging to `main`.
- **Android (`android/`, `android-shell/`):** Capacitor shell targeting the hosted web backend (**INCOMPLETE / NOT RELEASED** — requires local Android SDK compilation and device testing).

---

## Key Capabilities

| Feature | Status | Description |
| --- | --- | --- |
| **Find My Type** | Implemented & Live-Evaluated | Multi-stage recommendation engine (`Precision@5: 0.940`, `NDCG@10: 0.995` across 100 live evaluation requests) with strict movie/TV separation, plot/negation filters, title-reference retrieval, diversity reranking, and watched-title exclusions. |
| **AI Chat Curator** | Implemented & Live-Verified | Retrieval-first Gemini & Groq curator with deterministic fallback; validates all recommendations against live TMDB data and discloses unverifiable requests (e.g. third-party dubbing). |
| **Movie & TV Details** | Implemented & Verified | Instant hero rendering via direct TMDB CDN (`w342`/`w500`/`w1280`), progressive non-blocking Wikidata awards, OMDb external ratings (IMDb/RT/Metacritic), Watchmode India/global streaming availability, and independent season selectors. |
| **NOIRTRACKER** | Implemented | Strictly opt-in episode/season progress and release countdown tracker. Marking a title watched never implicitly creates a tracker record. |
| **Discover & Universal Search** | Implemented & Verified | Multi-genre AND filtering, country/language/year/rating/runtime filters, `Cmd+K` search palette with IndexedDB cache and `AbortController` cancellation. |
| **This or That & Taste DNA** | Implemented | Pairwise category-matched taste learning and evidence-based Taste DNA summaries without fabricated compatibility percentages. |
| **Letterboxd Atomic Import** | Implemented (DB Migration Pending) | Staged ZIP/CSV parser with ZIP-bomb & path-traversal protection, TMDB identity reconciliation, and single-transaction PostgreSQL RPC replacement (`replace_letterboxd_import`). |
| **Calendar & Cinema News** | Implemented | Region-aware TMDB theatrical/streaming/TV schedule and RSS-aggregated cinema news with 14-day freshness filtering and rumour/confirmed badges. |
| **PWA & Offline Shell** | Implemented | Web manifest, versioned service worker (`cinnoir-static-v4`) that bypasses private `/api/*` routes, and offline public navigation fallback. |

---

## Technology Stack

- **Frontend:** Next.js 16.4.6 (App Router, Webpack), React 19, TypeScript 5, Tailwind CSS v4, Lucide Icons, locally bundled Cinzel & Plus Jakarta Sans fonts
- **State & Caching:** SWR, Zustand, IndexedDB (`publicCatalogCache`), Next.js ISR/CDN caching
- **Backend & Database:** Next.js Route Handlers, Supabase (PostgreSQL, Auth, Row-Level Security)
- **External Providers:** TMDB (catalogue & CDN artwork), OMDb (IMDb/RT/Metacritic), Watchmode (streaming), Wikidata SPARQL (awards), TVmaze (episode metadata), Google Gemini & Groq (optional AI parsing/chat)
- **Mobile / PWA:** Service Worker (`public/sw.js`), Capacitor 9 (`android-shell/`, `android/`)
- **Hosting:** Vercel

---

## Architecture Overview

```mermaid
flowchart LR
  User["Browser / PWA / Mobile"] -->|"SWR + Zustand + IndexedDB"| NextApp["Next.js 16 App Router"]
  User -->|"Direct CDN (w185/w342/w500/w1280)"| TMDBImg["image.tmdb.org"]
  NextApp -->|"Authenticated RLS + RPC"| Supabase["Supabase Auth & Postgres"]
  NextApp -->|"Server-Only Keys"| Providers["TMDB / OMDb / Watchmode / Wikidata / RSS"]
  NextApp -->|"Sanitized Taste Context Only"| AI["Gemini / Groq + Deterministic Fallback"]
```

---

## Getting Started

```bash
git clone https://github.com/sahilrathod360/CINNOIR.git
cd CINNOIR
npm install
cp .env.example .env.local
# Populate .env.local with your TMDB and Supabase keys (see GUIDEME.md)
npm run dev
```

For production verification:

```bash
npx next typegen
npx tsc --noEmit
npm run build
npx next start -p 3005
```

---

## Documentation

- **[GUIDEME.md](./GUIDEME.md)** — Complete developer handbook, architecture, environment variables, schema ER diagram, API reference, testing, deployment, troubleshooting, and AI agent handover rules.
- **[SECURITY.md](./SECURITY.md)** — Security architecture, credential handling, database RLS, privacy disclosures, incident response, and known limitations.
- **[CINNOIR_RECOVERY.md](./CINNOIR_RECOVERY.md)** — Active release-gate ledger and recovery history.
- **[docs/archive/](./docs/archive/)** — Historical audit reports, checklists, and roadmaps.

---

## Limitations & Pending Gates

1. **Pending Production Migrations:** `supabase/migrations/20261208000001_atomic_letterboxd_import.sql` and `20261210000001_restrict_social_lookup_permissions.sql` require explicit production approval before merging to `main`.
2. **Two-Account Live Auth/Privacy QA:** Live disposable-account end-to-end verification in the isolated QA project remains pending test inbox setup.
3. **Android APK:** Host lacks Android SDK (`ANDROID_HOME`); no `.apk` binary has been compiled or tested on device.
4. **ESLint Baseline Debt:** Pre-existing `set-state-in-effect` and `no-explicit-any` warnings/errors remain in untouched legacy files outside the active release diff.

---

## Credits & Licensing

- **Film & TV Metadata / Artwork:** [TMDB](https://www.themoviedb.org/) (this product uses the TMDB API but is not endorsed or certified by TMDB).
- **External Scores & Streaming:** [OMDb](https://www.omdbapi.com/), [Watchmode](https://api.watchmode.com/), [TVmaze](https://www.tvmaze.com/), and [Wikidata](https://www.wikidata.org/).
- **Fonts:** Cinzel & Plus Jakarta Sans under the SIL Open Font License (`src/app/fonts/`).
- **Project Licence:** No open-source licence has been declared in this repository; all rights remain with the repository owner unless a `LICENSE` file is added.
