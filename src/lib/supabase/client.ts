import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://eqskfubuvwhctyojkcru.supabase.co";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVxc2tmdWJ1dndoY3R5b2prY3J1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM4NjUwMDEsImV4cCI6MjEwOTQ0MTAwMX0.Jx59ls2jZlAxzZwXkLuvrHygOSk576Ufk9ne88azuRY";

  return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
