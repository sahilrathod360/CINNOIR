import type { SupabaseClient, User } from "@supabase/supabase-js";

export interface UserProfileRow {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string;
  bio?: string;
  location?: string;
  favorite_genres?: string[];
  favorite_movie_ids?: string[];
  favorite_tv_ids?: string[];
  is_private?: boolean;
  role?: string;
  is_banned?: boolean;
}

/**
 * Universally ensures that a row exists in `public.profiles` for any authenticated user.
 * Resolves the foreign key constraint across all dependent user tables (watchlist_items,
 * user_ratings, reviews, tracked_movies, user_library_items).
 * 
 * Strict Security & Concurrency Guarantees:
 * 1. Read-first: Returns existing profile immediately without executing any writes.
 * 2. Error distinction: Distinguishes genuinely missing profiles from database/network errors.
 * 3. Privilege escalation immune: Never passes `role` or `is_banned` in insert payload.
 * 4. Safe insertion: Uses `.insert()` instead of upsert to physically prevent field overwrites.
 * 5. Concurrent first login: Catches primary key conflict (23505 pkey) and re-fetches safely.
 * 6. Username collision proof: Catches unique constraint conflict (23505 username) and appends UUID suffix.
 */
export async function ensureUserProfile(
  supabase: SupabaseClient,
  user: User
): Promise<UserProfileRow | null> {
  if (!user || !user.id) return null;

  // 1. Check if profile already exists
  const { data: existingProfile, error: fetchErr } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  // If a database/network error occurs during select, abort immediately to prevent accidental overwrites
  if (fetchErr) {
    console.error("ensureUserProfile: fetch error, aborting to prevent overwrite:", fetchErr.message);
    return null;
  }

  // Profile already exists: return immediately without modifying anything
  if (existingProfile) {
    return existingProfile as UserProfileRow;
  }

  // 2. Synthesize clean username and display name from user metadata or email
  const rawUsername =
    user.user_metadata?.username ||
    user.email?.split("@")[0] ||
    `cine_${user.id.slice(0, 6)}`;

  // Clean username to satisfy `CONSTRAINT username_format_check CHECK (username ~* '^[a-zA-Z0-9_]{3,30}$')`
  let cleanUsername = rawUsername.replace(/[^a-zA-Z0-9_]/g, "");
  if (cleanUsername.length < 3) {
    cleanUsername = `cine_${user.id.slice(0, 6)}`;
  }
  cleanUsername = cleanUsername.slice(0, 30);

  const displayName =
    user.user_metadata?.display_name ||
    user.user_metadata?.name ||
    cleanUsername;

  const avatarUrl = user.user_metadata?.avatar_url || "";

  // 3. Insert initial profile row (strictly never overwrites, never passes role or is_banned)
  let targetUsername = cleanUsername;
  let createdProfile: UserProfileRow | null = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error: insertErr } = await supabase
      .from("profiles")
      .insert({
        id: user.id,
        username: targetUsername,
        display_name: displayName,
        avatar_url: avatarUrl,
      })
      .select()
      .maybeSingle();

    if (!insertErr && data) {
      createdProfile = data as UserProfileRow;
      break;
    }

    if (insertErr) {
      // Case A: Concurrent insertion already created the row (primary key conflict)
      if (
        insertErr.code === "23505" &&
        (insertErr.message?.includes("profiles_pkey") || insertErr.message?.includes("id"))
      ) {
        const { data: reFetched } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .maybeSingle();
        if (reFetched) {
          createdProfile = reFetched as UserProfileRow;
          break;
        }
      }

      // Case B: Username collision (username unique constraint conflict)
      if (
        insertErr.code === "23505" &&
        (insertErr.message?.includes("profiles_username_key") || insertErr.message?.includes("username"))
      ) {
        const suffix = `_${user.id.slice(0, 4 + attempt * 2)}`;
        targetUsername = `${cleanUsername.slice(0, 30 - suffix.length)}${suffix}`;
        continue;
      }

      console.error("ensureUserProfile insert error:", insertErr.message);
      break;
    }
  }

  // 4. Also ensure default user_settings row exists (idempotent, never overwrites)
  const { error: settingsError } = await supabase
      .from("user_settings")
      .upsert({ user_id: user.id }, { onConflict: "user_id" });
  if (settingsError) {
    console.error("ensureUserProfile: settings initialization failed:", settingsError.message);
  }

  return createdProfile || null;
}
