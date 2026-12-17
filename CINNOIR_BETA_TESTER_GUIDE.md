# CINNOIR — Closed Beta Tester Guide

Welcome to the **CINNOIR Closed Beta** (`https://cinnoir.vercel.app`).  
This guide explains how to join, what to test over our 14-day closed beta, known limitations, and how to report feedback.

---

## 1. Accessing & Registering
1. Open **`https://cinnoir.vercel.app`** on desktop or mobile (Chrome, Safari, or Edge).
2. Optional PWA install: Use **Install CINNOIR** in the footer (or your browser's *Add to Home Screen* / *Install App* prompt).
3. Click **Sign In** -> **Create Account**, register with a **real email address**, and confirm your email before signing in.
4. Complete onboarding (display name, username, and optional favourite titles).

---

## 2. What to Test
- **Navbar & Navigation**: Desktop header (`Home`, `Discover`, `Find My Type`, `NOIRTRACKER`, `More`, `Search`, `Watchlist`, `Notifications`, circular profile avatar dropdown with Theme Switcher & Sign Out) and mobile bottom bar + full-height menu sheet.
- **Discover & Search**: Switch strictly between `Movies` and `TV Shows`, test multi-genre/country/language/year/rating filters, and search titles, actors, and directors.
- **Find My Type & AI Chat**: Try natural-language prompts (e.g., *"Korean revenge thrillers"*, *"Detective series"*), mark recommendations as watched (verify they leave recommendations and do **not** auto-start NOIRTRACKER), and test `Surprise Me` + feedback buttons.
- **Detail Pages & Season Tracking**: Rate/review movies, rate/review individual TV seasons, and check trailers, streaming providers, cast, and awards.
- **NOIRTRACKER & Road to Doomsday**: Track ongoing series episode-by-episode and verify viewing time & completion stats.
- **Collections, Watchlist & Social**: Create public/private collections, follow/block test friends, like/comment on reviews, and test private profile visibility.
- **Letterboxd Import**: Upload a real Letterboxd `.zip` export, inspect the preview, commit, and verify watched/rating counts.

---

## 3. Known Limitations & Privacy
- **Cold-Load Speed**: First visit to some movie/TV detail pages (`4–7s`) or broad Discover category queries (`~5s`) may feel slow before caches warm up.
- **Strict Discovery Filters**: Combining many narrow filters or exclusions in Find My Type can occasionally return few or zero results (by design, CINNOIR avoids padding with unrelated filler).
- **Web Only**: Android native APK is not part of this beta; use the web app or installable PWA.
- **Privacy**: Your profile is public unless you enable **Private Profile** in Settings. When using AI features (`Ask CINNOIR` / `AI Chat`), only your query and high-level taste summary are sent to AI providers — never your email, password, or session tokens.

---

## 4. Reporting Issues
Use the **Beta Feedback** button in the website footer (categorized by Bug, Inaccurate Recommendation, Incorrect Metadata, Slow Performance, Authentication, UI/Mobile, or General — returns a `FB-...` reference ID), or include the following on GitHub Issues (`https://github.com/sahilrathod360/CINNOIR/issues`):
- **Bug**: Page URL, device/browser, steps to reproduce, expected vs. actual behavior, and a screenshot if visual.
- **Inaccurate Recommendation**: Exact prompt/filters used, titles returned, and why they mismatched your taste.
- **Performance Problem**: Page URL, network type (Wi-Fi / 4G), and whether it happened on first load or repeat navigation.

---

## 5. 14-Day Closed Beta Plan (5–10 Testers)
- **Days 1–3 (Onboarding & Core Browsing)**: Register, confirm email, set profile privacy, browse `/`, `/discover`, and `/movie` + `/tv` detail pages on mobile and desktop.
- **Days 4–6 (Library, Letterboxd & Watchlist)**: Import a Letterboxd archive (or rate 10+ titles manually), test watchlist add/remove, and verify Profile statistics.
- **Days 7–9 (Discovery & AI)**: Run 10+ queries in `Find My Type`, `AI Chat`, `Moods`, and `This or That`; log any watched-title leakage or weak matches.
- **Days 10–12 (TV Tracking & Social)**: Track 2+ series in `NOIRTRACKER`, add season ratings/reviews, follow another tester, and test private profile / blocking.
- **Days 13–14 (Offline/PWA & Final Feedback)**: Install as PWA, test switching pages on slow/interrupted mobile network, and submit final bug/UX summary.
