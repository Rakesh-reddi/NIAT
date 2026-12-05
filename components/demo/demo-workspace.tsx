"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Building2,
  Calculator,
  Copy,
  Cpu,
  ExternalLink,
  FlaskConical,
  FolderKanban,
  GraduationCap,
  Handshake,
  LayoutDashboard,
  MailCheck,
  Megaphone,
  RotateCcw,
  Share2,
  ShieldCheck,
  Users,
  Workflow,
} from "lucide-react";
import { toast } from "sonner";
import {
  ChannelDistributionChart,
  CumulativeVsTargetChart,
  DailyRegistrationChart,
} from "@/components/dashboard/charts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  DataTableContainer,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui/table";
import {
  calculateGrowthProjection,
  DEFAULT_PLANNER_INPUTS,
  type GrowthPlannerInputs,
} from "@/features/growth-planner/model";
import type { CsvOutreachPreviewSummary } from "@/features/outreach/csv-matcher";
import type { DemoWorkspaceState } from "@/lib/demo/build-demo-state";
import { formatINRFromPaise, formatPct, formatShortDate } from "@/lib/utils/format";

const SAMPLE_DEMO_CSV = `college_id,roll_number,campaign_id
COL-HYD-01,22HYD361,AI60-001
COL-WGL-02,22WGL362,AI60-001
COL-RJY-03,22RJY363,AI60-001
COL-HYD-01,22HYD421,AI60-001
COL-WGL-02,22WGL432,AI60-001
COL-HYD-01,22UNKNOWN99,AI60-001`;

const TABS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "partners", label: "Campus Partners", icon: Handshake },
  { id: "referrals", label: "Referrals", icon: Share2 },
  { id: "outreach", label: "Outreach CSV", icon: MailCheck },
  { id: "planner", label: "Growth Planner", icon: Calculator },
  { id: "students", label: "Student CRM", icon: Users },
  { id: "colleges", label: "Colleges", icon: Building2 },
  { id: "campaigns", label: "Campaigns", icon: FolderKanban },
  { id: "assets", label: "Marketing Assets", icon: Megaphone },
  { id: "experiments", label: "Experiments", icon: FlaskConical },
  { id: "automation", label: "Automation", icon: Workflow },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "analyst", label: "Growth Analyst", icon: Cpu },
] as const;

type TabId = (typeof TABS)[number]["id"];

function restoreDemoPlanner(overrides: DemoWorkspaceState["plannerOverrides"]): GrowthPlannerInputs {
  return {
    ...DEFAULT_PLANNER_INPUTS,
    ...Object.fromEntries(
      Object.entries(overrides).filter(([field, value]) =>
        Object.hasOwn(DEFAULT_PLANNER_INPUTS, field) && Number.isFinite(value)
      )
    ),
  };
}

