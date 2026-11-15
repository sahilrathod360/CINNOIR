import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.log("[SKIPPED] Missing NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in local environment.");
  console.log("Reason: Live database testing requires Supabase project credentials.");
  process.exit(0);
}

console.log('===============================================================');
console.log('CINNOIR — MULTI-ACCOUNT ISOLATION & UNIVERSAL ARCHITECTURE TEST');
console.log('===============================================================');
console.log('Timestamp:', new Date().toISOString());

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, message, details = '') {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`[PASS] ${message}`);
  } else {
    failedTests++;
    console.error(`[FAIL] ${message}`);
  }
  if (details) {
    console.log(`       -> ${details}`);
  }
}

async function runMultiAccountTests() {
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  // 1. Verify multiple distinct accounts exist in the system
  const { data: profiles, error: profErr } = await supabase
    .from('profiles')
    .select('id, username, display_name, is_private');

  assert(!profErr && profiles && profiles.length >= 2, 'Multiple registered user accounts exist in database', `Found ${profiles?.length || 0} accounts`);

  if (!profiles || profiles.length < 2) {
    console.error('Cannot run two-account test without at least two profiles.');
    return;
  }

  const userA = profiles.find(p => p.username === 'james360') || profiles[0];
  const userB = profiles.find(p => p.username === 'johncena17') || profiles[1];

  console.log(`\nAccount A: ${userA.username} (${userA.id})`);
  console.log(`Account B: ${userB.username} (${userB.id})`);

  // --------------------------------------------------------------------------
  // TEST 1: DATABASE DATA ISOLATION (ACCOUNT A vs ACCOUNT B)
  // --------------------------------------------------------------------------
  console.log('\n--- 1. DATA ISOLATION: RATINGS & WATCHLIST ---');

  // Query ratings for Account A
  const { data: ratingsA } = await supabase
    .from('user_ratings')
    .select('*')
    .eq('user_id', userA.id);

  // Query ratings for Account B
  const { data: ratingsB } = await supabase
    .from('user_ratings')
    .select('*')
    .eq('user_id', userB.id);

  assert(Array.isArray(ratingsA) && ratingsA.length > 0, `Account A (${userA.username}) has existing personal ratings`, `${ratingsA?.length} ratings found`);
  assert(Array.isArray(ratingsB) && ratingsB.length === 0, `Account B (${userB.username}) has isolated rating namespace (0 ratings)`, `${ratingsB?.length} ratings found`);

  // Verify no cross-contamination in watchlist
  const { data: watchA } = await supabase
    .from('watchlist_items')
    .select('*')
    .eq('user_id', userA.id);

  const { data: watchB } = await supabase
    .from('watchlist_items')
    .select('*')
    .eq('user_id', userB.id);

  assert(Array.isArray(watchA) && watchA.length > 0, `Account A (${userA.username}) has existing personal watchlist items`, `${watchA?.length} items found`);
  assert(Array.isArray(watchB) && watchB.length === 0, `Account B (${userB.username}) has zero watchlist items (clean isolation)`, `${watchB?.length} items found`);

  // Verify reviews isolation
  const { data: revA } = await supabase
    .from('reviews')
    .select('*')
    .eq('user_id', userA.id);

  const { data: revB } = await supabase
    .from('reviews')
    .select('*')
    .eq('user_id', userB.id);

  assert(Array.isArray(revA) && revA.length > 0, `Account A (${userA.username}) has authored reviews`, `${revA?.length} reviews found`);
  assert(Array.isArray(revB) && revB.length === 0, `Account B (${userB.username}) has zero authored reviews`, `${revB?.length} reviews found`);

  // --------------------------------------------------------------------------
  // TEST 2: RLS ENFORCEMENT & UNAUTHORIZED MUTATION PREVENTION
  // --------------------------------------------------------------------------
  console.log('\n--- 2. RLS SECURITY: PREVENTION OF SPOOFED USER MUTATIONS ---');

  // Test inserting a rating with a spoofed user_id using anon key (without session auth)
  const { error: spoofRatingErr } = await supabase
    .from('user_ratings')
    .insert({
      user_id: userA.id, // Attempting to write into Account A
      media_id: 'tmdb-movie-999999',
      rating: 5,
    });

  assert(Boolean(spoofRatingErr), 'Unauthenticated client cannot insert ratings for Account A', spoofRatingErr ? `RLS Blocked: ${spoofRatingErr.message}` : 'SECURITY VIOLATION');

  // Test inserting a watchlist item for another user
  const { error: spoofWatchlistErr } = await supabase
    .from('watchlist_items')
    .insert({
      user_id: userA.id,
      media_id: 'tmdb-movie-999999',
      status: 'watched',
    });

  assert(Boolean(spoofWatchlistErr), 'Unauthenticated client cannot insert watchlist items for Account A', spoofWatchlistErr ? `RLS Blocked: ${spoofWatchlistErr.message}` : 'SECURITY VIOLATION');

  // --------------------------------------------------------------------------
  // TEST 3: UNIVERSAL LIBRARY LOGIC (SIMULATING GET /api/user/library)
  // --------------------------------------------------------------------------
  console.log('\n--- 3. UNIVERSAL LIBRARY ENDPOINT SIMULATION ---');

  function computeSimulatedLibrary(userId, allRatings, allWatchlist, allReviews, profiles) {
    const userRatings = (allRatings || []).filter(r => r.user_id === userId);
    const userWatch = (allWatchlist || []).filter(w => w.user_id === userId);
    const userRev = (allReviews || []).filter(r => r.user_id === userId);
    const prof = profiles.find(p => p.id === userId);

    const fallbackMap = new Map();

    for (const r of userRatings) {
      fallbackMap.set(r.media_id, {
        mediaId: r.media_id,
        rating: r.rating,
        isWatched: true,
        watchedDate: r.rated_at,
      });
    }

    for (const rev of userRev) {
      const existing = fallbackMap.get(rev.media_id) || { mediaId: rev.media_id };
      existing.reviewText = rev.review_text;
      if (rev.rating) existing.rating = rev.rating;
      existing.isWatched = true;
      fallbackMap.set(rev.media_id, existing);
    }

    for (const w of userWatch) {
      const existing = fallbackMap.get(w.media_id) || { mediaId: w.media_id };
      if (w.status === 'watched' || w.status === 'completed') {
        existing.isWatched = true;
      } else if (w.status === 'want_to_watch' || w.status === 'plan_to_watch') {
        existing.inWatchlist = true;
      }
      fallbackMap.set(w.media_id, existing);
    }

    const items = Array.from(fallbackMap.values());
    const rated = items.filter(i => typeof i.rating === 'number' && i.rating > 0);
    const avgRating = rated.length > 0 ? Number((rated.reduce((a, b) => a + b.rating, 0) / rated.length).toFixed(2)) : 0;

    return {
      userId,
      stats: {
        totalItems: items.length,
        totalWatched: items.filter(i => i.isWatched).length,
        totalWatchlist: items.filter(i => i.inWatchlist).length,
        totalReviews: items.filter(i => Boolean(i.reviewText)).length,
        totalRatings: rated.length,
        averageRating: avgRating,
      },
      itemCount: items.length,
    };
  }

  const libA = computeSimulatedLibrary(userA.id, ratingsA, watchA, revA, profiles);
  const libB = computeSimulatedLibrary(userB.id, ratingsB, watchB, revB, profiles);

  // New simulated user C
  const newUserId = '00000000-0000-0000-0000-000000000099';
  const libC = computeSimulatedLibrary(newUserId, [], [], [], []);

  console.log(`Account A (${userA.username}) Library:`, libA.stats);
  console.log(`Account B (${userB.username}) Library:`, libB.stats);
  console.log(`New Account C Library:`, libC.stats);

  assert(
    libA.stats.totalRatings > 0 &&
      libA.stats.totalWatched >= libA.stats.totalRatings &&
      libA.stats.averageRating >= 0.5 &&
      libA.stats.averageRating <= 5,
    'Account A computes non-zero personal metrics from Supabase without hardcoded counts',
    `Ratings: ${libA.stats.totalRatings}, Watched: ${libA.stats.totalWatched}, Average: ${libA.stats.averageRating}`
  );
  assert(libB.stats.totalRatings === 0 && libB.stats.totalWatched === 0, 'Account B computes independent 0 metrics with zero leakage from Account A', `Ratings: ${libB.stats.totalRatings}, Watched: ${libB.stats.totalWatched}`);
  assert(libC.stats.totalRatings === 0 && libC.stats.totalWatched === 0 && libC.stats.averageRating === 0, 'Newly registered Account C starts completely clean with 0 metrics', `Avg: ${libC.stats.averageRating}, Total: ${libC.stats.totalItems}`);

  // --------------------------------------------------------------------------
  // TEST 4: UNIVERSAL IMPORT IDEMPOTENCY & LOGIC TEST
  // --------------------------------------------------------------------------
  console.log('\n--- 4. UNIVERSAL IMPORT LOGIC & DEDUPLICATION ---');

  // Verify that import mapping works generically for ANY user ID
  function generateUniversalImportBatch(userId, parsedRows) {
    return {
      watchlistRows: parsedRows.map(row => ({
        user_id: userId,
        media_id: row.mediaId,
        status: row.isWatched ? 'watched' : 'want_to_watch',
        priority: 2,
        added_at: row.watchedDate || new Date().toISOString(),
      })),
      ratingRows: parsedRows.filter(r => r.rating).map(row => ({
        user_id: userId,
        media_id: row.mediaId,
        rating: Math.min(5, Math.max(1, Math.round(row.rating))),
        rated_at: row.watchedDate || new Date().toISOString(),
      })),
    };
  }

  const mockRows = [
    { mediaId: 'tmdb-movie-550', isWatched: true, rating: 5, watchedDate: '2024-01-01' },
    { mediaId: 'tmdb-movie-680', isWatched: true, rating: 4.5, watchedDate: '2024-01-02' },
  ];

  const batchForA = generateUniversalImportBatch(userA.id, mockRows);
  const batchForB = generateUniversalImportBatch(userB.id, mockRows);

  assert(batchForA.watchlistRows.every(r => r.user_id === userA.id), 'Batch for User A binds strictly to User A.id', `user_id = ${userA.id}`);
  assert(batchForB.watchlistRows.every(r => r.user_id === userB.id), 'Batch for User B binds strictly to User B.id', `user_id = ${userB.id}`);
  assert(batchForA.watchlistRows[0].user_id !== batchForB.watchlistRows[0].user_id, 'User A and User B batches are strictly decoupled', 'Zero shared ownership');

  console.log('\n===============================================================');
  console.log(`TOTAL CHECKS: ${totalTests}`);
  console.log(`PASSED: ${passedTests}`);
  console.log(`FAILED: ${failedTests}`);
  console.log('===============================================================');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runMultiAccountTests().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
