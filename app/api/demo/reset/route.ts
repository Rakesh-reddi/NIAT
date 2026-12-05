import { NextResponse } from "next/server";
import { getDataStore } from "@/lib/db";
import { getDemoSessionIdFromCookies } from "@/lib/demo/session";
import { isPublicDemoEnabled, validateEnv } from "@/lib/env";

export async function POST() {
  if (!isPublicDemoEnabled() || !validateEnv().valid) {
    return NextResponse.json({ error: "Demo unavailable." }, { status: 403 });
  }

  const demoSessionId = await getDemoSessionIdFromCookies();
  if (!demoSessionId) {
    return NextResponse.json({ ok: true });
  }

  try {
    const store = getDataStore();
    await store.resetDemoSession(demoSessionId);
    return NextResponse.json({
      ok: true,
      message: "Your isolated demo session was reset to the 347 baseline.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Reset failed." },
      { status: 500 }
    );
  }
}
