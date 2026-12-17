"use client";

import { useReportWebVitals } from "next/web-vitals";

const ALLOWED_METRICS = new Set([
  "LCP",
  "INP",
  "CLS",
  "FCP",
  "TTFB",
  "Next.js-hydration",
  "Next.js-route-change-to-render",
]);

export default function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    if (!ALLOWED_METRICS.has(metric.name)) return;
    if (typeof window === "undefined") return;

    const rawPath = window.location.pathname || "/";
    // Strip dynamic slugs/IDs so no user-specific paths are collected
    const route = rawPath
      .replace(/^\/movie\/[^/]+/, "/movie/[slug]")
      .replace(/^\/tv\/[^/]+/, "/tv/[slug]")
      .replace(/^\/person\/[^/]+/, "/person/[id]")
      .replace(/^\/profile\/[^/]+/, "/profile/[username]")
      .replace(/^\/collections\/[^/]+/, "/collections/[id]")
      .slice(0, 100);

    const payload = JSON.stringify({
      name: metric.name,
      value: Number(metric.value),
      route,
      rating: metric.rating,
    });

    if (navigator.sendBeacon) {
      navigator.sendBeacon(
        "/api/diagnostics/vitals",
        new Blob([payload], { type: "application/json" })
      );
    } else {
      fetch("/api/diagnostics/vitals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  });

  return null;
}
