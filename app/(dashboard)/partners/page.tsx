import { headers } from "next/headers";
import { PartnersClient, type PartnerRow } from "@/components/crm/partners-client";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";
import { resolvePublicAppUrl } from "@/lib/env";

export default async function PartnersPage() {
  await requireStaffPage();
  const appUrl = resolvePublicAppUrl(await headers());
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();
  const campaign = snapshot.campaign;

  const collegeMap = new Map(snapshot.colleges.map((c) => [c.id, c.name]));
  const cpMap = new Map(
    snapshot.campaignPartners.map((cp) => [cp.partner_id, cp])
  );
  const linkByPartner = new Map(
    snapshot.trackingLinks
      .filter((t) => t.owner_type === "partner" && t.owner_id)
      .map((t) => [t.owner_id!, t.code])
  );

  const partnerRows: PartnerRow[] = snapshot.partners.map((p) => {
    const cp = cpMap.get(p.id);
    return {
      ...p,
      collegeName: collegeMap.get(p.college_id) ?? "Unknown College",
      trackingCode: linkByPartner.get(p.id) ?? null,
      registrationTarget: cp?.registration_target ?? 20,
      registrationsCount: snapshot.registrations.filter(
        (r) => r.partner_id === p.id && r.status !== "cancelled"
      ).length,
      expenditurePaise: snapshot.expenses
        .filter((e) => e.partner_id === p.id)
        .reduce((s, e) => s + e.amount_paise, 0),
    };
  });

  return (
    <PartnersClient
      initialPartners={partnerRows}
      colleges={snapshot.colleges}
      campaignId={campaign?.id ?? ""}
      campaignName={campaign?.name ?? "Build Your First AI Project in 60 Minutes"}
      campaignSlug={campaign?.slug ?? "ai-project-60"}
      appUrl={appUrl}
    />
  );
}
