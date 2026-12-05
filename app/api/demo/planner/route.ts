import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDataStore } from "@/lib/db";
import { getDemoSessionIdFromCookies } from "@/lib/demo/session";
import { isPublicDemoEnabled, validateEnv } from "@/lib/env";

const plannerSchema = z.object({
  communities: z.number().min(0).max(500),
  reachPerCommunity: z.number().min(0).max(10000),
  communityConversionPct: z.number().min(0).max(100),
  emailRecipients: z.number().min(0).max(50000),
  emailConversionPct: z.number().min(0).max(100),
  referralSharingRatePct: z.number().min(0).max(100),
  incrementalReachPerSharer: z.number().min(0).max(100),
  referralConversionPct: z.number().min(0).max(100),
});

export async function POST(request: NextRequest) {
  if (!isPublicDemoEnabled() || !validateEnv().valid) {
    return NextResponse.json({ error: "Demo unavailable." }, { status: 403 });
  }
  const sessionId = await getDemoSessionIdFromCookies();
  if (!sessionId) {
    return NextResponse.json({ error: "No active demo session." }, { status: 400 });
  }
  try {
    const body = await request.json();
    const parsed = plannerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid planner values." }, { status: 400 });
    }
    const store = getDataStore();
    await store.updateDemoSessionPlanner(sessionId, parsed.data);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Save failed." },
      { status: 500 }
    );
  }
}
