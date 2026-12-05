import { SettingsClient } from "@/components/dashboard/settings-client";
import { requireStaffPage } from "@/lib/auth/staff-guard";
import { validateEnv } from "@/lib/env";

export default async function SettingsPage() {
  const actor = await requireStaffPage();
  const env = validateEnv();

  return (
    <SettingsClient
      isAdmin={actor.role === "admin"}
      demoMode={env.demoMode}
      envMode={env.mode}
      emailDeliveryMode={env.emailDeliveryMode}
      testRecipient={process.env.EMAIL_TEST_RECIPIENT?.trim() || null}
      warnings={env.warnings}
    />
  );
}
