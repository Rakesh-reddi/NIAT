import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDataStore } from "@/lib/db";
import { checkRateLimit } from "@/lib/security/rate-limit";

const analyticsEventSchema = z.object({
  campaignId: z.string().uuid(),
  trackingCode: z.string().max(64).nullable().optional(),
  eventType: z.enum([
    "page_visit",
    "form_start",
    "registration_complete",
    "referral_share_click",
  ]),
  anonymousSessionId: z.string().min(4).max(120),
});

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const rate = checkRateLimit(`analytics:${ip}`, 60, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = analyticsEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const store = getDataStore();
    await store.recordAnalyticsEvent(parsed.data);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
