import { headers } from "next/headers";
import { CampaignsClient } from "@/components/campaigns/campaigns-client";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";
import { resolvePublicAppUrl } from "@/lib/env";

export default async function CampaignsPage() {
  await requireStaffPage();
  const appUrl = resolvePublicAppUrl(await headers());
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();

  const regCountByCampaign: Record<string, number> = {};
  for (const r of snapshot.registrations) {
    if (r.status !== "cancelled") {
      regCountByCampaign[r.campaign_id] =
        (regCountByCampaign[r.campaign_id] ?? 0) + 1;
    }
  }

  const expenseByCampaign: Record<string, number> = {};
  for (const e of snapshot.expenses) {
    expenseByCampaign[e.campaign_id] =
      (expenseByCampaign[e.campaign_id] ?? 0) + e.amount_paise;
  }

  return (
    <CampaignsClient
      campaigns={snapshot.campaigns}
      regCountByCampaign={regCountByCampaign}
      expenseByCampaign={expenseByCampaign}
      appUrl={appUrl}
    />
  );
}
