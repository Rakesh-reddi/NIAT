import { NextResponse, type NextRequest } from "next/server";
import { getDataStore } from "@/lib/db";
import { buildSanitizedDemoState } from "@/lib/demo/build-demo-state";
import {
  DEMO_SESSION_COOKIE,
  getDemoSessionIdFromCookies,
  signDemoSessionId,
} from "@/lib/demo/session";
import { isPublicDemoEnabled, validateEnv } from "@/lib/env";
import { getPublicDemoCampaign } from "@/lib/demo/snapshot";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const env = validateEnv();
  if (!env.valid) {
    return NextResponse.json(
      { error: "Database is not configured.", details: env.errors },
      { status: 503 }
    );
  }
  if (!isPublicDemoEnabled()) {
    return NextResponse.json(
      { error: "Public demo workspace is disabled." },
      { status: 403 }
    );
  }

  try {
    const store = getDataStore();
    const campaign = await getPublicDemoCampaign(store);
    if (!campaign) {
      return NextResponse.json({ error: "Demo campaign not seeded." }, { status: 404 });
    }
    let sessionId = await getDemoSessionIdFromCookies();
    let shouldSetCookie = false;

    const existing = sessionId ? await store.getDemoSession(sessionId) : null;
    if (existing?.campaignId !== campaign.id) {
      const created = await store.createDemoSession(campaign.id);
      sessionId = created.id;
      shouldSetCookie = true;
    }

    const state = await buildSanitizedDemoState({
      demoSessionId: sessionId,
      requestHeaders: request.headers,
    });
    if (!state) {
      return NextResponse.json({ error: "Demo campaign not seeded." }, { status: 404 });
    }

    const res = NextResponse.json({ ok: true, state });
    if (shouldSetCookie && sessionId) {
      res.cookies.set(DEMO_SESSION_COOKIE, signDemoSessionId(sessionId), {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24,
        secure: process.env.NODE_ENV === "production",
      });
    }
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load demo state." },
      { status: 500 }
    );
  }
}
