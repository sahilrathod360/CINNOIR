import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PRIVATE_NO_STORE_HEADERS } from "@/lib/api-headers";
import { checkRateLimit } from "@/lib/rateLimit";

const VitalSchema = z.object({
  name: z.enum(["LCP", "INP", "CLS", "FCP", "TTFB", "Next.js-hydration", "Next.js-route-change-to-render"]),
  value: z.number().finite().min(0).max(120_000),
  route: z.string().max(120).regex(/^\/[a-zA-Z0-9\-_\/\[\]]*$/),
  rating: z.enum(["good", "needs-improvement", "poor"]).optional(),
});

interface VitalRecord {
  name: string;
  value: number;
  route: string;
  rating?: string;
  ts: number;
}

const MAX_RECORDS = 300;
const vitalRing: VitalRecord[] = [];

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = checkRateLimit(`vitals:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limited" }, { status: 429, headers: PRIVATE_NO_STORE_HEADERS });
  }

  const body = await req.json().catch(() => null);
  const parsed = VitalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid metric" }, { status: 400, headers: PRIVATE_NO_STORE_HEADERS });
  }

  vitalRing.push({
    name: parsed.data.name,
    value: Number(parsed.data.value.toFixed(3)),
    route: parsed.data.route,
    rating: parsed.data.rating,
    ts: Date.now(),
  });
  if (vitalRing.length > MAX_RECORDS) {
    vitalRing.splice(0, vitalRing.length - MAX_RECORDS);
  }

  return NextResponse.json({ ok: true }, { status: 202, headers: PRIVATE_NO_STORE_HEADERS });
}

export async function GET() {
  const byMetric: Record<string, number[]> = {};
  for (const r of vitalRing) {
    if (!byMetric[r.name]) byMetric[r.name] = [];
    byMetric[r.name].push(r.value);
  }

  const summary = Object.fromEntries(
    Object.entries(byMetric).map(([name, vals]) => {
      const sorted = [...vals].sort((a, b) => a - b);
      const p50 = sorted[Math.floor(sorted.length * 0.5)] ?? 0;
      const p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
      return [name, { count: sorted.length, p50, p95 }];
    })
  );

  return NextResponse.json(
    { sampleCount: vitalRing.length, metrics: summary },
    { headers: PRIVATE_NO_STORE_HEADERS }
  );
}
