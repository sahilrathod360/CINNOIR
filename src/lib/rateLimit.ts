import type { SupabaseClient } from "@supabase/supabase-js";

const buckets = new Map<string, { count: number; resetAt: number }>();

export type DurableRateLimitScope = "ai-chat" | "find-my-type";

/**
 * Lightweight in-memory sliding-window rate limiter.
 * Periodically prunes expired buckets to keep memory bounded.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();

  if (buckets.size > 5000) {
    for (const [k, v] of buckets.entries()) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Enforces fixed, account-bound limits through PostgreSQL for authenticated
 * sessions. Guests retain the process-local burst shield because the durable
 * RPC is deliberately unavailable to the anonymous database role.
 */
export async function checkDurableRateLimit(
  supabase: SupabaseClient,
  localKey: string,
  scope: DurableRateLimitScope,
  maxRequests: number,
  windowMs: number
): Promise<{ allowed: boolean; retryAfterSec: number; durable: boolean }> {
  const local = checkRateLimit(localKey, maxRequests, windowMs);
  if (!local.allowed) {
    return { ...local, durable: false };
  }

  try {
    const { data, error } = await supabase.rpc("consume_user_rate_limit", {
      p_scope: scope,
    });
    if (!error && Array.isArray(data) && data.length > 0) {
      const row = data[0] as { allowed?: boolean; retry_after_sec?: number };
      return {
        allowed: Boolean(row.allowed),
        retryAfterSec: Number(row.retry_after_sec || 0),
        durable: true,
      };
    }
  } catch {
    // Guests and environments without the migration use the local burst shield.
  }

  return { ...local, durable: false };
}
