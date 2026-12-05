import { NextResponse, type NextRequest } from "next/server";
import { computeCampaignAnalytics } from "@/features/analytics/metrics";
import { requireActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";
import { buildSafeCsv } from "@/lib/security/csv";

export async function GET(request: NextRequest) {
  const auth = await requireActor(["admin", "growth_manager"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const campaignId = request.nextUrl.searchParams.get("campaignId") ?? undefined;
  const fromDate = request.nextUrl.searchParams.get("from") ?? undefined;
  const toDate = request.nextUrl.searchParams.get("to") ?? undefined;

  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot(campaignId);
  if (!snapshot.campaign) {
    return NextResponse.json({ error: "Campaign not found." }, { status: 404 });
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
    { fromDate, toDate }
  );

  const headers = [
    "section",
    "name",
    "registrations",
    "target_or_reach",
    "expenditure_inr",
    "cpr_or_conversion",
  ];

  const rows: Array<Array<unknown>> = [
    [
      "summary",
      analytics.campaignName,
      analytics.totalRegistrations,
      analytics.targetRegistrations,
      (analytics.totalExpenditurePaise / 100).toFixed(2),
      analytics.blendedCprPaise !== null
        ? `INR ${(analytics.blendedCprPaise / 100).toFixed(2)}`
        : "N/A",
    ],
    ...analytics.channelBreakdown.map((ch) => [
      "channel",
      ch.source,
      ch.registrations,
      `${ch.sharePct}% share`,
      (ch.expenditurePaise / 100).toFixed(2),
      ch.cprPaise !== null ? `INR ${(ch.cprPaise / 100).toFixed(2)}` : "N/A",
    ]),
    ...analytics.collegePerformance.map((col) => [
      "college",
      col.collegeName,
      col.registrations,
      col.estimatedReach,
      (col.expenditurePaise / 100).toFixed(2),
      col.conversionPct !== null ? `${col.conversionPct}%` : "N/A",
    ]),
  ];

  const csv = buildSafeCsv(headers, rows);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="campaign-${analytics.campaignCode.toLowerCase()}-analytics.csv"`,
    },
  });
}
