import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional().or(z.literal("")),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z
    .string()
    .min(10)
    .optional()
    .or(z.literal("")),
  SUPABASE_SECRET_KEY: z.string().min(10).optional().or(z.literal("")),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(10).optional().or(z.literal("")),
  NEXT_PUBLIC_APP_URL: z.string().url().optional().or(z.literal("")),
  N8N_INTERNAL_SECRET: z.string().optional().or(z.literal("")),
  N8N_WEBHOOK_URL: z.string().url().optional().or(z.literal("")),
  GEMINI_API_KEY: z.string().optional().or(z.literal("")),
  DEMO_MODE: z.enum(["true", "false"]).default("true"),
  PUBLIC_DEMO_ENABLED: z.enum(["true", "false"]).default("true"),
  EMAIL_TEST_RECIPIENT: z.string().email().optional().or(z.literal("")),
  EMAIL_DELIVERY_MODE: z
    .enum(["disabled", "draft", "test_inbox"])
    .default("disabled"),
  LOCAL_SANDBOX_MODE: z.enum(["true", "false"]).default("false"),
});

export type EmailDeliveryMode = "disabled" | "draft" | "test_inbox";

export interface EnvValidationResult {
  valid: boolean;
  mode: "supabase" | "local_sandbox" | "unconfigured";
  demoMode: boolean;
  publicDemoEnabled: boolean;
  emailDeliveryMode: EmailDeliveryMode;
  isVercelHosted: boolean;
  errors: string[];
  warnings: string[];
  database: {
    configured: boolean;
    keyFormat: "secret_key" | "service_role_key" | "missing";
  };
  authentication: {
    configured: boolean;
  };
  integrations: {
    supabaseConfigured: boolean;
    n8nConfigured: boolean;
    n8nWebhookConfigured: boolean;
    geminiConfigured: boolean;
    testEmailConfigured: boolean;
  };
}

export function getSupabasePublishableKey(
  rawEnv: Record<string, string | undefined> = process.env
): string {
  return (
    rawEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    rawEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    ""
  );
}

export function getSupabaseServerKey(
  rawEnv: Record<string, string | undefined> = process.env
): { key: string; format: "secret_key" | "service_role_key" | "missing" } {
  const secretKey = rawEnv.SUPABASE_SECRET_KEY?.trim() ?? "";
  if (secretKey) return { key: secretKey, format: "secret_key" };

  const serviceRoleKey = rawEnv.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";
  if (serviceRoleKey) return { key: serviceRoleKey, format: "service_role_key" };

  return { key: "", format: "missing" };
}

