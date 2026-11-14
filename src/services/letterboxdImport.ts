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

export interface LetterboxdParsedData {
  ratings: LetterboxdRawRecord[];
  diary: LetterboxdRawRecord[];
  watched: LetterboxdRawRecord[];
  watchlist: LetterboxdRawRecord[];
  reviews: LetterboxdRawRecord[];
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
    totalUniqueWatched: number;
  };
  detectedFiles: string[];
  sampleWatched: Array<{ title: string; year?: number; rating?: number; watchedDate?: string }>;
  sampleWatchlist: Array<{ title: string; year?: number }>;
  sampleReviews: Array<{ title: string; year?: number; rating?: number; reviewSnippet?: string }>;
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

  // Inspect entries safely
  for (const [relativePath, zipEntry] of Object.entries(loadedZip.files)) {
    if (zipEntry.dir) continue;
    // Discard macOS metadata directories
    if (relativePath.includes("__MACOSX/") || relativePath.startsWith(".")) continue;

    // Sanitize filename to prevent directory traversal
    const fileName = relativePath.replace(/\\/g, "/").split("/").pop()?.toLowerCase();
    if (!fileName || !fileName.endsWith(".csv")) continue;

    const content = await zipEntry.async("string");
    filesMap[fileName] = content;
    result.detectedFiles.push(fileName);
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

  // Deduplicate watched entries across watched, diary, ratings, and reviews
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

  return {
    counts: {
      ratings: data.ratings.length,
      diary: data.diary.length,
      watched: data.watched.length,
      watchlist: data.watchlist.length,
      reviews: data.reviews.length,
      totalUniqueWatched: data.totalUniqueWatchedFilms,
    },
    detectedFiles: data.detectedFiles,
    sampleWatched,
    sampleWatchlist,
    sampleReviews,
  };
}
