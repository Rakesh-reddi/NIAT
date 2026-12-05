import {
  ExperimentsClient,
  type ExperimentVariantView,
} from "@/components/campaigns/experiments-client";
import { computeExperimentVariantMetrics } from "@/features/analytics/metrics";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { getDataStore } from "@/lib/db";

export default async function ExperimentsPage() {
  await requireStaffPage();
  const store = getDataStore();
  const snapshot = await store.getCampaignSnapshot();
  const linkMap = new Map(snapshot.trackingLinks.map((t) => [t.id, t.code]));

  const variantsByExp: Record<string, ExperimentVariantView[]> = {};
  for (const exp of snapshot.experiments) {
    const computed = computeExperimentVariantMetrics({
      experiment: exp,
      variants: snapshot.experimentVariants,
      analyticsEvents: snapshot.analyticsEvents,
      registrations: snapshot.registrations,
    });
    variantsByExp[exp.id] = computed.map((v) => ({
      ...v,
      trackingCode: v.tracking_link_id
        ? linkMap.get(v.tracking_link_id) ?? null
        : null,
    }));
  }

  return (
    <ExperimentsClient
      campaignId={snapshot.campaign?.id ?? ""}
      initialExperiments={snapshot.experiments}
      initialVariantsByExp={variantsByExp}
    />
  );
}
