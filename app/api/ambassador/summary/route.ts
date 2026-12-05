import { NextResponse } from "next/server";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";
import { getPublicAppUrl } from "@/lib/env";

/**
 * Strictly isolated endpoint for Campus Ambassadors.
 * Returns ONLY their own assigned campaign, own tracking link, marketing kit,
 * and aggregate registration count — NEVER other partners' data or student PII.
 */
export async function GET() {
  const auth = await requireActor(["campus_ambassador", "admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  if (!auth.actor.partnerId) {
    return NextResponse.json(
      { error: "No partner profile linked to this ambassador account." },
      { status: 403 }
    );
  }

  const store = getDataStore();
  const summary = await store.getPartnerScopedSummary(auth.actor.partnerId);
  if (!summary.partner) {
    return NextResponse.json({ error: "Partner record not found." }, { status: 404 });
  }

  const appUrl = getPublicAppUrl();
  return NextResponse.json({
    partner: {
      id: summary.partner.id,
      name: summary.partner.name,
      partnerType: summary.partner.partner_type,
      status: summary.partner.status,
      collegeName: summary.college?.name ?? "Campus Partner",
    },
    assignments: summary.assignments.map((a) => ({
      campaignId: a.campaign.id,
      campaignName: a.campaign.name,
      campaignSlug: a.campaign.slug,
      campaignStatus: a.campaign.status,
      workshopAt: a.campaign.workshop_at,
      registrationTarget: a.assignment.registration_target,
      registrationsCount: a.registrationsCount,
      trackingCode: a.trackingLink?.code ?? null,
      trackingUrl: a.trackingLink
        ? `${appUrl}/workshops/${a.campaign.slug}?code=${a.trackingLink.code}`
        : null,
    })),
    kitTemplates: summary.kitTemplates.map((t) => ({
      id: t.id,
      channel: t.channel,
      name: t.name,
      body: t.body,
      variantLabel: t.variant_label,
    })),
  });
}
