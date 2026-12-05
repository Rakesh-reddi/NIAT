import { headers } from "next/headers";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { DemoWorkspace } from "@/components/demo/demo-workspace";
import { getDataStore } from "@/lib/db";
import { buildSanitizedDemoState } from "@/lib/demo/build-demo-state";
import { getDemoSessionIdFromCookies } from "@/lib/demo/session";
import { isPublicDemoEnabled, validateEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export default async function PublicDemoPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const query = await searchParams;
  const env = validateEnv();

  if (!env.valid) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-5 w-5" />
            Cloud Database Configuration Required
          </div>
          <p className="mt-2 text-xs leading-relaxed">
            Configure your dedicated Supabase cloud credentials in Vercel /{" "}
            <code>.env.local</code> and apply the database migrations + seed SQL
            before launching the hosted interactive demo.
          </p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-xs">
            {env.errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
          <div className="mt-4 flex gap-3 text-xs">
            <Link href="/" className="font-medium text-blue-700 underline">
              Back to Homepage
            </Link>
            <Link href="/login" className="font-medium text-blue-700 underline">
              Admin Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!isPublicDemoEnabled()) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center text-sm text-slate-600">
        Public reviewer demonstration mode is currently disabled (`PUBLIC_DEMO_ENABLED=false`).
      </div>
    );
  }

  const reqHeaders = await headers();
  const existingSessionId = await getDemoSessionIdFromCookies();
  const store = getDataStore();
  const validSession = existingSessionId
    ? await store.getDemoSession(existingSessionId)
    : null;

  const initialState = await buildSanitizedDemoState({
    demoSessionId: validSession?.id ?? null,
    requestHeaders: reqHeaders,
  });

  if (!initialState) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center text-sm text-slate-600">
        Demonstration campaign <code>AI60-001</code> was not found. Run{" "}
        <code>supabase/seed.sql</code> in your Supabase project first.
      </div>
    );
  }

  return (
    <DemoWorkspace
      initialState={initialState}
      initialTab={query.tab ?? "overview"}
    />
  );
}
