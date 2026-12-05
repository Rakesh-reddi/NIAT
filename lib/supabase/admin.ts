import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseServerKey } from "@/lib/env";

let adminClient: SupabaseClient | null = null;
let cachedKeySignature = "";

/**
 * Server-only Supabase client authenticated with SUPABASE_SECRET_KEY (preferred)
 * or SUPABASE_SERVICE_ROLE_KEY. Never import this module in Client Components.
 */
export function createSupabaseAdminClient(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("createSupabaseAdminClient must never run in the browser.");
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const { key: serverKey } = getSupabaseServerKey();

  if (!url || !serverKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY / SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  const signature = `${url}::${serverKey.slice(0, 12)}`;
  if (!adminClient || cachedKeySignature !== signature) {
    adminClient = createClient(url, serverKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
    cachedKeySignature = signature;
  }

  return adminClient;
}
