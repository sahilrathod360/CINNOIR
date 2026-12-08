import nextEnv from "@next/env";

export async function requireLiveTmdb() {
  nextEnv.loadEnvConfig(process.cwd());
  const token = process.env.TMDB_READ_ACCESS_TOKEN?.trim();
  const key = process.env.TMDB_API_KEY?.trim();
  const blocked = (reason) => {
    console.error(`[BLOCKED] TMDB live acceptance: ${reason}`);
    process.exit(2);
  };
  if (!token && !key) blocked("test credentials are unavailable");
  const url = new URL("https://api.themoviedb.org/3/configuration");
  if (!token) url.searchParams.set("api_key", key);
  let response;
  try {
    response = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      signal: AbortSignal.timeout(5000),
    });
  } catch (error) {
    blocked(error?.cause?.code || error?.name || "network error");
  }
  if (!response.ok) blocked(`provider returned HTTP ${response.status}`);
  const data = await response.json().catch(() => null);
  if (!data?.images?.secure_base_url) blocked("invalid configuration response");
}
