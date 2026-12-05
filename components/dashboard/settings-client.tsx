"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw, ShieldCheck } from "lucide-react";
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

export function SettingsClient({
  isAdmin,
  demoMode,
  envMode,
  emailDeliveryMode,
  testRecipient,
  warnings,
}: {
  isAdmin: boolean;
  demoMode: boolean;
  envMode: string;
  emailDeliveryMode: string;
  testRecipient: string | null;
  warnings: string[];
}) {
  const router = useRouter();
  const [resetting, setResetting] = useState(false);

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      const res = await fetch("/api/admin/demo/reset", { method: "POST" });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        toast.error(data.error ?? "Demo reset failed.");
        return;
      }
      toast.success(data.message ?? "Demo dataset restored.");
      router.refresh();
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          System Settings &amp; Guardrails
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Environment posture, email safety limits, role governance, and demo
          dataset controls.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              Runtime &amp; Email Safety Posture
            </CardTitle>
            <CardDescription>
              Server-enforced environment flags
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span>Database Backend Mode</span>
              <Badge variant="blue">{envMode}</Badge>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span>Demo Mode</span>
              <Badge variant={demoMode ? "amber" : "green"}>
                {demoMode ? "Enabled (DEMO_MODE=true)" : "Production"}
              </Badge>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span>Email Delivery Mode</span>
              <Badge variant="neutral">{emailDeliveryMode}</Badge>
            </div>
            <div className="flex justify-between">
              <span>Configured Test Recipient</span>
              <span className="font-mono">{testRecipient ?? "Not set"}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Controlled Demo Reset</CardTitle>
            <CardDescription>
              Restore the simulated 347-registration / ₹1,100-expense dataset
              for repeatable demonstrations.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {isAdmin && demoMode ? (
              <Button
                variant="outline"
                onClick={handleResetDemo}
                disabled={resetting}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {resetting ? "Resetting..." : "Reset & Reseed Demo Dataset"}
              </Button>
            ) : (
              <p className="text-slate-500">
                Demo reset requires Admin role with <code>DEMO_MODE=true</code>.
              </p>
            )}
            {warnings.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                <div className="font-semibold">Configuration Notices</div>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
