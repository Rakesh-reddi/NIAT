import { OverviewClient } from "@/components/dashboard/overview-client";
import { computeCampaignAnalytics } from "@/features/analytics/metrics";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";
import { validateEnv } from "@/lib/env";

export default async function DashboardOverviewPage() {
  await requireStaffPage();
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();
  const env = validateEnv();

  if (!snapshot.campaign) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        No campaigns exist yet. Create your first campaign in Campaigns.
      </div>
    );
  }

  const analytics = computeCampaignAnalytics({
    campaign: snapshot.campaign,
    registrations: snapshot.registrations,
    expenses: snapshot.expenses,
    partners: snapshot.partners,
    campaignPartners: snapshot.campaignPartners,
    colleges: snapshot.colleges,
    analyticsEvents: snapshot.analyticsEvents,
    attendance: snapshot.attendance,
  });

  const studentsById = Object.fromEntries(
    snapshot.students.map((s) => [s.id, s])
  );

  const outboxCounts = {
    pending: snapshot.outbox.filter((o) => o.status === "pending").length,
    completed: snapshot.outbox.filter((o) => o.status === "completed").length,
    failed: snapshot.outbox.filter(
      (o) => o.status === "failed" || o.status === "dead_letter"
    ).length,
    needsReview: snapshot.outbox.filter((o) => o.status === "needs_review")
      .length,
  };

  return (
    <OverviewClient
      analytics={analytics}
      recentRegistrations={snapshot.registrations.slice(0, 8)}
      studentsById={studentsById}
      recentActivity={snapshot.activityLogs.slice(0, 8)}
      activeExperiments={snapshot.experiments}
      outboxCounts={outboxCounts}
      n8nConnected={
        env.integrations.n8nConfigured && Boolean(process.env.N8N_WEBHOOK_URL)
      }
    />
  );
}
