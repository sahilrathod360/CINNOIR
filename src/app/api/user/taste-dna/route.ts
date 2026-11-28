import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadUserTasteContext } from "@/lib/supabase/userTasteContext";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ctx = await loadUserTasteContext(supabase, user.id, {
      enrichMetadataLimit: 16,
    });

    return NextResponse.json({
      tasteDna: ctx.tasteDna,
      preferences: ctx.preferences,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal Server Error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
