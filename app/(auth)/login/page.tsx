import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { getAuthenticatedActor } from "@/lib/auth/session";
import { validateEnv } from "@/lib/env";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; status?: string }>;
}) {
  const params = await searchParams;
  const env = validateEnv();
  const actor = env.valid ? await getAuthenticatedActor() : null;

  if (actor) {
    redirect(actor.role === "campus_ambassador" ? "/ambassador" : "/dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12 dark:bg-slate-950">
      <LoginForm
        envMode={env.mode}
        envErrors={env.errors}
        nextPath={params.next ?? null}
      />
    </div>
  );
}
