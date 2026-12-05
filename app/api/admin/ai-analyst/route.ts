import { NextResponse, type NextRequest } from "next/server";
import { runAiGrowthAnalysis } from "@/features/ai-analyst/analyzer";
import { computeCampaignAnalytics } from "@/features/analytics/metrics";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";

export async function POST(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    let campaignId: string | undefined;
    try {
      const body = (await request.json()) as { campaignId?: string };
      campaignId = body.campaignId;
    } catch {
      campaignId = undefined;
    }

    const store = getDataStore();
    const snapshot = await store.getCampaignSnapshot(campaignId);
    if (!snapshot.campaign) {
      return NextResponse.json({ error: "No campaign found." }, { status: 404 });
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

    const report = await runAiGrowthAnalysis(analytics);
    return NextResponse.json({ ok: true, report });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI analysis failed." },
      { status: 500 }
    );
  }
}
