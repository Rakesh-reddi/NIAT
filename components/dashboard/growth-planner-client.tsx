"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";
import {
  buildScenarioComparison,
  calculateGrowthProjection,
  DEFAULT_PLANNER_INPUTS,
  type GrowthPlannerInputs,
} from "@/features/growth-planner/model";
import { formatINRFromPaise } from "@/lib/utils/format";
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

export function GrowthPlannerClient({
  campaignId,
  campaignName,
  campaignBudgetPaise,
  actualExpenditurePaise,
  targetRegistrations,
}: {
  campaignId: string;
  campaignName: string;
  campaignBudgetPaise: number;
  actualExpenditurePaise: number;
  targetRegistrations: number;
}) {
  const [inputs, setInputs] = useState<GrowthPlannerInputs>(DEFAULT_PLANNER_INPUTS);
  const [saving, setSaving] = useState(false);

  const projection = useMemo(() => calculateGrowthProjection(inputs), [inputs]);
  const scenarios = useMemo(() => buildScenarioComparison(inputs), [inputs]);

  const campaignBudgetRupees = campaignBudgetPaise / 100;
  const exceedsBudget = projection.totalAllocatedBudgetRupees > campaignBudgetRupees;

  const updateNum = (field: keyof Omit<GrowthPlannerInputs, "budgetAllocationsRupees">, value: string) => {
    const parsed = Number(value);
    setInputs((prev) => ({
      ...prev,
      [field]: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
    }));
  };

  const updateBudget = (
    key: keyof GrowthPlannerInputs["budgetAllocationsRupees"],
    value: string
  ) => {
    const parsed = Number(value);
    setInputs((prev) => ({
      ...prev,
      budgetAllocationsRupees: {
        ...prev.budgetAllocationsRupees,
        [key]: Number.isFinite(parsed) && parsed >= 0 ? parsed : 0,
      },
    }));
  };

  const saveAllocations = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/budget-allocations", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId,
          allocations: [
            {
              channel: "campus",
              allocated_amount_paise: inputs.budgetAllocationsRupees.campusActivation * 100,
            },
            {
              channel: "student_referral",
              allocated_amount_paise: inputs.budgetAllocationsRupees.referralActivation * 100,
            },
            {
              channel: "creative_testing",
              allocated_amount_paise: inputs.budgetAllocationsRupees.creativeTesting * 100,
            },
            {
              channel: "contingency",
              allocated_amount_paise: inputs.budgetAllocationsRupees.contingency * 100,
            },
          ],
        }),
      });
      if (!res.ok) {
        toast.error("Failed to save budget allocations.");
        return;
      }
      toast.success("Planned budget allocations saved to campaign.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">
              Interactive Growth Planner
            </h1>
            <Badge variant="amber">Unvalidated Planning Assumptions</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Model acquisition funnel math &amp; budget allocations for{" "}
            <strong>{campaignName}</strong> without altering actual recorded expenses.
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => setInputs(DEFAULT_PLANNER_INPUTS)}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset Default Scenario
        </Button>
      </div>

      {/* Warning banner if planned budget exceeds campaign budget */}
      {exceedsBudget && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Planned allocations total{" "}
            <strong>₹{projection.totalAllocatedBudgetRupees}</strong>, which
            exceeds the campaign budget of{" "}
            <strong>{formatINRFromPaise(campaignBudgetPaise)}</strong>.
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Input Controls */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Funnel &amp; Viral Loop Assumptions</CardTitle>
            <CardDescription>
              Adjust channel reach and conversion rates to project registrations.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>College Communities</Label>
                <Input
                  type="number"
                  value={inputs.communities}
                  onChange={(e) => updateNum("communities", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Eligible Students / Community</Label>
                <Input
                  type="number"
                  value={inputs.reachPerCommunity}
                  onChange={(e) => updateNum("reachPerCommunity", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Community Conv. Rate (%)</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={inputs.communityConversionPct}
                  onChange={(e) =>
                    updateNum("communityConversionPct", e.target.value)
                  }
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Authorized Email Recipients</Label>
                <Input
                  type="number"
                  value={inputs.emailRecipients}
                  onChange={(e) => updateNum("emailRecipients", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Email Conversion Rate (%)</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={inputs.emailConversionPct}
                  onChange={(e) => updateNum("emailConversionPct", e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Referral Sharing Rate (%)</Label>
                <Input
                  type="number"
                  step="1"
                  value={inputs.referralSharingRatePct}
                  onChange={(e) =>
                    updateNum("referralSharingRatePct", e.target.value)
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Incremental Reach / Sharer</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={inputs.incrementalReachPerSharer}
                  onChange={(e) =>
                    updateNum("incrementalReachPerSharer", e.target.value)
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Referral Conv. Rate (%)</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={inputs.referralConversionPct}
                  onChange={(e) =>
                    updateNum("referralConversionPct", e.target.value)
                  }
                />
              </div>
            </div>

            {/* Interactive Budget Allocator */}
            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <div className="text-sm font-semibold">
                    Interactive Budget Allocator (Planned INR)
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Actual recorded expenditure is tracked separately:{" "}
                    <strong>{formatINRFromPaise(actualExpenditurePaise)}</strong>
                  </div>
                </div>
                <Button size="sm" onClick={saveAllocations} disabled={saving}>
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "Saving..." : "Save Allocations"}
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1">
                  <Label>Campus Activation (₹)</Label>
                  <Input
                    type="number"
                    value={inputs.budgetAllocationsRupees.campusActivation}
                    onChange={(e) =>
                      updateBudget("campusActivation", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Referral Activation (₹)</Label>
                  <Input
                    type="number"
                    value={inputs.budgetAllocationsRupees.referralActivation}
                    onChange={(e) =>
                      updateBudget("referralActivation", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Creative Testing (₹)</Label>
                  <Input
                    type="number"
                    value={inputs.budgetAllocationsRupees.creativeTesting}
                    onChange={(e) =>
                      updateBudget("creativeTesting", e.target.value)
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Contingency (₹)</Label>
                  <Input
                    type="number"
                    value={inputs.budgetAllocationsRupees.contingency}
                    onChange={(e) => updateBudget("contingency", e.target.value)}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Projection Summary & Scenario Comparison */}
        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Projected Output (Base Model)</CardTitle>
              <CardDescription>
                Target benchmark: {targetRegistrations} registrations within{" "}
                {formatINRFromPaise(campaignBudgetPaise)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <span>Campus Registrations</span>
                <strong className="tabular-nums">
                  {projection.campusRegistrations}
                </strong>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <span>Authorized Email Registrations</span>
                <strong className="tabular-nums">
                  {projection.emailRegistrations}
                </strong>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <span>Initial Registrations Subtotal</span>
                <strong className="tabular-nums">
                  {projection.initialRegistrations}
                </strong>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                <span>Referral Registrations</span>
                <strong className="tabular-nums">
                  {projection.referralRegistrations}
                </strong>
              </div>
              <div className="flex justify-between rounded-lg bg-blue-50 px-3 py-2.5 text-sm font-semibold text-blue-900 dark:bg-blue-950/60 dark:text-blue-200">
                <span>Projected Total Registrations</span>
                <span className="tabular-nums">
                  {projection.projectedTotalRegistrations}
                </span>
              </div>
              <div className="flex justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60">
                <span>Projected Blended CPR</span>
                <strong className="tabular-nums">
                  {projection.projectedCprRupees !== null
                    ? `₹${projection.projectedCprRupees.toFixed(2)}`
                    : "N/A"}
                </strong>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Scenario Comparison</CardTitle>
              <CardDescription>
                Conservative vs Base vs Optimistic sensitivity bands
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {[scenarios.conservative, scenarios.base, scenarios.optimistic].map(
                (sc) => (
                  <div
                    key={sc.label}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <div>
                      <div className="font-semibold">{sc.label}</div>
                      <div className="text-[11px] text-slate-500">
                        Campus {sc.projection.campusRegistrations} · Email{" "}
                        {sc.projection.emailRegistrations} · Ref{" "}
                        {sc.projection.referralRegistrations}
                      </div>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="text-sm font-bold">
                        {sc.projection.projectedTotalRegistrations}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        CPR{" "}
                        {sc.projection.projectedCprRupees !== null
                          ? `₹${sc.projection.projectedCprRupees.toFixed(2)}`
                          : "N/A"}
                      </div>
                    </div>
                  </div>
                )
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
