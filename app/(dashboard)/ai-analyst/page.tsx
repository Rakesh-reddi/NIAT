import { AiAnalystClient } from "@/components/dashboard/ai-analyst-client";
import {
  buildAggregateOnlyPayload,
  generateDeterministicAnalystReport,
} from "@/features/ai-analyst/analyzer";
import { computeCampaignAnalytics } from "@/features/analytics/metrics";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";

export default async function AiAnalystPage() {
  await requireStaffPage();
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();

  if (!snapshot.campaign) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        No campaign available for analysis.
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

  const initialReport = generateDeterministicAnalystReport(analytics);
  const aggregatePayloadPreview = buildAggregateOnlyPayload(analytics);

  return (
    <AiAnalystClient
      campaignId={snapshot.campaign.id}
      initialReport={initialReport}
      aggregatePayloadPreview={aggregatePayloadPreview}
      geminiConfigured={Boolean(process.env.GEMINI_API_KEY?.trim())}
    />
  );
}
