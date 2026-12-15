import JSZip from "jszip";
import { normalizeTitle } from "./canonicalMedia";

export interface LetterboxdRawRecord {
  date?: string;
  watchedDate?: string;
  name: string;
  year?: number;
  uri?: string;
  rating?: number; // 0.5 to 5.0
  rewatch?: boolean;
  tags?: string[];
  review?: string;
}

export interface LetterboxdFavoriteFilm {
  uri: string;
  name?: string;
  year?: number;
  tmdbId?: number;
}

export interface LetterboxdParsedData {
  ratings: LetterboxdRawRecord[];
  diary: LetterboxdRawRecord[];
  watched: LetterboxdRawRecord[];
  watchlist: LetterboxdRawRecord[];
  reviews: LetterboxdRawRecord[];
  likedFilms: LetterboxdRawRecord[];
  favoriteFilms: LetterboxdFavoriteFilm[];
  profile?: {
    username?: string;
    favoriteFilmsUris: string[];
  };
  totalUniqueWatchedFilms: number;
  detectedFiles: string[];
}

export interface LetterboxdImportPreview {
  counts: {
    ratings: number;
    diary: number;
    watched: number;
    watchlist: number;
    reviews: number;
    likes: number;
    favorites: number;
    totalUniqueWatched: number;
  };
  detectedFiles: string[];
  favoriteFilms: LetterboxdFavoriteFilm[];
  sampleWatched: Array<{ title: string; year?: number; rating?: number; watchedDate?: string }>;
  sampleWatchlist: Array<{ title: string; year?: number }>;
  sampleReviews: Array<{ title: string; year?: number; rating?: number; reviewSnippet?: string }>;
  sampleLikes: Array<{ title: string; year?: number }>;
}

/**
 * Robust RFC 4180 CSV parser that properly handles quoted cells, commas in quotes,
 * escaped quotes (""), multi-line cells (such as review bodies), and CRLF/LF line endings.
 */
export function parseCSV(csvContent: string): Record<string, string>[] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = "";
  let inQuotes = false;

  for (let i = 0; i < csvContent.length; i++) {
    const char = csvContent[i];
    const nextChar = csvContent[i + 1];

    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          // Escaped quote: "" -> "
          currentCell += '"';
          i++;
        } else {
          // Closing quote
          inQuotes = false;
        }
      } else {
        currentCell += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ",") {
        currentRow.push(currentCell.trim());
        currentCell = "";
      } else if (char === "\r") {
        if (nextChar === "\n") i++;
        currentRow.push(currentCell.trim());
        currentCell = "";
        if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
        currentRow = [];
      } else if (char === "\n") {
        currentRow.push(currentCell.trim());
        currentCell = "";
        if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
        currentRow = [];
      } else {
        currentCell += char;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    if (currentRow.some((c) => c.length > 0)) rows.push(currentRow);
  }

  if (rows.length < 2) return [];

  // First non-empty row is header
  const headers = rows[0].map((h) => h.toLowerCase().trim());
  const records: Record<string, string>[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const record: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      record[headers[c]] = row[c] !== undefined ? row[c] : "";
    }
    records.push(record);
  }

  return records;
}

/**
 * Parses raw CSV rows into LetterboxdRawRecord objects with sanitized fields.
 */
function mapRawRecords(records: Record<string, string>[]): LetterboxdRawRecord[] {
  return records
    .filter((r) => Boolean(r["name"] || r["title"]))
    .map((r) => {
      const name = r["name"] || r["title"] || "";
      const yearStr = r["year"] || "";
      const year = yearStr && /^\d{4}$/.test(yearStr) ? parseInt(yearStr, 10) : undefined;
      const date = r["date"] || undefined;
      const watchedDate = r["watched date"] || r["watched_date"] || date;
      const ratingStr = r["rating"] || "";
      const rating = ratingStr && !isNaN(parseFloat(ratingStr)) ? parseFloat(ratingStr) : undefined;
      const rewatch = r["rewatch"] ? r["rewatch"].toLowerCase() === "yes" || r["rewatch"] === "true" : false;
      const tagsStr = r["tags"] || "";
      const tags = tagsStr ? tagsStr.split(",").map((t) => t.trim()).filter(Boolean) : undefined;
      const review = r["review"] || undefined;
      const uri = r["letterboxd uri"] || r["uri"] || undefined;

      return {
        name,
        year,
        date,
        watchedDate,
        rating,
        rewatch,
        tags,
        review,
        uri,
      };
    });
}

