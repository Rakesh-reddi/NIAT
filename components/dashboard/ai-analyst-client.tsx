"use client";

import React, { useState } from "react";
import { Cpu, Lock, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type { AiAnalystReport } from "@/features/ai-analyst/analyzer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function AiAnalystClient({
  campaignId,
  initialReport,
  aggregatePayloadPreview,
  geminiConfigured,
}: {
  campaignId: string;
  initialReport: AiAnalystReport;
  aggregatePayloadPreview: Record<string, unknown>;
  geminiConfigured: boolean;
}) {
  const [report, setReport] = useState(initialReport);
  const [loading, setLoading] = useState(false);

  const regenerate = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/ai-analyst", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ campaignId }),
      });
      const data = (await res.json()) as {
        report?: AiAnalystReport;
        error?: string;
      };
      if (!res.ok || !data.report) {
        toast.error(data.error ?? "Analysis failed.");
        return;
      }
      setReport(data.report);
      toast.success(`Generated analysis (${data.report.engineLabel}).`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">
              AI Growth Analyst
            </h1>
            <Badge
              variant={report.engine === "gemini" ? "blue" : "amber"}
            >
              {report.engineLabel}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Receives ONLY aggregate campaign statistics (zero student PII).
            Recommendations are advisory and never modify campaigns or send
            messages automatically.
          </p>
        </div>

        <Button onClick={regenerate} disabled={loading} size="sm">
          <Sparkles className="h-3.5 w-3.5" />
          {loading ? "Analyzing..." : "Refresh Analysis"}
        </Button>
      </div>

      {/* Executive Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-blue-600" />
            Executive Assessment
          </CardTitle>
          <CardDescription>
            {geminiConfigured
              ? "Powered by Gemini API with strict Zod schema validation."
              : "GEMINI_API_KEY not configured — deterministic rule-based evaluation active."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
            {report.executiveSummary}
          </p>
        </CardContent>
      </Card>

      {/* Measured Facts vs Assumptions */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Measured Facts (Database)</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-4 text-xs text-slate-700 dark:text-slate-300">
              {report.measuredFacts.map((fact, idx) => (
                <li key={idx}>{fact}</li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Assumptions, Missing Info &amp; Bottlenecks</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <ul className="list-disc space-y-1.5 pl-4 text-slate-700 dark:text-slate-300">
              {report.assumptionsAndGaps.map((gap, idx) => (
                <li key={idx}>{gap}</li>
              ))}
            </ul>
            {report.bottlenecks.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-amber-900">
                <div className="font-semibold">Identified Bottlenecks</div>
                <ul className="mt-1 list-disc space-y-1 pl-4">
                  {report.bottlenecks.map((b, i) => (
                    <li key={i}>{b}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 3 Prioritized Actions */}
      <Card>
        <CardHeader>
          <CardTitle>3 Prioritized Growth Actions (Budget-Constrained)</CardTitle>
          <CardDescription>
            Action budgets stay within remaining campaign allowance.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          {report.prioritizedActions.map((act, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800"
            >
              <div className="flex items-center justify-between gap-2">
                <Badge variant="blue">Priority #{idx + 1}</Badge>
                <span className="font-mono font-semibold">
                  Est. ₹{act.estimatedBudgetRupees}
                </span>
              </div>
              <h3 className="mt-2 font-semibold text-slate-900 dark:text-slate-100">
                {act.title}
              </h3>
              <p className="mt-1.5 text-slate-600 dark:text-slate-400">
                {act.rationale}
              </p>
              <div className="mt-3 rounded bg-slate-50 p-2 font-medium text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                {act.expectedImpact}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Channel Assessment & Forecast */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Channel Cost &amp; Performance Comparison</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div>
              <strong>Top Performing:</strong>{" "}
              {report.channelAssessment.topPerforming}
            </div>
            <div>
              <strong>Underperforming:</strong>{" "}
              {report.channelAssessment.underperforming}
            </div>
            <div>
              <strong>Cost Comparison:</strong>{" "}
              {report.channelAssessment.costComparison}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Outcome Forecast Range (Projection)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-lg border border-slate-200 p-2.5">
                <div className="text-[10px] text-slate-500">Conservative</div>
                <div className="text-lg font-bold tabular-nums">
                  {report.forecastRange.conservativeTotal}
                </div>
              </div>
              <div className="rounded-lg border border-blue-200 bg-blue-50/70 p-2.5 text-blue-900">
                <div className="text-[10px]">Base</div>
                <div className="text-lg font-bold tabular-nums">
                  {report.forecastRange.baseTotal}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 p-2.5">
                <div className="text-[10px] text-slate-500">Optimistic</div>
                <div className="text-lg font-bold tabular-nums">
                  {report.forecastRange.optimisticTotal}
                </div>
              </div>
            </div>
            <p className="text-slate-500">{report.forecastRange.notes}</p>
          </CardContent>
        </Card>
      </div>

      {/* Privacy Guarantee Transparency */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xs">
            <Lock className="h-3.5 w-3.5 text-emerald-600" />
            Privacy Guarantee — Aggregate-Only Payload Sent to Analyst
          </CardTitle>
        </CardHeader>
        <CardContent>
          <pre className="max-h-56 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
            {JSON.stringify(aggregatePayloadPreview, null, 2)}
          </pre>
        </CardContent>
      </Card>
    </div>
  );
}
