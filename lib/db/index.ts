import { isLocalSandboxMode, validateEnv } from "@/lib/env";
import { LocalSandboxStore } from "./local-store";
import type { DataStore } from "./store";
import { SupabaseStore } from "./supabase-store";

let cachedLocalStore: LocalSandboxStore | null = null;
let cachedSupabaseStore: SupabaseStore | null = null;

export function getDataStore(): DataStore {
  const env = validateEnv();
  if (env.mode === "supabase") {
    if (!cachedSupabaseStore) cachedSupabaseStore = new SupabaseStore();
    return cachedSupabaseStore;
  }

  if (env.mode === "local_sandbox" && isLocalSandboxMode()) {
    if (!cachedLocalStore) cachedLocalStore = new LocalSandboxStore();
    return cachedLocalStore;
  }

  throw new Error(
    `Database is not configured (${env.errors.join("; ")}). Configure Supabase in .env.local or enable LOCAL_SANDBOX_MODE=true for offline evaluation.`
  );
}
