"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Download, Plus, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { formatINRFromPaise, formatPct } from "@/lib/utils/format";
import type {
  AggregateCampaignAnalytics,
  BudgetAllocation,
  CampusPartner,
  Expense,
} from "@/types/domain";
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
import { Input, Label, SelectField } from "@/components/ui/input";
import {
  DataTableContainer,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui/table";

export function AnalyticsClient({
  analytics,
  initialExpenses,
  budgetAllocations,
  partners,
  fromDate,
  toDate,
}: {
  analytics: AggregateCampaignAnalytics;
  initialExpenses: Expense[];
  budgetAllocations: BudgetAllocation[];
  partners: CampusPartner[];
  fromDate: string;
  toDate: string;
}) {
  const router = useRouter();
  const [expenses, setExpenses] = useState(initialExpenses);
  const [from, setFrom] = useState(fromDate);
  const [to, setTo] = useState(toDate);
  const [expOpen, setExpOpen] = useState(false);

  const [channel, setChannel] = useState("campus");
  const [partnerId, setPartnerId] = useState("");
  const [description, setDescription] = useState("");
  const [amountRupees, setAmountRupees] = useState("");
  const [expenseDate, setExpenseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const reversedIds = new Set(
    expenses
      .filter((e) => e.entry_type === "reversal" && e.reverses_expense_id)
      .map((e) => e.reverses_expense_id!)
  );

  const plannedTotalPaise = budgetAllocations.reduce(
    (s, b) => s + b.allocated_amount_paise,
    0
  );

  const applyFilter = () => {
    const qs = new URLSearchParams();
    if (from) qs.set("from", from);
    if (to) qs.set("to", to);
    router.push(`/analytics?${qs.toString()}`);
  };

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const paise = Math.round(Number(amountRupees) * 100);
    if (!Number.isFinite(paise) || paise <= 0) {
      toast.error("Enter a positive INR amount.");
      return;
    }
    const res = await fetch("/api/admin/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaign_id: analytics.campaignId,
        channel,
        partner_id: partnerId || null,
        description,
        amount_paise: paise,
        expense_date: expenseDate,
      }),
    });
    const data = (await res.json()) as { expense?: Expense; error?: string };
    if (!res.ok || !data.expense) {
      toast.error(data.error ?? "Failed to record expense.");
      return;
    }
    setExpenses((prev) => [data.expense!, ...prev]);
    setExpOpen(false);
    setDescription("");
    setAmountRupees("");
    toast.success("Actual expense recorded.");
    router.refresh();
  };

  const handleReverseExpense = async (expense: Expense) => {
    const res = await fetch(`/api/admin/expenses/${expense.id}/reverse`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        description: `Reversal: ${expense.description}`,
      }),
    });
    const data = (await res.json()) as { reversal?: Expense; error?: string };
    if (!res.ok || !data.reversal) {
      toast.error(data.error ?? "Failed to reverse expense.");
      return;
    }
    setExpenses((prev) => [data.reversal!, ...prev]);
    toast.success("Expense reversal entry recorded.");
    router.refresh();
  };

  const exportHref = `/api/admin/analytics/export?campaignId=${analytics.campaignId}${
    from ? `&from=${from}` : ""
  }${to ? `&to=${to}` : ""}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Growth Analytics &amp; Expense Ledger
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Measured KPIs, channel CPR, budget utilization, and integer-paise
            actual expense ledger (planned budgets never counted as spend).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={exportHref}
            download
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Export Analytics CSV
          </a>

          <Dialog open={expOpen} onOpenChange={setExpOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" />
                Record Expense
              </Button>
            </DialogTrigger>
            <DialogContent title="Record Actual Campaign Expense">
              <form onSubmit={handleRecordExpense} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Channel</Label>
                    <SelectField
                      value={channel}
                      onChange={(e) => setChannel(e.target.value)}
                    >
                      <option value="campus">Campus</option>
                      <option value="student_referral">Student Referral</option>
                      <option value="email">Email</option>
                      <option value="other">Other</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1">
                    <Label>Amount (INR ₹)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      required
                      placeholder="150"
                      value={amountRupees}
                      onChange={(e) => setAmountRupees(e.target.value)}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Expense Date</Label>
                    <Input
                      type="date"
                      required
                      value={expenseDate}
                      onChange={(e) => setExpenseDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Campus Partner (Optional)</Label>
                    <SelectField
                      value={partnerId}
                      onChange={(e) => setPartnerId(e.target.value)}
                    >
                      <option value="">None / Channel-level</option>
                      {partners.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Description</Label>
                  <Input
                    required
                    placeholder="e.g. Printed QR flyers for CSE block"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setExpOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Save Expense</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Date Range Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900">
        <div className="space-y-1">
          <Label>From Date</Label>
          <Input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label>To Date</Label>
          <Input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
        <Button size="sm" variant="outline" onClick={applyFilter}>
          Apply Range
        </Button>
        {(from || to) && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setFrom("");
              setTo("");
              router.push("/analytics");
            }}
          >
            Clear
          </Button>
        )}
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          [
            "Total Registrations",
            `${analytics.totalRegistrations} / ${analytics.targetRegistrations}`,
            `${analytics.targetAchievementPct}% achieved`,
          ],
          [
            "Actual Spend / Budget",
            formatINRFromPaise(analytics.totalExpenditurePaise),
            `Remaining: ${formatINRFromPaise(analytics.remainingBudgetPaise)}`,
          ],
          [
            "Blended CPR",
            analytics.blendedCprPaise !== null
              ? formatINRFromPaise(analytics.blendedCprPaise, { decimals: 2 })
              : "N/A",
            `Planned alloc: ${formatINRFromPaise(plannedTotalPaise)}`,
          ],
          [
            "Landing Conv. Rate",
            formatPct(analytics.landingPageConversionPct),
            `Denom: ${analytics.estimatedUniqueVisitors} est. unique visits`,
          ],
          [
            "Attendance Rate",
            formatPct(analytics.attendanceRatePct),
            analytics.attendanceRatePct === null
              ? "Unavailable until workshop runs"
              : `${analytics.attendanceCount} attended`,
          ],
        ].map(([title, val, sub]) => (
          <Card key={title}>
            <CardContent className="pt-4">
              <div className="text-xs text-slate-500">{title}</div>
              <div className="mt-1 text-xl font-bold tabular-nums">{val}</div>
              <div className="mt-1 text-[11px] text-slate-500">{sub}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Channel Attribution Table */}
      <Card>
        <CardHeader>
          <CardTitle>Channel Performance &amp; Cost Efficiency</CardTitle>
          <CardDescription>
            Channels without registrations display N/A for CPR rather than
            misleading zero cost.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTableContainer>
            <TableHead>
              <tr>
                <TableHeaderCell>Channel</TableHeaderCell>
                <TableHeaderCell className="text-right">
                  Registrations
                </TableHeaderCell>
                <TableHeaderCell className="text-right">Share</TableHeaderCell>
                <TableHeaderCell className="text-right">
                  Actual Spend
                </TableHeaderCell>
                <TableHeaderCell className="text-right">
                  Channel CPR
                </TableHeaderCell>
              </tr>
            </TableHead>
            <tbody>
              {analytics.channelBreakdown.map((ch) => (
                <TableRow key={ch.source}>
                  <TableCell className="font-medium capitalize">
                    {ch.source.replace(/_/g, " ")}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {ch.registrations}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {ch.sharePct}%
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatINRFromPaise(ch.expenditurePaise)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {ch.cprPaise !== null
                      ? formatINRFromPaise(ch.cprPaise, { decimals: 2 })
                      : "N/A"}
                  </TableCell>
                </TableRow>
              ))}
            </tbody>
          </DataTableContainer>
        </CardContent>
      </Card>

      {/* Expense Ledger */}
      <Card>
        <CardHeader>
          <CardTitle>Actual Expenditure Ledger</CardTitle>
          <CardDescription>
            Audit-safe integer-paise entries. Corrections use explicit reversal
            entries rather than silent deletion.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTableContainer>
            <TableHead>
              <tr>
                <TableHeaderCell>Date</TableHeaderCell>
                <TableHeaderCell>Description</TableHeaderCell>
                <TableHeaderCell>Channel</TableHeaderCell>
                <TableHeaderCell>Type</TableHeaderCell>
                <TableHeaderCell className="text-right">Amount</TableHeaderCell>
                <TableHeaderCell className="text-right">Action</TableHeaderCell>
              </tr>
            </TableHead>
            <tbody>
              {expenses.map((exp) => {
                const isReversed = reversedIds.has(exp.id);
                return (
                  <TableRow key={exp.id}>
                    <TableCell className="font-mono">{exp.expense_date}</TableCell>
                    <TableCell>
                      <div>{exp.description}</div>
                      {exp.is_simulated && (
                        <Badge variant="amber" className="mt-1">
                          Simulated
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="capitalize">
                      {exp.channel.replace(/_/g, " ")}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          exp.entry_type === "reversal" ? "red" : "neutral"
                        }
                      >
                        {exp.entry_type}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatINRFromPaise(exp.amount_paise)}
                    </TableCell>
                    <TableCell className="text-right">
                      {exp.entry_type === "expense" && !isReversed ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleReverseExpense(exp)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reverse
                        </Button>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          {isReversed ? "Reversed" : "—"}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </tbody>
          </DataTableContainer>
        </CardContent>
      </Card>
    </div>
  );
}