export function DemoWorkspace({
  initialState,
  initialTab,
}: {
  initialState: DemoWorkspaceState;
  initialTab: string;
}) {
  const validTab = TABS.some((t) => t.id === initialTab)
    ? (initialTab as TabId)
    : "overview";

  const [state, setState] = useState<DemoWorkspaceState>(initialState);
  const [activeTab, setActiveTab] = useState<TabId>(validTab);
  const [csvText, setCsvText] = useState(SAMPLE_DEMO_CSV);
  const [csvPreview, setCsvPreview] = useState<CsvOutreachPreviewSummary | null>(
    null
  );
  const [busy, setBusy] = useState(false);

  const [planner, setPlanner] = useState(() => restoreDemoPlanner(initialState.plannerOverrides));
  const plannerEdited = useRef(false);
  const projection = useMemo(
    () => calculateGrowthProjection(planner),
    [planner]
  );

  // Initialize isolated demo session cookie & refresh live state on mount
  useEffect(() => {
    let active = true;
    void fetch("/api/demo/state")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { ok?: boolean; state?: DemoWorkspaceState } | null) => {
        if (active && data?.ok && data.state) {
          setState(data.state);
          if (!plannerEdited.current) {
            setPlanner(restoreDemoPlanner(data.state.plannerOverrides));
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const refreshState = async () => {
    const res = await fetch("/api/demo/state");
    if (res.ok) {
      const data = (await res.json()) as { state?: DemoWorkspaceState };
      if (data.state) setState(data.state);
    }
  };

  const handleResetSession = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      if (res.ok) {
        await refreshState();
        setCsvPreview(null);
        plannerEdited.current = false;
        setPlanner(DEFAULT_PLANNER_INPUTS);
        toast.success("Isolated demo session reset to 347 baseline.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCsvPreview = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/demo/outreach-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvContent: csvText }),
      });
      const data = (await res.json()) as {
        summary?: CsvOutreachPreviewSummary;
        error?: string;
      };
      if (!res.ok || !data.summary) {
        toast.error(data.error ?? "CSV preview failed.");
        return;
      }
      setCsvPreview(data.summary);
      toast.success("Roll-number CSV matched against demo CRM.");
    } finally {
      setBusy(false);
    }
  };

  const handleSimulateOutbox = async () => {
    if (!csvPreview) return;
    const ids = csvPreview.rows
      .filter((r) => r.status === "eligible" && r.matchedStudentId)
      .map((r) => r.matchedStudentId!);
    if (ids.length === 0) return;

    setBusy(true);
    try {
      const res = await fetch("/api/demo/outreach-simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentIds: ids }),
      });
      const data = (await res.json()) as {
        simulatedCount?: number;
        note?: string;
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "Simulation failed.");
        return;
      }
      await refreshState();
      toast.success(
        `Simulated ${data.simulatedCount ?? 0} approved outreach event(s) — zero real emails sent.`
      );
      setActiveTab("automation");
    } finally {
      setBusy(false);
    }
  };

  const handleSavePlanner = async () => {
    const res = await fetch("/api/demo/planner", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        communities: planner.communities,
        reachPerCommunity: planner.reachPerCommunity,
        communityConversionPct: planner.communityConversionPct,
        emailRecipients: planner.emailRecipients,
        emailConversionPct: planner.emailConversionPct,
        referralSharingRatePct: planner.referralSharingRatePct,
        incrementalReachPerSharer: planner.incrementalReachPerSharer,
        referralConversionPct: planner.referralConversionPct,
      }),
    });
    if (res.ok) {
      toast.success("Planner assumptions saved to your demo session.");
    }
  };

  const sessionRegistrations = state.recentRegistrations.filter(
    (r) => r.isSessionRecord
  );
  const latestSessionRefUrl = sessionRegistrations[0]?.referralUrl ?? null;

  const { analytics } = state;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Demo Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                <GraduationCap className="h-4 w-4" />
              </div>
              <h1 className="text-sm font-semibold tracking-tight">
                Campus Growth Engine
              </h1>
            </Link>
            <Badge variant="blue">Hosted Interactive Demo</Badge>
            <Badge variant="amber">
              Baseline 347 Protected · Session +{sessionRegistrations.length}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/workshops/ai-project-60?code=CAMP-7KD29"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Test Registration
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <Button
              size="sm"
              variant="outline"
              onClick={handleResetSession}
              disabled={busy}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset My Demo
            </Button>
            <Link
              href="/login"
              className="inline-flex h-8 items-center rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              Admin Login
            </Link>
          </div>
        </div>

        {/* Guided 7-Step Walkthrough Strip */}
        <div className="border-t border-slate-100 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-950/60">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2 text-[11px] sm:px-6">
            <span className="shrink-0 font-semibold text-slate-500">
              Guided Demo:
            </span>
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 hover:border-blue-400"
            >
              1. Dashboard ({analytics.totalRegistrations})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("partners")}
              className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 hover:border-blue-400"
            >
              2. Copy CAMP-7KD29
            </button>
            <Link
              href="/workshops/ai-project-60?code=CAMP-7KD29"
              className="shrink-0 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-medium text-blue-700 hover:bg-blue-100"
            >
              3. Register Student →
            </Link>
            <button
              type="button"
              onClick={() => setActiveTab("referrals")}
              className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 hover:border-blue-400"
            >
              4–5. Referral Loop
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("outreach")}
              className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 hover:border-blue-400"
            >
              6. Outreach CSV
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("analyst")}
              className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-0.5 hover:border-blue-400"
            >
              7. Analytics &amp; AI
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Module Tab Bar */}
        <div className="mb-6 flex gap-1.5 overflow-x-auto pb-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "bg-blue-600 text-white shadow-2xs"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            {latestSessionRefUrl && (
              <div className="flex flex-col justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-950 sm:flex-row sm:items-center">
                <div>
                  <strong>Your Session Test Referral Link Ready:</strong>{" "}
                  <span className="font-mono">{latestSessionRefUrl}</span>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      void navigator.clipboard.writeText(latestSessionRefUrl);
                      toast.success("Copied referral link!");
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </Button>
                  <a
                    href={latestSessionRefUrl}
                    className="inline-flex h-8 items-center gap-1 rounded-md bg-emerald-600 px-3 font-medium text-white hover:bg-emerald-700"
                  >
                    Test Referral Signup
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                [
                  "Unique Registrations",
                  String(analytics.totalRegistrations),
                  `${analytics.targetAchievementPct}% of ${analytics.targetRegistrations} target`,
                ],
                [
                  "Remaining Target",
                  String(analytics.remainingRegistrations),
                  `${analytics.remainingDays} days remaining`,
                ],
                [
                  "Expenditure / Budget",
                  formatINRFromPaise(analytics.totalExpenditurePaise),
                  `Remaining: ${formatINRFromPaise(analytics.remainingBudgetPaise)}`,
                ],
                [
                  "Blended CPR",
                  analytics.blendedCprPaise !== null
                    ? formatINRFromPaise(analytics.blendedCprPaise, { decimals: 2 })
                    : "N/A",
                  `Referrals: ${analytics.referralRegistrations} (${analytics.referralContributionPct}%)`,
                ],
              ].map(([label, val, sub]) => (
                <Card key={label}>
                  <CardContent className="pt-4">
                    <div className="text-xs text-slate-500">{label}</div>
                    <div className="mt-1 text-2xl font-bold tabular-nums">
                      {val}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-500">{sub}</div>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Daily Registration Trend</CardTitle>
                  <CardDescription>
                    Baseline simulated registrations + your isolated session
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <DailyRegistrationChart data={analytics.dailyTrend} />
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Cumulative Progress vs 500 Target</CardTitle>
                  <CardDescription>
                    Campus ({analytics.campusRegistrations}) · Referral (
                    {analytics.referralRegistrations}) · Email (
                    {analytics.emailRegistrations})
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <CumulativeVsTargetChart data={analytics.dailyTrend} />
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Recent Registrations (Scoped Demo Feed)</CardTitle>
                <CardDescription>
                  New test signups submitted in your browser appear at the top.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DataTableContainer>
                  <TableHead>
                    <tr>
                      <TableHeaderCell>Student</TableHeaderCell>
                      <TableHeaderCell>College</TableHeaderCell>
                      <TableHeaderCell>Source</TableHeaderCell>
                      <TableHeaderCell>Referral Code</TableHeaderCell>
                      <TableHeaderCell>Scope</TableHeaderCell>
                    </tr>
                  </TableHead>
                  <tbody>
                    {state.recentRegistrations.slice(0, 10).map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="font-medium">
                          {r.studentName}
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate">
                          {r.collegeName}
                        </TableCell>
                        <TableCell>
                          <Badge variant="blue">{r.source}</Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {r.referralCode}
                        </TableCell>
                        <TableCell>
                          <Badge variant={r.isSessionRecord ? "green" : "amber"}>
                            {r.isSessionRecord ? "Your Test Session" : "Simulated"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </tbody>
                </DataTableContainer>
              </CardContent>
            </Card>
          </div>
        )}

        {/* PARTNERS TAB */}
        {activeTab === "partners" && (
          <Card>
            <CardHeader>
              <CardTitle>Campus Partner Pipeline (Fictional Demo Data)</CardTitle>
              <CardDescription>
                Copy any active partner link (such as CAMP-7KD29) and open the
                public registration form to test campus attribution.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DataTableContainer>
                <TableHead>
                  <tr>
                    <TableHeaderCell>Partner</TableHeaderCell>
                    <TableHeaderCell>College</TableHeaderCell>
                    <TableHeaderCell>Stage</TableHeaderCell>
                    <TableHeaderCell>Tracking Link</TableHeaderCell>
                    <TableHeaderCell className="text-right">
                      Regs / Target
                    </TableHeaderCell>
                  </tr>
                </TableHead>
                <tbody>
                  {state.partners.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell className="max-w-[220px] truncate">
                        {p.collegeName}
                      </TableCell>
                      <TableCell>
                        <Badge variant={p.status === "active" ? "green" : "neutral"}>
                          {p.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {p.trackingUrl ? (
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-blue-700">
                              {p.trackingCode}
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                void navigator.clipboard.writeText(p.trackingUrl!);
                                toast.success(`Copied ${p.trackingCode} URL!`);
                              }}
                            >
                              <Copy className="h-3 w-3" />
                            </Button>
                            <Link
                              href={`/workshops/${state.campaign.slug}?code=${p.trackingCode}`}
                              className="text-xs font-medium text-blue-600 hover:underline"
                            >
                              Test
                            </Link>
                          </div>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {p.registrationsCount} / {p.registrationTarget}
                      </TableCell>
                    </TableRow>
                  ))}
                </tbody>
              </DataTableContainer>
            </CardContent>
          </Card>
        )}

        {/* REFERRALS TAB */}
        {activeTab === "referrals" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Your Session Referral Links</CardTitle>
                <CardDescription>
                  Register on the workshop page to generate a live REF-* code,
                  then register a peer through it to verify +1 referral credit.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {sessionRegistrations.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 p-5 text-center">
                    <p className="text-slate-600">
                      No test registrations created in this session yet.
                    </p>
                    <Link
                      href={`/workshops/${state.campaign.slug}?code=CAMP-7KD29`}
                      className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 font-medium text-white hover:bg-blue-700"
                    >
                      Register First Fictional Student
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ) : (
                  sessionRegistrations.map((r) => (
                    <div
                      key={r.id}
                      className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                    >
                      <div className="flex items-center justify-between">
                        <strong>{r.studentName}</strong>
                        <Badge variant="blue">{r.source}</Badge>
                      </div>
                      <div className="mt-1 break-all font-mono text-[11px] text-blue-700">
                        {r.referralUrl}
                      </div>
                      <div className="mt-2 flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            void navigator.clipboard.writeText(r.referralUrl);
                            toast.success("Referral URL copied!");
                          }}
                        >
                          Copy URL
                        </Button>
                        <Link
                          href={`/workshops/${state.campaign.slug}?code=${r.referralCode}`}
                          className="inline-flex h-8 items-center rounded-md bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-700"
                        >
                          Open Referral Link
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Referral Leaderboard (Privacy-Safe)</CardTitle>
                <CardDescription>
                  Displays non-identifying aliases only.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {state.referralLeaderboard.map((row, idx) => (
                  <div
                    key={row.studentId}
                    className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800"
                  >
                    <div>
                      <div className="font-medium">
                        #{idx + 1} {row.alias}{" "}
                        <span className="font-mono text-slate-400">
                          ({row.referralCode})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {row.collegeName}
                      </div>
                    </div>
                    <strong className="tabular-nums">
                      {row.referredCount} refs
                    </strong>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        {/* OUTREACH CSV TAB */}
        {activeTab === "outreach" && (
          <div className="space-y-5">
            <Card>
              <CardHeader>
                <CardTitle>
                  Roll-Number Outreach CSV Validation (Demo Simulation)
                </CardTitle>
                <CardDescription>
                  Matches <code>college_id, roll_number, campaign_id</code>{" "}
                  against fictional CRM records. Real external email sending is
                  disabled for anonymous demo sessions.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  rows={6}
                  className="font-mono text-xs"
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  <Button onClick={handleCsvPreview} disabled={busy}>
                    Validate Sample CSV
                  </Button>
                  {csvPreview && csvPreview.eligibleForApproval > 0 && (
                    <Button
                      variant="outline"
                      onClick={handleSimulateOutbox}
                      disabled={busy}
                    >
                      Simulate Approved Outbox ({csvPreview.eligibleForApproval})
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {csvPreview && (
              <Card>
                <CardHeader>
                  <CardTitle>Validation Breakdown</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
                    {[
                      ["Total", csvPreview.totalUploaded],
                      ["Matched", csvPreview.matched],
                      ["Unmatched", csvPreview.unmatched],
                      ["Duplicate", csvPreview.duplicate],
                      ["Ineligible / No Consent", csvPreview.ineligible + csvPreview.withoutPermission],
                      ["Eligible", csvPreview.eligibleForApproval],
                    ].map(([k, v]) => (
                      <div
                        key={String(k)}
                        className="rounded-lg border border-slate-200 p-2.5 text-center text-xs"
                      >
                        <div className="text-slate-500">{k}</div>
                        <div className="text-lg font-bold tabular-nums">{v}</div>
                      </div>
                    ))}
                  </div>
                  <DataTableContainer>
                    <TableHead>
                      <tr>
                        <TableHeaderCell>Row</TableHeaderCell>
                        <TableHeaderCell>Roll No.</TableHeaderCell>
                        <TableHeaderCell>Status</TableHeaderCell>
                        <TableHeaderCell>Reason</TableHeaderCell>
                      </tr>
                    </TableHead>
                    <tbody>
                      {csvPreview.rows.map((row) => (
                        <TableRow key={row.rowNumber}>
                          <TableCell className="font-mono">
                            {row.rowNumber}
                          </TableCell>
                          <TableCell className="font-mono">
                            {row.rawCollegeId} · {row.normalizedRollNumber}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                row.status === "eligible" ? "green" : "amber"
                              }
                            >
                              {row.status}
                            </Badge>
                          </TableCell>
                          <TableCell>{row.reason}</TableCell>
                        </TableRow>
                      ))}
                    </tbody>
                  </DataTableContainer>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* GROWTH PLANNER TAB */}
        {activeTab === "planner" && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>
                    Interactive Growth Planner (Unvalidated Assumptions)
                  </CardTitle>
                  <CardDescription>
                    Adjust funnel assumptions and persist to your isolated demo
                    session.
                  </CardDescription>
                </div>
                <Button size="sm" onClick={handleSavePlanner}>
                  Save Demo Assumptions
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid gap-6 lg:grid-cols-2">
              <div className="grid grid-cols-2 gap-3 text-xs">
                {[
                  ["communities", "College Communities"],
                  ["reachPerCommunity", "Reach / Community"],
                  ["communityConversionPct", "Campus Conv (%)"],
                  ["emailRecipients", "Opted-in Email List"],
                  ["emailConversionPct", "Email Conv (%)"],
                  ["referralSharingRatePct", "Referral Share Rate (%)"],
                  ["incrementalReachPerSharer", "Peers / Sharer"],
                  ["referralConversionPct", "Referral Conv (%)"],
                ].map(([field, label]) => (
                  <div key={field} className="space-y-1">
                    <Label htmlFor={`demo-planner-${field}`}>{label}</Label>
                    <Input
                      id={`demo-planner-${field}`}
                      type="number"
                      value={
                        planner[
                          field as keyof Omit<
                            GrowthPlannerInputs,
                            "budgetAllocationsRupees"
                          >
                        ]
                      }
                      onChange={(e) => {
                        plannerEdited.current = true;
                        setPlanner((prev) => ({
                          ...prev,
                          [field]: Math.max(0, Number(e.target.value) || 0),
                        }));
                      }}
                    />
                  </div>
                ))}
              </div>
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-950">
                <div className="flex justify-between">
                  <span>Projected Campus Registrations</span>
                  <strong className="tabular-nums">
                    {projection.campusRegistrations}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Projected Email Registrations</span>
                  <strong className="tabular-nums">
                    {projection.emailRegistrations}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span>Projected Referral Registrations</span>
                  <strong className="tabular-nums">
                    {projection.referralRegistrations}
                  </strong>
                </div>
                <div className="flex justify-between rounded bg-blue-50 p-2.5 text-sm font-semibold text-blue-900">
                  <span>Projected Total</span>
                  <span className="tabular-nums">
                    {projection.projectedTotalRegistrations}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Projected Blended CPR (₹2,000 budget)</span>
                  <strong className="tabular-nums">
                    {projection.projectedCprRupees !== null
                      ? `₹${projection.projectedCprRupees.toFixed(2)}`
                      : "N/A"}
                  </strong>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* STUDENT CRM PREVIEW TAB */}
        {activeTab === "students" && (
          <Card>
            <CardHeader>
              <CardTitle>
                Student CRM (Fictional Preview — Masked Baseline Emails)
              </CardTitle>
              <CardDescription>
                Private exports &amp; full PII management are restricted to
                authenticated Admins.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DataTableContainer>
                <TableHead>
                  <tr>
                    <TableHeaderCell>Student</TableHeaderCell>
                    <TableHeaderCell>College &amp; Branch</TableHeaderCell>
                    <TableHeaderCell>Lifecycle</TableHeaderCell>
                    <TableHeaderCell>Consent</TableHeaderCell>
                  </tr>
                </TableHead>
                <tbody>
                  {state.studentsPreview.slice(0, 25).map((s) => (
                    <TableRow key={s.id}>
                      <TableCell>
                        <div className="font-medium">{s.name}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {s.maskedEmail}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="max-w-[200px] truncate">{s.collegeName}</div>
                        <div className="text-[11px] text-slate-500">
                          {s.branch} · {s.academicYear}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="blue">{s.lifecycleStatus}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            s.doNotContact
                              ? "red"
                              : s.marketingPermission
                                ? "green"
                                : "neutral"
                          }
                        >
                          {s.doNotContact
                            ? "Do Not Contact"
                            : s.marketingPermission
                              ? "Opted In"
                              : "Workshop Only"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </tbody>
              </DataTableContainer>
            </CardContent>
          </Card>
        )}

        {/* COLLEGES TAB */}
        {activeTab === "colleges" && (
          <Card>
            <CardHeader>
              <CardTitle>College CRM (Fictional Demonstration Records)</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTableContainer>
                <TableHead>
                  <tr>
                    <TableHeaderCell>Code</TableHeaderCell>
                    <TableHeaderCell>College</TableHeaderCell>
                    <TableHeaderCell>Location</TableHeaderCell>
                    <TableHeaderCell className="text-right">Est. Reach</TableHeaderCell>
                    <TableHeaderCell className="text-right">Regs</TableHeaderCell>
                  </tr>
                </TableHead>
                <tbody>
                  {state.colleges.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-mono">{c.shortCode}</TableCell>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell>
                        {c.city}, {c.state}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.estimatedReach}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {c.registrationsCount}
                      </TableCell>
                    </TableRow>
                  ))}
                </tbody>
              </DataTableContainer>
            </CardContent>
          </Card>
        )}

        {/* CAMPAIGNS TAB */}
        {activeTab === "campaigns" && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge variant="blue" className="font-mono">
                  {state.campaign.code}
                </Badge>
                <Badge variant="green">{state.campaign.status}</Badge>
              </div>
              <CardTitle className="pt-1">{state.campaign.name}</CardTitle>
              <CardDescription>{state.campaign.description}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 text-xs sm:grid-cols-4">
              <div className="rounded border border-slate-200 p-3">
                <span className="text-slate-500">Target</span>
                <div className="font-semibold tabular-nums">
                  {state.campaign.targetRegistrations}
                </div>
              </div>
              <div className="rounded border border-slate-200 p-3">
                <span className="text-slate-500">Budget</span>
                <div className="font-semibold tabular-nums">
                  {formatINRFromPaise(state.campaign.budgetPaise)}
                </div>
              </div>
              <div className="rounded border border-slate-200 p-3">
                <span className="text-slate-500">Workshop Date</span>
                <div className="font-semibold">
                  {formatShortDate(state.campaign.workshopAt)}
                </div>
              </div>
              <div className="rounded border border-slate-200 p-3">
                <span className="text-slate-500">Public URL</span>
                <Link
                  href={`/workshops/${state.campaign.slug}`}
                  className="block font-mono text-blue-600 hover:underline"
                >
                  /workshops/{state.campaign.slug}
                </Link>
              </div>
            </CardContent>
          </Card>
        )}

        {/* MARKETING ASSETS TAB */}
        {activeTab === "assets" && (
          <div className="grid gap-4 md:grid-cols-2">
            {state.templates.map((t) => (
              <Card key={t.id}>
                <CardHeader>
                  <div className="flex gap-2">
                    <Badge variant="blue">{t.channel}</Badge>
                    {t.variantLabel && (
                      <Badge variant="amber">{t.variantLabel}</Badge>
                    )}
                  </div>
                  <CardTitle className="mt-1">{t.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 font-sans text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                    {t.body}
                  </pre>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* EXPERIMENTS TAB */}
        {activeTab === "experiments" && (
          <div className="space-y-4">
            {state.experiments.map((exp) => (
              <Card key={exp.id}>
                <CardHeader>
                  <div className="flex items-center gap-2">
                    <Badge variant="blue">{exp.status}</Badge>
                    <Badge variant="amber">No auto-winner on low sample</Badge>
                  </div>
                  <CardTitle className="mt-1">{exp.name}</CardTitle>
                  <CardDescription>{exp.hypothesis}</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 md:grid-cols-2">
                  {exp.variants.map((v) => (
                    <div
                      key={v.id}
                      className="rounded-lg border border-slate-200 p-3 text-xs"
                    >
                      <div className="font-semibold">{v.name}</div>
                      <p className="mt-1 text-slate-600">{v.marketing_copy}</p>
                      <div className="mt-2 flex gap-4 font-mono text-[11px] text-slate-500">
                        <span>Regs: {v.uniqueRegistrations}</span>
                        <span>
                          Conv:{" "}
                          {v.conversionRatePct !== null
                            ? formatPct(v.conversionRatePct)
                            : "Unavailable"}
                        </span>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* AUTOMATION TAB */}
        {activeTab === "automation" && (
          <Card>
            <CardHeader>
              <CardTitle>
                Automation Outbox Status (Simulated Demo Scope)
              </CardTitle>
              <CardDescription>
                Events from your reviewer session stay isolated and never send
                live external emails.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <DataTableContainer>
                <TableHead>
                  <tr>
                    <TableHeaderCell>Event</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell>Mode</TableHeaderCell>
                    <TableHeaderCell>Reference</TableHeaderCell>
                  </tr>
                </TableHead>
                <tbody>
                  {state.outbox.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell className="font-mono text-xs">
                        {o.eventType}
                      </TableCell>
                      <TableCell>
                        <Badge variant="blue">{o.status}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={o.isSessionRecord ? "green" : "amber"}>
                          {o.isSessionRecord ? "Session Simulated" : "Demo Seed"}
                        </Badge>
                      </TableCell>
                      <TableCell className="font-mono text-[11px]">
                        {o.providerReference ?? "Queued (n8n optional)"}
                      </TableCell>
                    </TableRow>
                  ))}
                </tbody>
              </DataTableContainer>
            </CardContent>
          </Card>
        )}

        {/* ANALYTICS TAB */}
        {activeTab === "analytics" && (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Channel Mix &amp; CPR</CardTitle>
              </CardHeader>
              <CardContent>
                <ChannelDistributionChart data={analytics.channelBreakdown} />
                <div className="mt-3 space-y-1.5 text-xs">
                  {analytics.channelBreakdown.map((ch) => (
                    <div
                      key={ch.source}
                      className="flex justify-between border-b border-slate-100 pb-1"
                    >
                      <span className="capitalize">
                        {ch.source.replace(/_/g, " ")}
                      </span>
                      <span className="font-mono tabular-nums">
                        {ch.registrations} regs ·{" "}
                        {ch.cprPaise !== null
                          ? formatINRFromPaise(ch.cprPaise, { decimals: 2 })
                          : "N/A"}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Measured vs Unconfirmed Denominators</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                <div className="flex justify-between rounded bg-slate-50 p-3">
                  <span>Landing Page Conversion Rate</span>
                  <strong>{formatPct(analytics.landingPageConversionPct)}</strong>
                </div>
                <div className="flex justify-between rounded bg-slate-50 p-3">
                  <span>Attendance Rate</span>
                  <strong>
                    {analytics.attendanceRatePct !== null
                      ? `${analytics.attendanceRatePct}%`
                      : "N/A (Workshop unconfirmed)"}
                  </strong>
                </div>
                <div className="flex justify-between rounded bg-slate-50 p-3">
                  <span>Required Daily Registrations</span>
                  <strong>
                    {analytics.requiredDailyRegistrations ?? "N/A"}/day
                  </strong>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* GROWTH ANALYST TAB */}
        {activeTab === "analyst" && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Badge variant="amber">{state.analystReport.engineLabel}</Badge>
              </div>
              <CardTitle className="pt-1">
                Aggregate-Only Growth Recommendations
              </CardTitle>
              <CardDescription>
                Generated deterministically from aggregate metrics with zero
                student PII exposure.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {state.analystReport.executiveSummary}
              </p>
              <div className="grid gap-3 md:grid-cols-3">
                {state.analystReport.prioritizedActions.map((act, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-slate-200 p-3.5"
                  >
                    <div className="flex justify-between">
                      <Badge variant="blue">Action #{i + 1}</Badge>
                      <span className="font-mono font-semibold">
                        Est. ₹{act.estimatedBudgetRupees}
                      </span>
                    </div>
                    <div className="mt-2 font-semibold">{act.title}</div>
                    <p className="mt-1 text-slate-600">{act.rationale}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <footer className="border-t border-slate-200 bg-white py-5 text-center text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-1.5 px-4">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>
            Hosted Interactive Demo · NxtWave Growth Intern Challenge Prototype ·
            Baseline data is simulated and anonymous actions cannot trigger
            external emails.
          </span>
        </div>
      </footer>
    </div>
  );
}
