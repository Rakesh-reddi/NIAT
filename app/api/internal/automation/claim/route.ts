import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifyInternalAutomationRequest } from "@/lib/automation/auth";
import { getDataStore } from "@/lib/db";
import { resolvePublicAppUrl, validateEnv } from "@/lib/env";

const claimSchema = z.object({
  eventType: z
    .enum([
      "registration_confirmation",
      "email_outreach",
      "partner_onboarding",
      "workshop_reminder",
      "growth_report",
      "sheets_sync",
    ])
    .nullable()
    .optional(),
  limit: z.number().int().min(1).max(50).default(10),
  leaseSeconds: z.number().int().min(30).max(600).default(120),
});

export async function POST(request: NextRequest) {
  const auth = verifyInternalAutomationRequest(request.headers);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: unknown = {};
  try {
    const raw = await request.text();
    if (raw) body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = claimSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid claim parameters." },
      { status: 400 }
    );
  }

  try {
    const store = getDataStore();
    const events = await store.claimOutboxEvents(
      parsed.data.eventType ?? null,
      parsed.data.limit,
      parsed.data.leaseSeconds
    );

    const env = validateEnv();
    const deliveryMode = env.emailDeliveryMode;
    const testRecipient = process.env.EMAIL_TEST_RECIPIENT?.trim() || null;
    const appUrl = resolvePublicAppUrl(request.headers);

    const enriched = events.map((ev) => ({
      ...ev,
      deliveryConfig: {
        emailDeliveryMode: deliveryMode,
        testRecipient,
        appUrl,
      },
    }));

    return NextResponse.json({ ok: true, count: enriched.length, events: enriched });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to claim events." },
      { status: 500 }
    );
  }
}
