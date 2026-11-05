import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const username = (searchParams.get("username") || "").trim();

    if (!username) {
      return NextResponse.json({ error: "Username is required" }, { status: 400 });
    }

    const validFormat = /^[a-zA-Z0-9_]{3,30}$/.test(username);
    if (!validFormat) {
      return NextResponse.json({
        available: false,
        valid: false,
        message: "Username must be 3-30 alphanumeric characters or underscores.",
      });
    }

    const supabase = await createClient();
    const { data } = await supabase
      .from("profiles")
      .select("id")
      .ilike("username", username)
      .maybeSingle();

    const available = !data;

    return NextResponse.json({
      username,
      valid: true,
      available,
      message: available ? "Username is available." : "Username is already taken.",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
