import { NextRequest, NextResponse } from "next/server";
import { getVerifiedAwards } from "@/lib/awards";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type");
  const id = searchParams.get("id") || "";

  if (type !== "movie" && type !== "tv" && type !== "person") {
    return NextResponse.json({ error: "Invalid entity type" }, { status: 400 });
  }

  const data = await getVerifiedAwards(type, id);
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
