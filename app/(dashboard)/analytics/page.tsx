import { AnalyticsClient } from "@/components/dashboard/analytics-client";
import { computeCampaignAnalytics } from "@/features/analytics/metrics";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireStaffPage();
  const query = await searchParams;
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();

  if (!snapshot.campaign) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        No campaign found.
      </div>
    );
  }

  const analytics = computeCampaignAnalytics(
    {
      campaign: snapshot.campaign,
      registrations: snapshot.registrations,
      expenses: snapshot.expenses,
      partners: snapshot.partners,
      campaignPartners: snapshot.campaignPartners,
      colleges: snapshot.colleges,
      analyticsEvents: snapshot.analyticsEvents,
      attendance: snapshot.attendance,
    },
    { fromDate: query.from, toDate: query.to }
  );

  return (
    <AnalyticsClient
      analytics={analytics}
      initialExpenses={snapshot.expenses}
      budgetAllocations={snapshot.budgetAllocations}
      partners={snapshot.partners}
      fromDate={query.from ?? ""}
      toDate={query.to ?? ""}
    />
  );
}
