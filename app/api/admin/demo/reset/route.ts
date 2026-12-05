import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";
import { isDemoMode } from "@/lib/env";

export async function POST() {
  const auth = await requireActor(["admin"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!isDemoMode()) {
    return NextResponse.json(
      { error: "Demo reset is disabled when DEMO_MODE is false." },
      { status: 403 }
    );
  }

  try {
    const store = getDataStore();
    await store.resetDemoDataset();
    return NextResponse.json({
      ok: true,
      message: "Demonstration dataset restored to clean baseline.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Reset failed." },
      { status: 500 }
    );
  }
}
