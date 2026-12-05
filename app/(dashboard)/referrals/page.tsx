import { headers } from "next/headers";
import { ReferralsClient } from "@/components/campaigns/referrals-client";
import { computeReferralLeaderboard } from "@/features/analytics/metrics";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";
import { resolvePublicAppUrl } from "@/lib/env";

export default async function ReferralsPage() {
  await requireStaffPage();
  const appUrl = resolvePublicAppUrl(await headers());
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();

  const validRegs = snapshot.registrations.filter(
    (r) => r.status !== "cancelled"
  );
  const referralRegs = validRegs.filter((r) => r.source === "student_referral");
  const referralPct =
    validRegs.length > 0
      ? Number(((referralRegs.length / validRegs.length) * 100).toFixed(1))
      : 0;

  const leaderboard = computeReferralLeaderboard({
    registrations: snapshot.registrations,
    students: snapshot.students,
    colleges: snapshot.colleges,
  });

  const linkConversions: Record<string, { visits: number; regs: number }> = {};
  for (const link of snapshot.trackingLinks) {
    linkConversions[link.id] = {
      visits: snapshot.analyticsEvents.filter(
        (e) => e.tracking_link_id === link.id && e.event_type === "page_visit"
      ).length,
      regs: validRegs.filter((r) => r.tracking_link_id === link.id).length,
    };
  }

  return (
    <ReferralsClient
      campaignId={snapshot.campaign?.id ?? ""}
      campaignSlug={snapshot.campaign?.slug ?? "ai-project-60"}
      appUrl={appUrl}
      totalRegistrations={validRegs.length}
      referralRegistrations={referralRegs.length}
      referralContributionPct={referralPct}
      leaderboard={leaderboard}
      initialTrackingLinks={snapshot.trackingLinks}
      linkConversions={linkConversions}
    />
  );
}
