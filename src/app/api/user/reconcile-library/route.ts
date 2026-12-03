import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { reconcileUserLibrary } from "@/lib/supabase/libraryReconciler";

export const dynamic = "force-dynamic";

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

    const report = await reconcileUserLibrary(supabase, user.id, { apply: false });
    return NextResponse.json({ success: true, report });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to preview library reconciliation";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const report = await reconcileUserLibrary(supabase, user.id, { apply: true });
    return NextResponse.json({ success: true, report });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to reconcile library";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
