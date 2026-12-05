import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { verifyInternalAutomationRequest } from "@/lib/automation/auth";
import { getConfirmationInbox, isFreshDemoConfirmation } from "@/lib/automation/demo-confirmation";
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
    const confirmationInbox = getConfirmationInbox();
    const appUrl = resolvePublicAppUrl(request.headers);

    const missingSlugs = new Set(events.filter(event =>
      event.event_type === "registration_confirmation" && event.campaign_id &&
      (typeof event.payload.campaign_slug !== "string" || !event.payload.campaign_slug.trim())
    ).map(event => event.campaign_id!));
    const slugs = new Map(await Promise.all([...missingSlugs].map(async id => {
      const campaign = await store.getCampaignById(id).catch(() => null);
      return [id, campaign?.slug] as const;
    })));

    const enriched = events.map(event => {
      const slug = event.event_type === "registration_confirmation" && event.campaign_id
        ? slugs.get(event.campaign_id) : undefined;
      return {
        ...event,
        payload: slug ? { ...event.payload, campaign_slug: slug } : event.payload,
        deliveryConfig: {
          emailDeliveryMode: deliveryMode,
          testRecipient: event.event_type === "registration_confirmation" ? null : testRecipient,
          allowDemoConfirmation: Boolean(confirmationInbox && isFreshDemoConfirmation(event, confirmationInbox)),
          appUrl,
        },
      };
    });

    return NextResponse.json({ ok: true, count: enriched.length, events: enriched });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to claim events." },
      { status: 500 }
    );
  }
}
