import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AmbassadorPortalClient } from "@/components/crm/ambassador-client";
import { getAuthenticatedActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";
import { resolvePublicAppUrl } from "@/lib/env";

export default async function AmbassadorPage() {
  const actor = await getAuthenticatedActor();
  if (!actor) redirect("/login");
  const appUrl = resolvePublicAppUrl(await headers());

  if (!actor.partnerId) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Your account does not have an assigned campus partner record. Contact an
        administrator to link your partner profile.
      </div>
    );
  }

  const store = getDataStore();
  const summary = await store.getPartnerScopedSummary(actor.partnerId);

  if (!summary.partner) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
        Partner profile unavailable.
      </div>
    );
  }

  return (
    <AmbassadorPortalClient
      partnerName={summary.partner.name}
      collegeName={summary.college?.name ?? "Campus Partner"}
      partnerStatus={summary.partner.status}
      assignments={summary.assignments}
      kitTemplates={summary.kitTemplates}
      appUrl={appUrl}
    />
  );
}
