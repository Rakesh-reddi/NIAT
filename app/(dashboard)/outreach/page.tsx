import { headers } from "next/headers";
import { OutreachClient } from "@/components/crm/outreach-client";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";
import { resolvePublicAppUrl, validateEnv } from "@/lib/env";

export default async function OutreachPage() {
  await requireStaffPage();
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();
  const env = validateEnv();
  const appUrl = resolvePublicAppUrl(await headers());
  const studentsById = Object.fromEntries(
    snapshot.students.map((s) => [s.id, s])
  );

  return (
    <OutreachClient
      campaignId={snapshot.campaign?.id ?? ""}
      campaignName={
        snapshot.campaign?.name ?? "Build Your First AI Project in 60 Minutes"
      }
      campaignSlug={snapshot.campaign?.slug ?? "ai-project-60"}
      appUrl={appUrl}
      emailDeliveryMode={env.emailDeliveryMode}
      testRecipient={process.env.EMAIL_TEST_RECIPIENT?.trim() || null}
      initialQueue={snapshot.outreachQueue}
      studentsById={studentsById}
      templates={snapshot.templates}
    />
  );
}
