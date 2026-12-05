import { headers } from "next/headers";
import { MarketingAssetsClient } from "@/components/campaigns/marketing-assets-client";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";
import { resolvePublicAppUrl } from "@/lib/env";

export default async function MarketingAssetsPage() {
  await requireStaffPage();
  const appUrl = resolvePublicAppUrl(await headers());
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();

  const partnerCodesById: Record<string, string> = {};
  for (const link of snapshot.trackingLinks) {
    if (link.owner_type === "partner" && link.owner_id) {
      partnerCodesById[link.owner_id] = link.code;
    }
  }

  return (
    <MarketingAssetsClient
      campaignId={snapshot.campaign?.id ?? ""}
      campaignName={
        snapshot.campaign?.name ?? "Build Your First AI Project in 60 Minutes"
      }
      campaignSlug={snapshot.campaign?.slug ?? "ai-project-60"}
      appUrl={appUrl}
      initialTemplates={snapshot.templates}
      partners={snapshot.partners}
      partnerCodesById={partnerCodesById}
    />
  );
}
