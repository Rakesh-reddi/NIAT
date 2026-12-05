import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDataStore } from "@/lib/db";
import { getDemoSessionIdFromCookies } from "@/lib/demo/session";
import { isPublicDemoEnabled, validateEnv } from "@/lib/env";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getPublicDemoCampaign } from "@/lib/demo/snapshot";

const simSchema = z.object({
  studentIds: z.array(z.string().uuid()).min(1).max(10),
});

export async function POST(request: NextRequest) {
  if (!isPublicDemoEnabled() || !validateEnv().valid) {
    return NextResponse.json({ error: "Demo unavailable." }, { status: 403 });
  }

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!checkRateLimit(`demo-sim:${ip}`, 15, 60_000).allowed) {
    return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = simSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid student IDs." }, { status: 400 });
    }

    const demoSessionId = await getDemoSessionIdFromCookies();
    if (!demoSessionId) {
      return NextResponse.json({ error: "Demo session missing; refresh page." }, { status: 400 });
    }

    const store = getDataStore();
    const campaign = await getPublicDemoCampaign(store);
    if (!campaign) {
      return NextResponse.json({ error: "Campaign missing." }, { status: 404 });
    }

    const simulated = await store.simulateDemoOutreachOutbox(
      demoSessionId,
      campaign.id,
      parsed.data.studentIds
    );

    return NextResponse.json({
      ok: true,
      simulatedCount: simulated,
      note: "Simulated inside your isolated demo session; zero real emails were queued or sent.",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Simulation failed." },
      { status: 500 }
    );
  }
}
