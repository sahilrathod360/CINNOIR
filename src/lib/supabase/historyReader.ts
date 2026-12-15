import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";

interface HistoryRows {
  user_library_items: {
    id: string; media_id: string; media_type: "movie" | "tv"; tmdb_id?: number;
    title: string; release_year?: number; poster_path?: string; backdrop_path?: string;
    genres?: string[]; overview?: string; rating?: number; watched_date?: string;
    is_watched: boolean; is_liked?: boolean; is_favorite?: boolean; in_watchlist?: boolean;
    rewatch?: boolean; review_text?: string; letterboxd_uri?: string;
    import_source?: "letterboxd" | "manual" | "tmdb"; created_at?: string; updated_at?: string;
  };
  user_ratings: { media_id: string; rating: number; rated_at?: string };
  reviews: { media_id: string; rating: number; review_text?: string };
  cinema_journal_entries: { media_id: string; rating?: number; watched_on?: string; logged_notes?: string };
  tracked_movies: { media_id: string; is_watched: boolean };
  tracked_shows: { media_id: string; status?: string };
  tracked_episodes: { media_id: string };
  watchlist_items: { media_id: string; status: string };
  user_season_ratings: { tv_tmdb_id: number; rating?: number; watched_date?: string; is_watched: boolean };
}

type HistoryReader = <K extends keyof HistoryRows>(table: K, columns: string, order?: string[]) =>
  Promise<{ data: HistoryRows[K][]; error: PostgrestError | null; count: number | null }>;

export function createHistoryReader(supabase: SupabaseClient, userId: string, complete: boolean): HistoryReader {
  const historyCount = complete ? { count: "exact" as const } : undefined;
  // Supabase caps response sizes. Keep a stable order across pages and reject
  // incomplete reads instead of returning titles hidden on a later page.
  return async function history<K extends keyof HistoryRows>(table: K, columns: string, order = ["id"]) {
    const query = () => {
      const request = supabase.from(table).select<string, HistoryRows[K]>(columns, historyCount).eq("user_id", userId);
      if (historyCount) for (const field of order) request.order(field);
      return request;
    };
    const first = await query();
    const rows = first.data ?? [];
    if (historyCount && !first.error && first.count != null) {
      while (rows.length < first.count) {
        if (!rows.length) throw new Error("Viewing history is temporarily unavailable");
        const page = await query().range(rows.length, Math.min(first.count, rows.length + 1000) - 1);
        if (page.error || !page.data?.length || page.count !== first.count) {
          throw new Error("Viewing history is temporarily unavailable");
        }
        rows.push(...page.data);
      }
      if (rows.length !== first.count) throw new Error("Viewing history is temporarily unavailable");
    }
    return { data: rows, error: first.error, count: first.count };
  };
}
