"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Plus } from "lucide-react";
import { toast } from "sonner";
import { formatINRFromPaise, formatPct } from "@/lib/utils/format";
import type { Experiment } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input, Label, SelectField, Textarea } from "@/components/ui/input";

export interface ExperimentVariantView {
  id: string;
  experiment_id: string;
  name: string;
  marketing_copy: string;
  trackingCode: string | null;
  recorded_reach: number | null;
  expenditure_paise: number;
  visits: number;
  uniqueRegistrations: number;
  denominatorLabel: string;
  conversionRatePct: number | null;
  cprPaise: number | null;
  hasSufficientData: boolean;
}

export function ExperimentsClient({
  campaignId,
  initialExperiments,
  initialVariantsByExp,
}: {
  campaignId: string;
  initialExperiments: Experiment[];
  initialVariantsByExp: Record<string, ExperimentVariantView[]>;
}) {
  const router = useRouter();
  const [experiments, setExperiments] = useState(initialExperiments);
  const [variantsByExp, setVariantsByExp] = useState(initialVariantsByExp);
  const [open, setOpen] = useState(false);

  const [name, setName] = useState("");
  const [hypothesis, setHypothesis] = useState("");
  const [channel, setChannel] = useState("campus");
  const [varACopy, setVarACopy] = useState("");
  const [varBCopy, setVarBCopy] = useState("");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/experiments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaign_id: campaignId,
        name,
        hypothesis,
        channel,
        status: "running",
        variants: [
          { name: "Variant A", marketingCopy: varACopy },
          { name: "Variant B", marketingCopy: varBCopy },
        ],
      }),
    });
    if (!res.ok) {
      toast.error("Failed to create experiment.");
      return;
    }
    setOpen(false);
    setName("");
    setHypothesis("");
    setVarACopy("");
    setVarBCopy("");
    toast.success("Experiment created with tracking links.");
    router.refresh();
  };

  const handleUpdateLearning = async (
    id: string,
    learning_notes: string,
    status: Experiment["status"]
  ) => {
    const res = await fetch(`/api/admin/experiments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ learning_notes, status }),
    });
    if (res.ok) {
      setExperiments((prev) =>
        prev.map((e) => (e.id === id ? { ...e, learning_notes, status } : e))
      );
      toast.success("Experiment updated.");
    }
  };

  const handleVariantMetricsUpdate = async (
    expId: string,
    variantId: string,
    reachStr: string,
    spendRupeesStr: string
  ) => {
    const recorded_reach = reachStr.trim() === "" ? null : Number(reachStr);
    const expenditure_paise = Math.max(
      0,
      Math.round((Number(spendRupeesStr) || 0) * 100)
    );
    const res = await fetch(`/api/admin/experiments/variants/${variantId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ recorded_reach, expenditure_paise }),
    });
    if (res.ok) {
      setVariantsByExp((prev) => ({
        ...prev,
        [expId]: (prev[expId] ?? []).map((v) =>
          v.id === variantId
            ? { ...v, recorded_reach, expenditure_paise }
            : v
        ),
      }));
      toast.success("Variant reach & expenditure saved.");
      router.refresh();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Marketing Experimentation Engine
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Test messaging and distribution hypotheses with tracked variants.
            Unavailable denominators display N/A and winners are never
            auto-declared on insufficient sample size.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" />
              New Experiment
            </Button>
          </DialogTrigger>
          <DialogContent title="Create A/B Marketing Experiment">
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="space-y-1">
                <Label>Experiment Name</Label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Channel</Label>
                <SelectField
                  value={channel}
                  onChange={(e) => setChannel(e.target.value)}
                >
                  <option value="campus">Campus</option>
                  <option value="student_referral">Student Referral</option>
                  <option value="email">Email</option>
                </SelectField>
              </div>
              <div className="space-y-1">
                <Label>Hypothesis</Label>
                <Textarea
                  required
                  value={hypothesis}
                  onChange={(e) => setHypothesis(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Variant A Copy</Label>
                <Input
                  required
                  value={varACopy}
                  onChange={(e) => setVarACopy(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Variant B Copy</Label>
                <Input
                  required
                  value={varBCopy}
                  onChange={(e) => setVarBCopy(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Create Experiment</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="space-y-5">
        {experiments.map((exp) => {
          const variants = variantsByExp[exp.id] ?? [];
          const sufficient = variants.every((v) => v.hasSufficientData);

          return (
            <Card key={exp.id}>
              <CardHeader>
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={exp.status === "completed" ? "green" : "blue"}>
                        {exp.status}
                      </Badge>
                      <Badge variant="neutral">{exp.channel}</Badge>
                      {!sufficient && (
                        <Badge variant="amber">
                          Insufficient sample — no winner declared
                        </Badge>
                      )}
                    </div>
                    <CardTitle className="mt-2 text-base">{exp.name}</CardTitle>
                    <CardDescription className="mt-1">
                      <strong>Hypothesis:</strong> {exp.hypothesis}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    {exp.status !== "completed" && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleUpdateLearning(
                            exp.id,
                            exp.learning_notes,
                            "completed"
                          )
                        }
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Mark Completed
                      </Button>
                    )}
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  {variants.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {v.name}
                        </span>
                        <span className="font-mono text-[11px] text-blue-600">
                          {v.trackingCode ?? "No code"}
                        </span>
                      </div>
                      <p className="mt-1.5 rounded bg-slate-50 p-2 text-slate-700 dark:bg-slate-950 dark:text-slate-300">
                        &ldquo;{v.marketing_copy}&rdquo;
                      </p>

                      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                        <div className="rounded bg-slate-50 p-2 dark:bg-slate-900">
                          <div className="text-[10px] text-slate-500">
                            {v.denominatorLabel === "Unavailable"
                              ? "Denominator"
                              : v.denominatorLabel}
                          </div>
                          <div className="font-semibold tabular-nums">
                            {v.visits > 0
                              ? v.visits
                              : v.recorded_reach ?? "Unavailable"}
                          </div>
                        </div>
                        <div className="rounded bg-slate-50 p-2 dark:bg-slate-900">
                          <div className="text-[10px] text-slate-500">
                            Conv. Rate
                          </div>
                          <div className="font-semibold tabular-nums">
                            {v.conversionRatePct !== null
                              ? formatPct(v.conversionRatePct)
                              : "Unavailable"}
                          </div>
                        </div>
                        <div className="rounded bg-slate-50 p-2 dark:bg-slate-900">
                          <div className="text-[10px] text-slate-500">
                            Regs / CPR
                          </div>
                          <div className="font-semibold tabular-nums">
                            {v.uniqueRegistrations} ·{" "}
                            {v.cprPaise !== null
                              ? formatINRFromPaise(v.cprPaise, { decimals: 2 })
                              : "N/A"}
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 flex items-end gap-2">
                        <div className="flex-1">
                          <Label className="text-[10px]">
                            Recorded Reach
                          </Label>
                          <Input
                            type="number"
                            className="h-7 text-xs"
                            defaultValue={v.recorded_reach ?? ""}
                            id={`reach-${v.id}`}
                          />
                        </div>
                        <div className="flex-1">
                          <Label className="text-[10px]">Spend (₹)</Label>
                          <Input
                            type="number"
                            className="h-7 text-xs"
                            defaultValue={(v.expenditure_paise / 100).toFixed(0)}
                            id={`spend-${v.id}`}
                          />
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 px-2 text-xs"
                          onClick={() => {
                            const rEl = document.getElementById(
                              `reach-${v.id}`
                            ) as HTMLInputElement | null;
                            const sEl = document.getElementById(
                              `spend-${v.id}`
                            ) as HTMLInputElement | null;
                            void handleVariantMetricsUpdate(
                              exp.id,
                              v.id,
                              rEl?.value ?? "",
                              sEl?.value ?? "0"
                            );
                          }}
                        >
                          Update
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                  <div className="flex-1 space-y-1">
                    <div className="font-medium text-slate-700 dark:text-slate-300">
                      Learning Notes ({exp.decision || "Open"})
                    </div>
                    <p className="text-slate-600 dark:text-slate-400">
                      {exp.learning_notes || "Record observations once sample size reaches threshold."}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
