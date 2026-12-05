import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { getAuthenticatedActor } from "@/lib/auth/session";
import { getDataStore } from "@/lib/db";
import { isLocalSandboxMode, validateEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const env = validateEnv();
  if (!env.valid) {
    redirect("/login?status=unconfigured");
  }

  const actor = await getAuthenticatedActor();
  if (!actor) {
    redirect("/login");
  }

  const store = getDataStore();
  const campaigns = await store.listCampaigns();
  const campaign = campaigns.find(item => item.status === "active") ?? campaigns[0];

  return (
    <DashboardShell
      actor={actor}
      activeCampaignName={
        campaign?.name ?? "Build Your First AI Project in 60 Minutes"
      }
      activeCampaignCode={campaign?.code ?? "AI60-001"}
      activeCampaignSlug={campaign?.slug ?? "ai-project-60"}
      activeCampaignMode={campaign?.mode ?? "demo"}
      isLocalSandbox={isLocalSandboxMode()}
    >
      {children}
    </DashboardShell>
  );
}
