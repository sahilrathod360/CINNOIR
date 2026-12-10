"use client";

export type CatalogCacheCategory = "details" | "discover" | "calendar" | "search";

const TTL_MS: Record<CatalogCacheCategory, number> = {
  details: 24 * 60 * 60 * 1000, // 24h for movie/TV/person metadata
  discover: 30 * 60 * 1000, // 30m for discover/recommendation batches
  calendar: 15 * 60 * 1000, // 15m for regional release schedules
  search: 5 * 60 * 1000, // 5m for search results
};

const DB_NAME = "cinnoir-public-catalog-v1";
const STORE_NAME = "entries";
const MAX_L1_ENTRIES = 120;
const MAX_IDB_ENTRIES = 250;

interface CacheRecord<T = unknown> {
  key: string;
  category: CatalogCacheCategory;
  data: T;
  storedAt: number;
}

const memoryCache = new Map<string, CacheRecord>();
const inFlightRequests = new Map<string, Promise<unknown>>();

function openCatalogDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "key" });
          store.createIndex("storedAt", "storedAt", { unique: false });
        } else {
          const store = req.transaction?.objectStore(STORE_NAME);
          const cursorRequest = store?.openCursor(IDBKeyRange.bound("mood:", "mood:￿"));
          if (cursorRequest) cursorRequest.onsuccess = () => {
            const cursor = cursorRequest.result;
            if (!cursor) return;
            cursor.delete();
            cursor.continue();
          };
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readIdbRecord<T>(key: string): Promise<CacheRecord<T> | null> {
  const db = await openCatalogDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as CacheRecord<T>) || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIdbRecord<T>(record: CacheRecord<T>): Promise<void> {
  const db = await openCatalogDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    store.put(record);

    // Bounded eviction if entry count exceeds MAX_IDB_ENTRIES
    const countReq = store.count();
    countReq.onsuccess = () => {
      if (countReq.result > MAX_IDB_ENTRIES) {
        const idx = store.index("storedAt");
        let toDelete = countReq.result - MAX_IDB_ENTRIES;
        idx.openCursor().onsuccess = (ev) => {
          const cursor = (ev.target as IDBRequest<IDBCursorWithValue | null>).result;
          if (cursor && toDelete > 0) {
            cursor.delete();
            toDelete--;
            cursor.continue();
          }
        };
      }
    };
  } catch {
    // Gracefully ignore quota errors
  }
}

function setL1Record<T>(record: CacheRecord<T>) {
  if (memoryCache.size >= MAX_L1_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey) memoryCache.delete(oldestKey);
  }
  memoryCache.set(record.key, record);
}

export async function getCachedPublicData<T>(
  key: string,
  category: CatalogCacheCategory
): Promise<{ data: T; isFresh: boolean } | null> {
  const ttl = TTL_MS[category];
  const mem = memoryCache.get(key) as CacheRecord<T> | undefined;
  if (mem) {
    return { data: mem.data, isFresh: Date.now() - mem.storedAt < ttl };
  }
  const idb = await readIdbRecord<T>(key);
  if (idb) {
    setL1Record(idb);
    return { data: idb.data, isFresh: Date.now() - idb.storedAt < ttl };
  }
  return null;
}

export async function setCachedPublicData<T>(
  key: string,
  category: CatalogCacheCategory,
  data: T
): Promise<void> {
  const record: CacheRecord<T> = {
    key,
    category,
    data,
    storedAt: Date.now(),
  };
  setL1Record(record);
  await writeIdbRecord(record);
}

/**
 * Deduplicated, IndexedDB-backed stale-while-revalidate fetcher for PUBLIC catalog endpoints.
 * Never use this for authenticated/private user endpoints.
 */
export async function fetchPublicWithCache<T>(
  key: string,
  url: string,
  category: CatalogCacheCategory,
  signal?: AbortSignal
): Promise<{ data: T; fromCache: boolean; isStale: boolean }> {
  const cached = await getCachedPublicData<T>(key, category);
  signal?.throwIfAborted();
  if (cached && cached.isFresh) {
    return { data: cached.data, fromCache: true, isStale: false };
  }

  const doFetch = async (): Promise<T> => {
    const existing = inFlightRequests.get(key) as Promise<T> | undefined;
    if (existing) return existing;

    // One navigation can abandon its result without cancelling a request shared
    // by another mounted consumer or the background cache refresh.
    const reqPromise = fetch(url, { signal: AbortSignal.timeout(10_000) })
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = (await res.json()) as T;
        await setCachedPublicData(key, category, json);
        return json;
      })
      .finally(() => {
        inFlightRequests.delete(key);
      });

    inFlightRequests.set(key, reqPromise);
    return reqPromise;
  };

  if (cached) {
    // Return stale cached data immediately and refresh in background
    void doFetch().catch(() => {});
    return { data: cached.data, fromCache: true, isStale: true };
  }

  const freshData = await doFetch();
  signal?.throwIfAborted();
  return { data: freshData, fromCache: false, isStale: false };
}
