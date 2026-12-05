import type { DataStore } from "@/lib/db/store";

export async function getPublicDemoCampaign(store: DataStore) {
  const campaign = await store.getCampaignBySlug("ai-project-60");
  return campaign?.mode === "demo" && campaign.status === "active" ? campaign : null;
}

export async function getPublicDemoSnapshot(store: DataStore, demoSessionId: string | null) {
  const campaign = await getPublicDemoCampaign(store);
  if (!campaign) return null;

  const session = demoSessionId ? await store.getDemoSession(demoSessionId) : null;
  const scopedSession = session?.campaignId === campaign.id ? session : null;
  const snapshot = await store.getCampaignSnapshot(campaign.id, {
    demoSessionId: scopedSession?.id ?? null,
  });
  if (snapshot.campaign?.id !== campaign.id || snapshot.campaign.mode !== "demo") return null;

  return {
    session: scopedSession,
    snapshot: {
      ...snapshot,
      campaign,
      campaigns: [campaign],
      colleges: snapshot.colleges.filter(row => row.is_simulated),
      partners: snapshot.partners.filter(row => row.is_simulated),
      students: snapshot.students.filter(row => row.is_simulated),
      registrations: snapshot.registrations.filter(row => row.is_simulated),
      analyticsEvents: snapshot.analyticsEvents.filter(row => row.is_simulated),
      outbox: snapshot.outbox.filter(row => row.is_simulated),
      activityLogs: snapshot.activityLogs.filter(row => row.is_simulated),
    },
  };
}