export function validateEnv(
  rawEnv: Record<string, string | undefined> = process.env
): EnvValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const publishableKey = getSupabasePublishableKey(rawEnv);
  const serverKeyInfo = getSupabaseServerKey(rawEnv);
  const isVercelHosted = rawEnv.VERCEL === "1" || Boolean(rawEnv.VERCEL_ENV);

  const deliveryModeRaw = rawEnv.EMAIL_DELIVERY_MODE?.trim();
  const normalizedDeliveryMode: EmailDeliveryMode =
    deliveryModeRaw === "draft" || deliveryModeRaw === "test_inbox"
      ? deliveryModeRaw
      : "disabled";

  const parsed = envSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: rawEnv.NEXT_PUBLIC_SUPABASE_URL ?? "",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey,
    SUPABASE_SECRET_KEY: rawEnv.SUPABASE_SECRET_KEY ?? "",
    SUPABASE_SERVICE_ROLE_KEY: rawEnv.SUPABASE_SERVICE_ROLE_KEY ?? "",
    NEXT_PUBLIC_APP_URL: rawEnv.NEXT_PUBLIC_APP_URL ?? "",
    N8N_INTERNAL_SECRET: rawEnv.N8N_INTERNAL_SECRET ?? "",
    N8N_WEBHOOK_URL: rawEnv.N8N_WEBHOOK_URL ?? "",
    GEMINI_API_KEY: rawEnv.GEMINI_API_KEY ?? "",
    DEMO_MODE: rawEnv.DEMO_MODE === "false" ? "false" : "true",
    PUBLIC_DEMO_ENABLED:
      rawEnv.PUBLIC_DEMO_ENABLED === "false" ? "false" : "true",
    EMAIL_TEST_RECIPIENT: rawEnv.EMAIL_TEST_RECIPIENT ?? "",
    EMAIL_DELIVERY_MODE: normalizedDeliveryMode,
    LOCAL_SANDBOX_MODE:
      rawEnv.LOCAL_SANDBOX_MODE === "true" ? "true" : "false",
  });

  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push(`${issue.path.join(".")}: ${issue.message}`);
    }
  }

  // Hosted Vercel deployments NEVER allow local sandbox bypass
  const localSandboxRequested = rawEnv.LOCAL_SANDBOX_MODE === "true";
  const localSandboxActive = localSandboxRequested && !isVercelHosted;

  if (localSandboxRequested && isVercelHosted) {
    errors.push(
      "LOCAL_SANDBOX_MODE=true is disallowed in hosted Vercel deployments; configure cloud Supabase credentials."
    );
  }

  const hasSupabaseUrl = Boolean(rawEnv.NEXT_PUBLIC_SUPABASE_URL?.trim());
  const hasSupabasePub = publishableKey.length >= 10;
  const hasSupabaseServer = serverKeyInfo.key.length >= 10;

  const databaseConfigured =
    hasSupabaseUrl && hasSupabaseServer && errors.length === 0;
  const authConfigured = hasSupabaseUrl && hasSupabasePub && errors.length === 0;
  const supabaseConfigured = databaseConfigured && authConfigured;

  if (!localSandboxActive && !supabaseConfigured) {
    if (!hasSupabaseUrl) {
      errors.push("Missing NEXT_PUBLIC_SUPABASE_URL.");
    }
    if (!hasSupabasePub) {
      errors.push("Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
    }
    if (!hasSupabaseServer) {
      errors.push(
        "Missing SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY)."
      );
    }
  }

  const n8nSecret = rawEnv.N8N_INTERNAL_SECRET?.trim() ?? "";
  const n8nConfigured = n8nSecret.length >= 16;
  const n8nWebhookConfigured = Boolean(rawEnv.N8N_WEBHOOK_URL?.trim());

  if (!n8nConfigured) {
    warnings.push(
      "N8N_INTERNAL_SECRET is missing or <16 chars; internal n8n endpoints stay locked."
    );
  }

  const geminiConfigured = Boolean(rawEnv.GEMINI_API_KEY?.trim());
  if (!geminiConfigured) {
    warnings.push(
      "GEMINI_API_KEY is not configured; AI Growth Analyst runs in deterministic rule-based mode."
    );
  }

  const testEmailConfigured = Boolean(rawEnv.EMAIL_TEST_RECIPIENT?.trim());
  if (normalizedDeliveryMode === "test_inbox" && !testEmailConfigured) {
    warnings.push(
      "EMAIL_DELIVERY_MODE=test_inbox without EMAIL_TEST_RECIPIENT; outbound delivery stays disabled."
    );
  }

  const mode: EnvValidationResult["mode"] = supabaseConfigured
    ? "supabase"
    : localSandboxActive
      ? "local_sandbox"
      : "unconfigured";

  return {
    valid: errors.length === 0 && mode !== "unconfigured",
    mode,
    demoMode: rawEnv.DEMO_MODE !== "false",
    publicDemoEnabled: rawEnv.PUBLIC_DEMO_ENABLED !== "false",
    emailDeliveryMode: normalizedDeliveryMode,
    isVercelHosted,
    errors,
    warnings,
    database: {
      configured: databaseConfigured,
      keyFormat: serverKeyInfo.format,
    },
    authentication: {
      configured: authConfigured,
    },
    integrations: {
      supabaseConfigured,
      n8nConfigured,
      n8nWebhookConfigured,
      geminiConfigured,
      testEmailConfigured,
    },
  };
}

/**
 * Resolves the canonical public HTTPS origin without accidentally falling back
 * to localhost in hosted Vercel environments.
 */
export function resolvePublicAppUrl(
  requestHeaders?: Headers,
  env: NodeJS.ProcessEnv = process.env
): string {
  // Read the server's URL at runtime so reused builds generate links for their current host.
  const configured = env.NEXT_PUBLIC_APP_URL?.trim();
  const isVercel =
    process.env.VERCEL === "1" || Boolean(process.env.VERCEL_ENV);

  if (configured && !(isVercel && configured.includes("localhost"))) {
    return configured.replace(/\/+$/, "");
  }

  const fwdHost = requestHeaders?.get("x-forwarded-host")?.trim();
  const fwdProto = requestHeaders?.get("x-forwarded-proto")?.trim() || "https";
  if (fwdHost) {
    return `${fwdProto}://${fwdHost}`.replace(/\/+$/, "");
  }

  const host = requestHeaders?.get("host")?.trim();
  if (host) {
    const proto = host.includes("localhost") || host.startsWith("127.") ? "http" : "https";
    return `${proto}://${host}`.replace(/\/+$/, "");
  }

  const vercelProdUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProdUrl) {
    return `https://${vercelProdUrl.replace(/^https?:\/\//, "")}`.replace(/\/+$/, "");
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/^https?:\/\//, "")}`.replace(/\/+$/, "");
  }

  return configured?.replace(/\/+$/, "") || "http://localhost:3000";
}

export function getPublicAppUrl(): string {
  return resolvePublicAppUrl();
}

export function isLocalSandboxMode(): boolean {
  const isVercel =
    process.env.VERCEL === "1" || Boolean(process.env.VERCEL_ENV);
  if (isVercel) return false;
  return process.env.LOCAL_SANDBOX_MODE === "true";
}

export function isDemoMode(): boolean {
  return process.env.DEMO_MODE !== "false";
}

export function isPublicDemoEnabled(): boolean {
  return process.env.PUBLIC_DEMO_ENABLED !== "false";
}