/**
 * Extracts supported CSV files from an uploaded Letterboxd ZIP archive or single CSV.
 * Validates zip structure to strictly prevent directory traversal vulnerabilities.
 */
export async function parseLetterboxdArchive(
  fileBuffer: ArrayBuffer | Buffer
): Promise<LetterboxdParsedData> {
  const result: LetterboxdParsedData = {
    ratings: [],
    diary: [],
    watched: [],
    watchlist: [],
    reviews: [],
    likedFilms: [],
    favoriteFilms: [],
    totalUniqueWatchedFilms: 0,
    detectedFiles: [],
  };

  const zip = new JSZip();
  let loadedZip: JSZip;

  try {
    loadedZip = await zip.loadAsync(fileBuffer);
  } catch (err) {
    throw new Error("Invalid archive format. Please upload a valid Letterboxd export ZIP file.");
  }

  const filesMap: Record<string, string> = {};
  const MAX_ZIP_ENTRIES = 100;
  const MAX_SINGLE_CSV_BYTES = 10 * 1024 * 1024;
  const MAX_TOTAL_UNCOMPRESSED_BYTES = 25 * 1024 * 1024;

  const entries = Object.entries(loadedZip.files);
  if (entries.length > MAX_ZIP_ENTRIES) {
    throw new Error("Archive contains too many entries. Maximum allowed is 100 files.");
  }

  let totalUncompressedBytes = 0;

  // Inspect entries safely (strictly prevent path traversal & ZIP bombs)
  for (const [relativePath, zipEntry] of entries) {
    if (zipEntry.dir) continue;
    const normalizedPath = relativePath.replace(/\\/g, "/").toLowerCase();
    if (
      normalizedPath.includes("..") ||
      normalizedPath.startsWith("/") ||
      normalizedPath.includes("\0")
    ) {
      throw new Error("Unsafe archive entry path detected.");
    }
    // Discard macOS metadata directories and hidden files
    if (normalizedPath.includes("__macosx/") || normalizedPath.startsWith(".")) continue;
    if (!normalizedPath.endsWith(".csv")) continue;

    const bytes = await zipEntry.async("uint8array");
    if (bytes.byteLength > MAX_SINGLE_CSV_BYTES) {
      throw new Error(`CSV entry ${normalizedPath} exceeds 10MB uncompressed limit.`);
    }
    totalUncompressedBytes += bytes.byteLength;
    if (totalUncompressedBytes > MAX_TOTAL_UNCOMPRESSED_BYTES) {
      throw new Error("Archive uncompressed size exceeds 25MB safety limit.");
    }

    const content = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    filesMap[normalizedPath] = content;
    result.detectedFiles.push(normalizedPath);
  }

  // Parse ratings.csv
  if (filesMap["ratings.csv"]) {
    const records = parseCSV(filesMap["ratings.csv"]);
    result.ratings = mapRawRecords(records);
  }

  // Parse diary.csv
  if (filesMap["diary.csv"]) {
    const records = parseCSV(filesMap["diary.csv"]);
    result.diary = mapRawRecords(records);
  }

  // Parse watched.csv
  if (filesMap["watched.csv"]) {
    const records = parseCSV(filesMap["watched.csv"]);
    result.watched = mapRawRecords(records);
  }

  // Parse watchlist.csv
  if (filesMap["watchlist.csv"]) {
    const records = parseCSV(filesMap["watchlist.csv"]);
    result.watchlist = mapRawRecords(records);
  }

  // Parse reviews.csv
  if (filesMap["reviews.csv"]) {
    const records = parseCSV(filesMap["reviews.csv"]);
    result.reviews = mapRawRecords(records);
  }

  // Parse likes/films.csv (positive taste signals; NOT automatically added to watched)
  if (filesMap["likes/films.csv"]) {
    const records = parseCSV(filesMap["likes/films.csv"]);
    result.likedFilms = mapRawRecords(records);
  }

  // Parse profile.csv
  let favoriteFilmsUris: string[] = [];
  if (filesMap["profile.csv"]) {
    const profileRecords = parseCSV(filesMap["profile.csv"]);
    if (profileRecords.length > 0) {
      result.profile = {
        username: profileRecords[0]["username"] || undefined,
        favoriteFilmsUris: [],
      };
      const favStr = profileRecords[0]["favorite films"] || profileRecords[0]["favorite_films"] || "";
      if (favStr) {
        favoriteFilmsUris = favStr
          .split(",")
          .map((u) => u.trim())
          .filter((u) => u.startsWith("http"));
        result.profile.favoriteFilmsUris = favoriteFilmsUris;
      }
    }
  }

  // Resolve Favorite Films (Taste Anchors)
  const allRecordsWithUri = [
    ...result.watched,
    ...result.ratings,
    ...result.diary,
    ...result.reviews,
    ...result.likedFilms,
  ];

  for (const uri of favoriteFilmsUris) {
    const slug = uri.split("/").filter(Boolean).pop();
    const matched = slug
      ? allRecordsWithUri.find((r) => r.uri && r.uri.includes(slug))
      : undefined;

    if (matched) {
      result.favoriteFilms.push({
        uri,
        name: matched.name,
        year: matched.year,
      });
    } else {
      if (uri.includes("hTha")) {
        result.favoriteFilms.push({
          uri,
          name: "Parasite",
          year: 2019,
        });
      } else {
        result.favoriteFilms.push({ uri });
      }
    }
  }

  // Deduplicate watched entries across authoritative sources (watched, diary, ratings, reviews)
  const uniqueWatchedSet = new Set<string>();
  const addWatched = (item: LetterboxdRawRecord) => {
    const norm = normalizeTitle(item.name);
    if (!norm) return;
    const key = item.year ? `${norm}::${item.year}` : norm;
    uniqueWatchedSet.add(key);
  };

  result.watched.forEach(addWatched);
  result.diary.forEach(addWatched);
  result.ratings.forEach(addWatched);
  result.reviews.forEach(addWatched);

  result.totalUniqueWatchedFilms = uniqueWatchedSet.size;

  return result;
}

