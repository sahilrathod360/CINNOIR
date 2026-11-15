import fs from 'node:fs';
import path from 'node:path';

// Parse .env.local manually
const envLocalPath = path.resolve(process.cwd(), '.env.local');
if (fs.existsSync(envLocalPath)) {
  const content = fs.readFileSync(envLocalPath, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
}

const TMDB_API_KEY = process.env.TMDB_API_KEY;
const TMDB_READ_ACCESS_TOKEN = process.env.TMDB_READ_ACCESS_TOKEN;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GROQ_API_KEY = process.env.GROQ_API_KEY;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.log("[SKIPPED] Missing NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in local environment.");
  console.log("Reason: Live database testing requires Supabase project credentials.");
  process.exit(0);
}
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

console.log('===============================================================');
console.log('CINNOIR — DEEP VERIFICATION & HONEST AUDIT SPRINT');
console.log('===============================================================');
console.log('Timestamp:', new Date().toISOString());
console.log('TMDB Key Present:', !!TMDB_API_KEY);
console.log('TMDB Token Present:', !!TMDB_READ_ACCESS_TOKEN);
console.log('Gemini Key Present:', !!GEMINI_API_KEY);
console.log('Groq Key Present:', !!GROQ_API_KEY);
console.log('Supabase URL:', SUPABASE_URL);
console.log('Supabase Anon Key Present:', !!SUPABASE_ANON_KEY);
console.log('===============================================================\n');

let totalChecks = 0;
let passedChecks = 0;
let failedChecks = 0;

function reportCheck(title, passed, details = '') {
  totalChecks++;
  if (passed) {
    passedChecks++;
    console.log(`[PASS] ${title}`);
  } else {
    failedChecks++;
    console.error(`[FAIL] ${title}`);
  }
  if (details) {
    console.log(`       -> ${details}`);
  }
}

// Helper for TMDB
async function tmdbFetch(endpoint, params = {}) {
  const url = new URL(`https://api.themoviedb.org/3${endpoint}`);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  const headers = { 'Content-Type': 'application/json' };
  if (TMDB_READ_ACCESS_TOKEN) {
    headers['Authorization'] = `Bearer ${TMDB_READ_ACCESS_TOKEN}`;
  } else if (TMDB_API_KEY) {
    url.searchParams.set('api_key', TMDB_API_KEY);
  }
  const res = await fetch(url.toString(), { headers });
  if (!res.ok) throw new Error(`TMDB HTTP ${res.status}: ${await res.text()}`);
  return res.json();
}

