export class SupabaseConfigError extends Error {
  constructor(public readonly missingVars: string[]) {
    super(`Supabase configuration missing: ${missingVars.join(", ")}. Please configure in environment or .env.local.`);
    this.name = "SupabaseConfigError";
  }
}

export function normalizeSupabaseUrl(rawUrl: string): string {
  try {
    const trimmed = rawUrl.trim();
    const parsed = new URL(trimmed);
    return parsed.origin;
  } catch {
    return rawUrl.trim().replace(/\/+$/, "").replace(/\/rest\/v1\/?$/, "");
  }
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(url && anonKey);
}

export function getSupabaseConfig(): { supabaseUrl: string; supabaseAnonKey: string } {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  const missing: string[] = [];
  if (!supabaseUrl) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!supabaseAnonKey) missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");

  if (missing.length > 0) {
    throw new SupabaseConfigError(missing);
  }

  return {
    supabaseUrl: normalizeSupabaseUrl(supabaseUrl!),
    supabaseAnonKey: supabaseAnonKey!,
  };
}
