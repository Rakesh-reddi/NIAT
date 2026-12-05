"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  FlaskConical,
  Handshake,
  IndianRupee,
  Share2,
  Target,
  Users,
  Workflow,
} from "lucide-react";
import {
  ChannelCprChart,
  ChannelDistributionChart,
  CollegeRegistrationsChart,
  CumulativeVsTargetChart,
  DailyRegistrationChart,
} from "@/components/dashboard/charts";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatINRFromPaise, formatPct, formatShortDate } from "@/lib/utils/format";
import type {
  ActivityLog,
  AggregateCampaignAnalytics,
  Experiment,
  Registration,
  Student,
} from "@/types/domain";

export function OverviewClient({
  analytics,
  recentRegistrations,
  studentsById,
  recentActivity,
  activeExperiments,
  outboxCounts,
  n8nConnected,
}: {
  analytics: AggregateCampaignAnalytics;
  recentRegistrations: Registration[];
  studentsById: Record<string, Student>;
  recentActivity: ActivityLog[];
  activeExperiments: Experiment[];
  outboxCounts: {
    pending: number;
    completed: number;
    failed: number;
    needsReview: number;
  };
  n8nConnected: boolean;
}) {
  const isDemo = analytics.campaignMode === "demo";

  const kpis = [
    {
      label: "Unique Eligible Registrations",
      value: analytics.totalRegistrations.toLocaleString("en-IN"),
      sub: isDemo ? "Measured (Simulated DB)" : "Measured",
      icon: Users,
    },
    {
      label: "Registration Target",
      value: analytics.targetRegistrations.toLocaleString("en-IN"),
      sub: "Planned Target",
      icon: Target,
    },
    {
      label: "Target Achievement",
      value: `${analytics.targetAchievementPct.toFixed(1)}%`,
      sub: `${analytics.remainingRegistrations} remaining`,
      icon: ArrowUpRight,
    },
    {
      label: "Total Expenditure",
      value: formatINRFromPaise(analytics.totalExpenditurePaise),
      sub: `Remaining: ${formatINRFromPaise(analytics.remainingBudgetPaise)}`,
      icon: IndianRupee,
    },
    {
      label: "Blended Cost / Reg",
      value:
        analytics.blendedCprPaise !== null
          ? formatINRFromPaise(analytics.blendedCprPaise, { decimals: 2 })
          : "N/A",
      sub: "Target: ≤ ₹4.00",
      icon: IndianRupee,
    },
    {
      label: "Active Campus Partners",
      value: String(analytics.activePartnersCount),
      sub: "Approved & Active",
      icon: Handshake,
    },
    {
      label: "Referral Registrations",
      value: String(analytics.referralRegistrations),
      sub: `${analytics.referralContributionPct.toFixed(1)}% contribution`,
      icon: Share2,
    },
    {
      label: "Required Daily Pace",
      value:
        analytics.requiredDailyRegistrations !== null
          ? `${analytics.requiredDailyRegistrations}/day`
          : "N/A",
      sub: `${analytics.remainingDays} days remaining`,
      icon: CalendarClock,
    },
  ];

  const cprChartData = analytics.channelBreakdown
    .filter((c) => c.cprPaise !== null)
    .map((c) => ({
      source: c.source,
      cprRupees: Number(((c.cprPaise ?? 0) / 100).toFixed(2)),
    }));

  const collegeChartData = analytics.collegePerformance.map((col) => ({
    name: col.collegeName.replace(" (Demo)", "").slice(0, 24),
    registrations: col.registrations,
  }));

  const alerts: Array<{ level: "amber" | "blue" | "red"; text: string }> = [];
  if (analytics.workshopAt === null) {
    alerts.push({
      level: "amber",
      text: "Workshop date and joining link are unconfirmed; reminder automation is paused until confirmed.",
    });
  }
  if (!n8nConnected) {
    alerts.push({
      level: "blue",
      text: `n8n webhook is not configured. ${outboxCounts.pending} outbox event(s) are safely queued in PostgreSQL.`,
    });
  }
  if (outboxCounts.needsReview > 0) {
    alerts.push({
      level: "red",
      text: `${outboxCounts.needsReview} automation event(s) require manual review in Automation Center.`,
    });
  }
  if (analytics.remainingBudgetPaise < 40_000) {
    alerts.push({
      level: "amber",
      text: `Remaining campaign budget is low (${formatINRFromPaise(analytics.remainingBudgetPaise)}).`,
    });
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              Campaign Executive Overview
            </h1>
            <Badge variant={isDemo ? "amber" : "green"}>
              {isDemo ? "Simulated Dataset (DEMO_MODE)" : "Live Campaign"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            All metrics below are computed directly from database records for{" "}
            <strong>{analytics.campaignName}</strong> ({analytics.campaignCode}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/partners"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
          >
            Copy Partner Link
          </Link>
          <Link
            href="/ai-analyst"
            className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
          >
            Run AI Growth Analyst
          </Link>
        </div>
      </div>

      {/* Progress & Deadline Strip */}
      <Card>
        <CardContent className="pt-5">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              <strong>Campaign Window:</strong>{" "}
              {formatShortDate(analytics.startAt)} →{" "}
              {formatShortDate(analytics.endAt)} ·{" "}
              <strong>Workshop Date:</strong>{" "}
              {formatShortDate(analytics.workshopAt)}
            </div>
            <div className="text-xs font-medium tabular-nums text-slate-700 dark:text-slate-200">
              {analytics.totalRegistrations} / {analytics.targetRegistrations}{" "}
              registrations ({analytics.targetAchievementPct}%)
            </div>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{
                width: `${Math.min(100, analytics.targetAchievementPct)}%`,
              }}
            />
          </div>
        </CardContent>
      </Card>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label}>
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">
                    {kpi.label}
                  </span>
                  <Icon className="h-4 w-4 text-slate-400" />
                </div>
                <div className="mt-2 text-2xl font-semibold tracking-tight tabular-nums text-slate-900 dark:text-slate-100">
                  {kpi.value}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">{kpi.sub}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts Row 1 */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Daily Registration Trend</CardTitle>
            <CardDescription>
              Daily completed registrations across the campaign window.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DailyRegistrationChart data={analytics.dailyTrend} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cumulative Registrations vs Target Pace</CardTitle>
            <CardDescription>
              Actual cumulative registrations against linear {analytics.targetRegistrations}-goal trajectory.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CumulativeVsTargetChart data={analytics.dailyTrend} />
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Acquisition Channel Mix</CardTitle>
            <CardDescription>
              Campus ({analytics.campusRegistrations}) · Referral (
              {analytics.referralRegistrations}) · Email (
              {analytics.emailRegistrations})
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChannelDistributionChart data={analytics.channelBreakdown} />
            <div className="mt-2 space-y-1 text-xs">
              {analytics.channelBreakdown.map((ch) => (
                <div
                  key={ch.source}
                  className="flex items-center justify-between text-slate-600 dark:text-slate-300"
                >
                  <span className="capitalize">{ch.source.replace("_", " ")}</span>
                  <span className="font-mono tabular-nums">
                    {ch.registrations} ({ch.sharePct}%)
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Cost Per Registration by Channel</CardTitle>
            <CardDescription>
              Actual recorded expenditure divided by attributed registrations.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChannelCprChart data={cprChartData} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Top Colleges by Registrations</CardTitle>
            <CardDescription>
              Leading campuses across Telangana &amp; Andhra Pradesh.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CollegeRegistrationsChart data={collegeChartData} />
          </CardContent>
        </Card>
      </div>

      {/* Partner Leaderboard & Attendance Funnel */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Top Campus Partners</CardTitle>
            <CardDescription>
              Attributed registrations vs assigned partner targets.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {analytics.partnerLeaderboard.slice(0, 5).map((p) => (
              <div
                key={p.partnerId}
                className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
              >
                <div className="min-w-0">
                  <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                    {p.partnerName}
                  </div>
                  <div className="truncate text-[11px] text-slate-500">
                    {p.collegeName}
                  </div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {p.registrations} / {p.target}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {formatPct(p.targetAchievementPct)}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Conversion &amp; Attendance Funnel</CardTitle>
            <CardDescription>
              Visits to unique registrations and post-session attendance.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
              <span>Measured Landing Page Visits</span>
              <strong className="tabular-nums">
                {analytics.totalVisits.toLocaleString("en-IN")} (
                {analytics.estimatedUniqueVisitors} est. unique)
              </strong>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-blue-50 px-3 py-2.5 text-blue-900 dark:bg-blue-950/60 dark:text-blue-200">
              <span>Unique Completed Registrations</span>
              <strong className="tabular-nums">
                {analytics.totalRegistrations} (
                {formatPct(analytics.landingPageConversionPct)} conv.)
              </strong>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 dark:bg-slate-800/60">
              <span>Workshop Attendance Rate</span>
              <strong className="tabular-nums">
                {analytics.attendanceRatePct !== null
                  ? `${analytics.attendanceCount} attended (${analytics.attendanceRatePct}%)`
                  : "N/A (Session not yet held)"}
              </strong>
            </div>

            {alerts.length > 0 && (
              <div className="space-y-2 pt-2">
                <div className="font-semibold text-slate-700 dark:text-slate-300">
                  Campaign Alerts
                </div>
                {alerts.map((al, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{al.text}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Recent Registrations, Active Experiments, Automation & Actions */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Recent Registrations</CardTitle>
            <CardDescription>Latest campaign signups</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {recentRegistrations.slice(0, 5).map((reg) => {
              const student = studentsById[reg.student_id];
              return (
                <div
                  key={reg.id}
                  className="flex items-center justify-between border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">
                      {student?.name ?? "Student"}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {reg.source} · {reg.referral_code}
                    </div>
                  </div>
                  <Badge variant={reg.is_simulated ? "amber" : "green"}>
                    {reg.is_simulated ? "Simulated" : "Live"}
                  </Badge>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <FlaskConical className="h-4 w-4 text-blue-600" />
              Active Experiments
            </CardTitle>
            <CardDescription>Messaging &amp; channel tests</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {activeExperiments.slice(0, 3).map((exp) => (
              <div
                key={exp.id}
                className="rounded-lg border border-slate-100 p-2.5 dark:border-slate-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {exp.name}
                  </span>
                  <Badge variant="blue">{exp.status}</Badge>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                  {exp.learning_notes || exp.hypothesis}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-1.5">
              <Workflow className="h-4 w-4 text-blue-600" />
              Automation &amp; Recommended Actions
            </CardTitle>
            <CardDescription>
              Outbox: {outboxCounts.pending} pending · {outboxCounts.completed}{" "}
              completed
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {recentActivity.slice(0, 4).map((act) => (
              <div
                key={act.id}
                className="flex items-center justify-between border-b border-slate-100 pb-1.5 last:border-0 dark:border-slate-800"
              >
                <span className="truncate font-mono text-[11px]">
                  {act.action}
                </span>
                <Badge variant={act.is_simulated ? "amber" : "neutral"}>
                  {act.is_simulated ? "sim" : act.status}
                </Badge>
              </div>
            ))}
            <div className="pt-2">
              <Link
                href="/outreach"
                className="inline-block text-xs font-medium text-blue-600 hover:underline"
              >
                Review Roll-Number Outreach Queue →
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
