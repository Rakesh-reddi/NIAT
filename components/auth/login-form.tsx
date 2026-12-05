"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, GraduationCap, Loader2, Lock } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";

export function LoginForm({
  envMode,
  envErrors,
  nextPath,
}: {
  envMode: "supabase" | "local_sandbox" | "unconfigured";
  envErrors: string[];
  nextPath: string | null;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submitLogin = async (loginEmail: string, loginPassword: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        role?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        toast.error(data.error ?? "Sign-in failed.");
        return;
      }
      toast.success("Signed in successfully.");
      const target =
        nextPath && nextPath.startsWith("/")
          ? nextPath
          : data.role === "campus_ambassador"
            ? "/ambassador"
            : "/dashboard";
      router.push(target);
      router.refresh();
    } catch {
      toast.error("Unable to reach authentication service.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitLogin(email, password);
  };

  return (
    <div className="w-full max-w-md space-y-4">
      <div className="flex flex-col items-center text-center">
        <Link
          href="/"
          className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs"
        >
          <GraduationCap className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          Campus Growth Engine
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Acquire. Engage. Convert. Scale.
        </p>
      </div>

      {envMode === "unconfigured" && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Cloud Supabase Configuration Required
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {envErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
          <p className="mt-2">
            Add your dedicated Supabase project keys to{" "}
            <code className="font-mono">.env.local</code> (locally) or Vercel
            Project Settings, run the SQL migrations + seed script, and create
            an admin account via{" "}
            <code className="font-mono">scripts/create-admin.ts</code>.
          </p>
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Sign in to Admin Workspace</CardTitle>
            <Badge variant={envMode === "supabase" ? "green" : "amber"}>
              {envMode === "supabase"
                ? "Supabase Auth"
                : envMode === "local_sandbox"
                  ? "Local Sandbox"
                  : "Unconfigured"}
            </Badge>
          </div>
          <CardDescription>
            Protected console for Admins, Growth Managers, and Campus
            Ambassadors.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="login-email">Authorized Email</Label>
              <Input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                placeholder="admin@yourorganization.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={envMode === "unconfigured" || loading}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password">Password</Label>
              <Input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={envMode === "unconfigured" || loading}
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={envMode === "unconfigured" || loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  Sign In
                </>
              )}
            </Button>
          </form>

          {envMode === "local_sandbox" && (
            <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
              <p className="mb-2 text-[11px] font-medium text-slate-500">
                Local Development Quick Sign-In (Disabled in Production):
              </p>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading}
                  onClick={() =>
                    submitLogin("admin@campusgrowth.local", "AdminDemo!2026")
                  }
                >
                  Admin
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading}
                  onClick={() =>
                    submitLogin("growth@campusgrowth.local", "GrowthDemo!2026")
                  }
                >
                  Growth Mgr
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading}
                  onClick={() =>
                    submitLogin(
                      "ambassador@campusgrowth.local",
                      "AmbassadorDemo!2026"
                    )
                  }
                >
                  Ambassador
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="space-y-1.5 text-center text-xs text-slate-500">
        <div>
          Reviewing the NxtWave assessment?{" "}
          <Link
            href="/demo"
            className="font-medium text-blue-600 hover:underline"
          >
            Explore Hosted Live Demo without logging in →
          </Link>
        </div>
        <div>
          <Link
            href="/workshops/ai-project-60"
            className="text-slate-600 hover:underline"
          >
            Test Public Student Registration
          </Link>
        </div>
      </div>
      <p className="text-center text-[11px] text-slate-400">
        Assessment Prototype Disclaimer: Not an official NxtWave product.
      </p>
    </div>
  );
}
