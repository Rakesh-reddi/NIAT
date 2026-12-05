import { NextResponse } from "next/server";
import { validateEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const env = validateEnv();
  return NextResponse.json(
    {
      ok: env.valid,
      mode: env.mode,
      isVercelHosted: env.isVercelHosted,
      demoMode: env.demoMode,
      publicDemoEnabled: env.publicDemoEnabled,
      emailDeliveryMode: env.emailDeliveryMode,
      databaseConfigured: env.database.configured,
      authenticationConfigured: env.authentication.configured,
      integrations: {
        supabaseConfigured: env.integrations.supabaseConfigured,
        n8nConfigured: env.integrations.n8nConfigured,
        n8nWebhookConfigured: env.integrations.n8nWebhookConfigured,
        geminiConfigured: env.integrations.geminiConfigured,
        testEmailConfigured: env.integrations.testEmailConfigured,
      },
      warningsCount: env.warnings.length,
      errorsCount: env.errors.length,
    },
    { status: env.valid ? 200 : 503 }
  );
}
