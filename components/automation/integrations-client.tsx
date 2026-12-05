"use client";

import React, { useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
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

export type IntegrationBadgeStatus =
  | "Connected and verified"
  | "Configured but unverified"
  | "Not connected"
  | "Simulated"
  | "Disabled"
  | "Error";

export interface IntegrationItem {
  key: string;
  name: string;
  status: IntegrationBadgeStatus;
  detail: string;
  required: string;
}

export function IntegrationsClient({
  initialItems,
}: {
  initialItems: IntegrationItem[];
}) {
  const [items, setItems] = useState(initialItems);
  const [checking, setChecking] = useState(false);

  const badgeVariant = (status: IntegrationBadgeStatus) => {
    if (status === "Connected and verified") return "green";
    if (status === "Configured but unverified" || status === "Simulated")
      return "amber";
    if (status === "Error") return "red";
    return "neutral";
  };

  const runLiveChecks = async () => {
    setChecking(true);
    try {
      const res = await fetch("/api/admin/integrations/check", {
        method: "POST",
      });
      const data = (await res.json()) as {
        database?: { status: IntegrationBadgeStatus; detail: string };
        n8n?: { status: IntegrationBadgeStatus; detail: string };
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "Check failed.");
        return;
      }
      setItems((prev) =>
        prev.map((item) => {
          if (item.key === "supabase_db" && data.database) {
            return {
              ...item,
              status: data.database.status,
              detail: data.database.detail,
            };
          }
          if (item.key === "n8n" && data.n8n) {
            return {
              ...item,
              status: data.n8n.status,
              detail: data.n8n.detail,
            };
          }
          return item;
        })
      );
      toast.success("Live integration verification complete.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            System Health &amp; Integrations
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Live status across deployment, database, authentication, n8n, email,
            and AI integrations. Optional services never break core signups.
          </p>
        </div>

        <Button size="sm" onClick={runLiveChecks} disabled={checking}>
          <RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} />
          {checking ? "Verifying..." : "Verify Live Connections"}
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((item) => (
          <Card key={item.key}>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>{item.name}</CardTitle>
                <Badge variant={badgeVariant(item.status)}>{item.status}</Badge>
              </div>
              <CardDescription>{item.required}</CardDescription>
            </CardHeader>
            <CardContent className="text-xs text-slate-600 dark:text-slate-400">
              {item.detail}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-5 text-xs">
          <span>
            Need setup steps for Supabase, Vercel, or n8n Cloud?
          </span>
          <Link href="/help" className="font-medium text-blue-600 hover:underline">
            Open Beginner Setup Guide →
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