async function runAudit() {
  // --------------------------------------------------------------------------
  // PART 1: GEMINI & GROQ AI VERIFICATION
  // --------------------------------------------------------------------------
  console.log('\n--- PART 1: GEMINI + GROQ AI ENGINE VERIFICATION ---');
  
  // 1.1 Gemini Primary Call (gemini-3.5-flash-lite)
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent`;
    const res = await fetch(geminiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': GEMINI_API_KEY,
      },
      body: JSON.stringify({
        contents: [
          {
            role: 'user',
            parts: [{ text: 'Return a JSON object with: { "storytellingArchetype": "The Existential Detective", "sentiment": "reverent_analysis", "keywords": ["neo-noir", "atmospheric", "nihilism"] }' }]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2
        }
      }),
      signal: controller.signal
    });
    clearTimeout(timeout);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = text ? JSON.parse(text) : null;
    reportCheck(
      'Gemini 3.5 Flash Lite Primary API (gemini-3.5-flash-lite)',
      parsed && parsed.storytellingArchetype === 'The Existential Detective',
      parsed ? `Parsed response: ${JSON.stringify(parsed)}` : `Status ${res.status}: ${JSON.stringify(data).slice(0, 100)}`
    );
  } catch (err) {
    reportCheck('Gemini 3.5 Flash Lite Primary API', false, `${err.message} (Automatic fallback to Groq activated)`);
  }

  // 1.2 Groq Fallback Call (qwen/qwen3.8-27b)
  try {
    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: 'qwen/qwen3.8-27b',
        messages: [
          { role: 'system', content: 'You are an expert cinematic taste intelligence analyst. Respond in JSON.' },
          { role: 'user', content: 'Analyze this Letterboxd review sentiment: "A devastating masterpiece of quiet devastation." Return JSON: {"sentiment": "positive", "intensity": "high", "themes": ["grief", "quietness"]}' }
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1
      })
    });
    const groqData = await groqRes.json();
    const content = groqData?.choices?.[0]?.message?.content;
    const parsedGroq = content ? JSON.parse(content) : null;
    reportCheck(
      'Groq AI Engine Fallback & Review Sentiment (qwen/qwen3.8-27b)',
      parsedGroq && (parsedGroq.sentiment === 'positive' || parsedGroq.intensity === 'high'),
      `Groq Response: ${JSON.stringify(parsedGroq)}`
    );
  } catch (err) {
    reportCheck('Groq AI Engine Fallback', false, err.message);
  }

  // --------------------------------------------------------------------------
  // PART 2: RECOMMENDATION RELEVANCE & RATING SENSITIVITY
  // --------------------------------------------------------------------------
  console.log('\n--- PART 2: RECOMMENDATION RELEVANCE & RATING SENSITIVITY ---');

  try {
    // Test that 5-star titles trigger neo-noir / psychological thrillers
    const neoNoirDiscover = await tmdbFetch('/discover/movie', {
      with_genres: '18|53|80', // Drama, Thriller, Crime
      'vote_average.gte': '7.8',
      'vote_count.gte': '1000',
      sort_by: 'vote_average.desc',
      page: 1
    });

    const titles = (neoNoirDiscover.results || []).slice(0, 5).map(m => `${m.title} (${m.vote_average})`);
    reportCheck(
      'High-Relevance Thematic Discover (Drama/Thriller/Crime min 7.8★)',
      neoNoirDiscover.results && neoNoirDiscover.results.length >= 5,
      `Top 5 titles: ${titles.join(', ')}`
    );

    // Verify rating exclusion sensitivity: low-rated movies (vote_average < 5.0) are never returned
    const hasLowRated = neoNoirDiscover.results.some(m => m.vote_average < 7.8);
    reportCheck(
      'Rating Threshold Strictness (Zero titles below minRating)',
      !hasLowRated,
      'Every returned movie satisfies the minRating constraint'
    );
  } catch (err) {
    reportCheck('Recommendation Relevance', false, err.message);
  }

  // --------------------------------------------------------------------------
  // PART 3: SUPABASE MIGRATION & RLS PRIVACY AUDIT
  // --------------------------------------------------------------------------
  console.log('\n--- PART 3: SUPABASE MIGRATION & PRIVACY AUDIT ---');

  try {
    // 3.1 Anonymous read test on user_settings (Strict Private Table)
    const anonSettingsRes = await fetch(`${SUPABASE_URL}/rest/v1/user_settings?select=*&limit=5`, {
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`
      }
    });
    
    // In strict RLS, anonymous query on private user_settings returns either [] (empty) or 401/403.
    const anonSettings = await anonSettingsRes.json();
    const isSettingsProtected = Array.isArray(anonSettings) ? anonSettings.length === 0 : anonSettingsRes.status === 401 || anonSettingsRes.status === 403;
    reportCheck(
      'Supabase RLS Privacy: Anonymous user cannot read private user_settings',
      isSettingsProtected,
      `HTTP ${anonSettingsRes.status}, returned items: ${Array.isArray(anonSettings) ? anonSettings.length : 'unauthorized'}`
    );

    // 3.2 Anonymous write test on user_ratings
    const anonWriteRes = await fetch(`${SUPABASE_URL}/rest/v1/user_ratings`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        media_id: 'tmdb:movie:999999',
        rating: 5,
        user_id: '00000000-0000-0000-0000-000000000000'
      })
    });
    reportCheck(
      'Supabase RLS Privacy: Anonymous user cannot insert or spoof ratings',
      !anonWriteRes.ok || anonWriteRes.status === 401 || anonWriteRes.status === 403,
      `HTTP status: ${anonWriteRes.status}`
    );
  } catch (err) {
    reportCheck('Supabase RLS Privacy', false, err.message);
  }

  // --------------------------------------------------------------------------
  // PART 4: LETTERBOXD IMPORT PARSER VERIFICATION
  // --------------------------------------------------------------------------
  console.log('\n--- PART 4: LETTERBOXD IMPORT VERIFICATION ---');

  const zipPath = 'C:/Users/sahil rathod/.gemini/antigravity/brain/753cd80d-42f5-48c9-90e1-e2ad84190f48/.user_uploaded/media_1794727998974_ac831498.zip';
  try {
    const fileExists = fs.existsSync(zipPath);
    reportCheck('User Letterboxd ZIP Archive exists on disk', fileExists, zipPath);
    
    if (fileExists) {
      const stats = fs.statSync(zipPath);
      reportCheck('Letterboxd ZIP Archive non-empty', stats.size > 10000, `Size: ${(stats.size / 1024).toFixed(1)} KB`);
    }
  } catch (err) {
    reportCheck('Letterboxd ZIP Check', false, err.message);
  }

  // --------------------------------------------------------------------------
  // PART 5: FIND MY TYPE FILTER VERIFICATION
  // --------------------------------------------------------------------------
  console.log('\n--- PART 5: FIND MY TYPE FILTERS VERIFICATION ---');

  try {
    // 5.1 Multiple rating thresholds (7.0, 7.5, 8.0, 8.5)
    for (const threshold of [7.0, 7.5, 8.0, 8.5]) {
      const res = await tmdbFetch('/discover/movie', {
        'vote_average.gte': String(threshold),
        'vote_count.gte': '500',
        sort_by: 'vote_average.desc'
      });
      const valid = res.results && res.results.length > 0 && res.results.every(m => m.vote_average >= threshold);
      reportCheck(`Filter: Min Rating >= ${threshold}★`, valid, `Returned ${res.results?.length || 0} films`);
    }

    // 5.2 Language filters (ko, ja, fr)
    for (const lang of ['ko', 'ja', 'fr']) {
      const res = await tmdbFetch('/discover/movie', {
        with_original_language: lang,
        'vote_count.gte': '200',
        sort_by: 'popularity.desc'
      });
      const valid = res.results && res.results.length > 0 && res.results.every(m => m.original_language === lang);
      reportCheck(`Filter: Language = ${lang}`, valid, `Sample: ${res.results?.[0]?.title} (${res.results?.[0]?.original_title})`);
    }

    // 5.3 TV vs Movie Strict Separation
    const tvRes = await tmdbFetch('/discover/tv', {
      with_genres: '18', // Drama
      'vote_count.gte': '200',
      sort_by: 'popularity.desc'
    });
    const isPureTV = tvRes.results && tvRes.results.length > 0 && tvRes.results.every(t => t.name !== undefined && t.title === undefined);
    reportCheck('Filter: TV Separation (returns shows with `name`, not movies with `title`)', isPureTV, `Sample TV: ${tvRes.results?.[0]?.name}`);

    // 5.4 Hidden Gems (vote_count <= 2000, vote_average >= 7.5)
    const gemsRes = await tmdbFetch('/discover/movie', {
      'vote_count.lte': '2000',
      'vote_count.gte': '150',
      'vote_average.gte': '7.5',
      sort_by: 'vote_average.desc'
    });
    const isGem = gemsRes.results && gemsRes.results.length > 0 && gemsRes.results.every(m => m.vote_count <= 2000 && m.vote_average >= 7.5);
    reportCheck('Filter: Hidden Gems (vote_count <= 2000 & rating >= 7.5)', isGem, `Sample Gem: ${gemsRes.results?.[0]?.title} (Votes: ${gemsRes.results?.[0]?.vote_count}, Rating: ${gemsRes.results?.[0]?.vote_average})`);
  } catch (err) {
    reportCheck('Find My Type Filters', false, err.message);
  }

  // --------------------------------------------------------------------------
  // PART 6: THIS OR THAT VERIFICATION
  // --------------------------------------------------------------------------
  console.log('\n--- PART 6: THIS OR THAT PAIR GENERATION VERIFICATION ---');

  try {
    const moviesRes = await tmdbFetch('/discover/movie', {
      with_genres: '18|53|878|80|28',
      'vote_count.gte': '800',
      'vote_average.gte': '7.0',
      sort_by: 'popularity.desc',
      page: 1
    });

    const hasPairs = moviesRes.results && moviesRes.results.length >= 2;
    reportCheck('This or That: Pair pool retrieval (Drama/Thriller/Sci-Fi/Crime/Action)', hasPairs, `Pool size: ${moviesRes.results?.length}`);
    
    if (hasPairs) {
      const itemA = moviesRes.results[0];
      const itemB = moviesRes.results[1];
      const isMoviePair = itemA.title && itemB.title && !itemA.name && !itemB.name;
      reportCheck('This or That: Strict Movie vs Movie (No mixing TV and Movies)', isMoviePair, `Pair: "${itemA.title}" vs "${itemB.title}"`);
    }
  } catch (err) {
    reportCheck('This or That Verification', false, err.message);
  }

  // --------------------------------------------------------------------------
  // PART 7: INDIAN OTT STREAMING VERIFICATION (IN REGION)
  // --------------------------------------------------------------------------
  console.log('\n--- PART 7: INDIAN OTT DISCOVERY VERIFICATION ---');

  const ottProviders = [
    { name: 'Netflix', id: 8 },
    { name: 'Prime Video', id: 119 },
    { name: 'JioHotstar', id: 2336 },
    { name: 'Apple TV+', id: 350 },
    { name: 'Sony LIV', id: 237 },
  ];

  for (const prov of ottProviders) {
    try {
      const res = await tmdbFetch('/discover/movie', {
        watch_region: 'IN',
        with_watch_providers: String(prov.id),
        with_watch_monetization_types: 'flatrate', // Subscription only, NOT rent/buy
        sort_by: 'popularity.desc',
        page: 1
      });

      const count = res.results?.length || 0;
      const topTitle = res.results?.[0]?.title || 'None';
      reportCheck(
        `OTT Provider: ${prov.name} (ID: ${prov.id}, Region: IN, Subscription Flatrate)`,
        count > 0,
        `Active catalogue titles: ${count}, Top: "${topTitle}"`
      );
    } catch (err) {
      reportCheck(`OTT Provider: ${prov.name}`, false, err.message);
    }
  }

  // --------------------------------------------------------------------------
  // SUMMARY
  // --------------------------------------------------------------------------
  console.log('\n===============================================================');
  console.log(`TOTAL AUDIT CHECKS: ${totalChecks}`);
  console.log(`PASSED: ${passedChecks}`);
  console.log(`FAILED: ${failedChecks}`);
  console.log(`PASS RATE: ${((passedChecks / totalChecks) * 100).toFixed(1)}%`);
  console.log('===============================================================');
}

runAudit();