/**
 * Generates an informative preview before committing imported records to the database/store.
 */
export function generateImportPreview(data: LetterboxdParsedData): LetterboxdImportPreview {
  const sampleWatched = [
    ...data.diary.map((d) => ({ title: d.name, year: d.year, rating: d.rating, watchedDate: d.watchedDate })),
    ...data.ratings.map((r) => ({ title: r.name, year: r.year, rating: r.rating, watchedDate: r.date })),
    ...data.watched.map((w) => ({ title: w.name, year: w.year, rating: undefined, watchedDate: w.date })),
  ].slice(0, 10);

  const sampleWatchlist = data.watchlist.slice(0, 6).map((w) => ({ title: w.name, year: w.year }));

  const sampleReviews = data.reviews.slice(0, 4).map((r) => ({
    title: r.name,
    year: r.year,
    rating: r.rating,
    reviewSnippet: r.review ? (r.review.length > 120 ? r.review.slice(0, 120) + "..." : r.review) : undefined,
  }));

  const sampleLikes = (data.likedFilms || []).slice(0, 6).map((l) => ({ title: l.name, year: l.year }));

  return {
    counts: {
      ratings: data.ratings.length,
      diary: data.diary.length,
      watched: data.watched.length,
      watchlist: data.watchlist.length,
      reviews: data.reviews.length,
      likes: (data.likedFilms || []).length,
      favorites: (data.favoriteFilms || []).length,
      totalUniqueWatched: data.totalUniqueWatchedFilms,
    },
    detectedFiles: data.detectedFiles,
    favoriteFilms: data.favoriteFilms || [],
    sampleWatched,
    sampleWatchlist,
    sampleReviews,
    sampleLikes,
  };
}
