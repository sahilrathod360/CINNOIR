import type { NextConfig } from "next";

const CSP_DIRECTIVES = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https://image.tmdb.org https://images.unsplash.com https://m.media-amazon.com https://cdn.watchmode.com https://static.tvmaze.com https://i.ytimg.com https://img.youtube.com https://*.supabase.co https://deadline.com https://*.deadline.com https://variety.com https://*.variety.com https://*.wp.com https://*.colliderimages.com https://*.indiewire.com https://*.hollywoodreporter.com",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.themoviedb.org",
  "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CSP_DIRECTIVES },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
];

const NO_STORE_HEADERS = [
  { key: "Cache-Control", value: "no-store, no-cache, must-revalidate, private" },
];

const PUBLIC_MEDIA_CACHE_HEADERS = [
  { key: "Cache-Control", value: "public, s-maxage=600, stale-while-revalidate=3600" },
];

const SHORT_PUBLIC_CACHE_HEADERS = [
  { key: "Cache-Control", value: "public, s-maxage=300, stale-while-revalidate=900" },
];

const nextConfig: NextConfig = {
  images: {
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 3600,
    remotePatterns: [
      { protocol: "https", hostname: "image.tmdb.org" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "m.media-amazon.com" },
      { protocol: "https", hostname: "cdn.watchmode.com" },
      { protocol: "https", hostname: "static.tvmaze.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
      {
        source: "/api/user/:path*",
        headers: NO_STORE_HEADERS,
      },
      {
        source: "/api/auth/:path*",
        headers: NO_STORE_HEADERS,
      },
      {
        source: "/api/account/:path*",
        headers: NO_STORE_HEADERS,
      },
      {
        source: "/api/profiles/:path*",
        headers: NO_STORE_HEADERS,
      },
      {
        source: "/api/social/:path*",
        headers: NO_STORE_HEADERS,
      },
      {
        source: "/api/notifications/:path*",
        headers: NO_STORE_HEADERS,
      },
      {
        source: "/api/ai/:path*",
        headers: NO_STORE_HEADERS,
      },
      {
        source: "/api/media/find-my-type",
        headers: NO_STORE_HEADERS,
      },
      {
        source: "/api/media/discover",
        headers: PUBLIC_MEDIA_CACHE_HEADERS,
      },
      {
        source: "/api/media/movie-details/:path*",
        headers: PUBLIC_MEDIA_CACHE_HEADERS,
      },
      {
        source: "/api/media/tv-details/:path*",
        headers: PUBLIC_MEDIA_CACHE_HEADERS,
      },
      {
        source: "/api/media/person/:path*",
        headers: PUBLIC_MEDIA_CACHE_HEADERS,
      },
      {
        source: "/api/media/awards",
        headers: PUBLIC_MEDIA_CACHE_HEADERS,
      },
      {
        source: "/api/media/india-ott",
        headers: PUBLIC_MEDIA_CACHE_HEADERS,
      },
      {
        source: "/api/media/search",
        headers: SHORT_PUBLIC_CACHE_HEADERS,
      },
      {
        source: "/api/news",
        headers: SHORT_PUBLIC_CACHE_HEADERS,
      },
    ];
  },
};

export default nextConfig;
