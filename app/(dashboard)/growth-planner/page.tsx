import { GrowthPlannerClient } from "@/components/dashboard/growth-planner-client";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";

export default async function GrowthPlannerPage() {
  await requireStaffPage();
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();
  const campaign = snapshot.campaign;

  if (!campaign) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Create a campaign first to run growth projections.
      </div>
    );
  }

  const actualExpenditurePaise = snapshot.expenses.reduce(
    (s, e) => s + e.amount_paise,
    0
  );

  return (
    <GrowthPlannerClient
      campaignId={campaign.id}
      campaignName={campaign.name}
      campaignBudgetPaise={campaign.budget_paise}
      actualExpenditurePaise={actualExpenditurePaise}
      targetRegistrations={campaign.target_registrations}
    />
  );
}
