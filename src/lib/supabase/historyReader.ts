import type { SupabaseClient } from "@supabase/supabase-js";

export function createHistoryReader(supabase: SupabaseClient, userId: string, complete: boolean) {
  const historyCount = complete ? { count: "exact" as const } : undefined;
  // Supabase caps response sizes. Keep a stable order across pages and reject
  // incomplete reads instead of returning titles hidden on a later page.
  return async function history<Columns extends string>(table: string, columns: Columns, order = ["id"]) {
    const query = () => {
      const request = supabase.from(table).select(columns, historyCount).eq("user_id", userId);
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
