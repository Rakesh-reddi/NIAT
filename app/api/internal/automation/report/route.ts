import { NextResponse, type NextRequest } from "next/server";
import { buildAggregateOnlyPayload } from "@/features/ai-analyst/analyzer";
import { computeCampaignAnalytics } from "@/features/analytics/metrics";
import { verifyInternalAutomationRequest } from "@/lib/automation/auth";
import { getDataStore } from "@/lib/db";

export async function GET(request: NextRequest) {
  const auth = verifyInternalAutomationRequest(request.headers);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const campaignId = request.nextUrl.searchParams.get("campaignId") ?? undefined;
    const store = getDataStore();
    const snapshot = await store.getCampaignSnapshot(campaignId);
    if (!snapshot.campaign) {
      return NextResponse.json({ error: "No active campaign." }, { status: 404 });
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

    // Strictly aggregate metrics ONLY — zero student PII exposed to n8n report/Sheets sync
    return NextResponse.json({
      ok: true,
      report: buildAggregateOnlyPayload(analytics),
      dailyTrend: analytics.dailyTrend,
      partnerLeaderboard: analytics.partnerLeaderboard.map((p) => ({
        partnerName: p.partnerName,
        collegeName: p.collegeName,
        status: p.status,
        target: p.target,
        registrations: p.registrations,
        targetAchievementPct: p.targetAchievementPct,
      })),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate report.",
      },
      { status: 500 }
    );
  }
}
