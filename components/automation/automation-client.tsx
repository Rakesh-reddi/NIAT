"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Play,
  RefreshCw,
  Workflow,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { OutboxSummary, WorkflowJobs } from "@/lib/automation/evidence";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { SelectField } from "@/components/ui/input";
import {
  DataTableContainer,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui/table";

const WORKFLOW_CATALOG = [
  {
    code: "CGE-01",
    name: "Registration Confirmation",
    file: "01-registration-confirmation.json",
    eventType: "registration_confirmation",
    purpose:
      "Prepares registration confirmations and referral links. Test-inbox mode sends only fresh demo confirmations explicitly authorized by an admin.",
  },
  {
    code: "CGE-02",
    name: "Authorized Email Outreach",
    file: "02-email-outreach.json",
    eventType: "email_outreach",
    purpose:
      "Processes approved roll-number outreach and records a draft ID when drafting is enabled.",
  },
  {
    code: "CGE-03",
    name: "Campus Partner Onboarding",
    file: "03-partner-onboarding.json",
    eventType: "partner_onboarding",
    purpose:
      "Prepares and drafts campus partner welcome & marketing kit emails when partners reach Approved stage.",
  },
  {
    code: "CGE-04",
    name: "Workshop Reminders (24h & 1h)",
    file: "04-workshop-reminders.json",
    eventType: "workshop_reminder",
    purpose:
      "Scheduled trigger calling /api/internal/automation/reminders for confirmed workshop dates and creating deduplicated reminder drafts.",
  },
  {
    code: "CGE-05",
    name: "Daily Growth Report",
    file: "05-growth-report.json",
    eventType: "growth_report",
    purpose:
      "Fetches aggregate-only metrics from /api/internal/automation/report and drafts daily internal briefing email.",
  },
  {
    code: "CGE-06",
    name: "Workflow Error Handler",
    file: "06-error-handler.json",
    eventType: null,
    purpose:
      "Classifies workflow errors in n8n when published. Gmail draft failures are reported for outbox review by the originating workflow.",
  },
  {
    code: "CGE-07",
    name: "Optional Google Sheets Sync",
    file: "07-sheets-sync.json",
    eventType: "sheets_sync",
    purpose:
      "Manually syncs aggregate partner performance to Google Sheets.",
  },
];

export function AutomationClient({
  initialOutbox,
  jobs, probe, evidenceAvailable, canTestWebhook,
  n8nSecretConfigured,
  n8nWebhookConfigured,
  emailDeliveryMode,
}: {
  initialOutbox: OutboxSummary[];
  jobs: WorkflowJobs;
  probe: { at: string; status: string; executionId: string | null } | null;
  evidenceAvailable: boolean;
  canTestWebhook: boolean;
  n8nSecretConfigured: boolean;
  n8nWebhookConfigured: boolean;
  emailDeliveryMode: "disabled" | "draft" | "test_inbox";
}) {
  const router = useRouter();
  const [outbox, setOutbox] = useState(initialOutbox);
  const [statusFilter, setStatusFilter] = useState("");
  const [inspecting, setInspecting] = useState<OutboxSummary | null>(
    null
  );
  const [testingCode, setTestingCode] = useState<string | null>(null);

  const isConnected = n8nSecretConfigured && n8nWebhookConfigured;

  const filteredOutbox = statusFilter
    ? outbox.filter((o) => o.status === statusFilter)
    : outbox;

  const counts = {
    pending: outbox.filter((o) => o.status === "pending").length,
    completed: outbox.filter((o) => o.status === "completed").length,
    failed: outbox.filter(
      (o) => o.status === "failed" || o.status === "dead_letter"
    ).length,
    needsReview: outbox.filter((o) => o.status === "needs_review").length,
  };

  const handleTestRun = async (workflowCode: string) => {
    setTestingCode(workflowCode);
    try {
      const res = await fetch("/api/admin/automation/test-run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflowCode }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
      };
      if (res.ok && data.ok) {
        toast.success(data.message ?? "Webhook probe verified.");
      } else {
        toast.warning(data.error ?? data.message ?? "Webhook probe could not be verified.");
      }
      router.refresh();
    } catch {
      toast.error("Could not reach the probe service.");
    } finally {
      setTestingCode(null);
    }
  };

  const handleRetry = async (id: string) => {
    const res = await fetch("/api/admin/automation/retry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = (await res.json()) as {
      event?: OutboxSummary;
      error?: string;
    };
    if (!res.ok || !data.event) {
      toast.error(data.error ?? "Retry rejected.");
      return;
    }
    setOutbox((prev) => prev.map((e) => (e.id === id ? data.event! : e)));
    toast.success("Outbox event reset to pending for worker pickup.");
  };

  const handleResolveReview = async (
    id: string,
    resolution: "completed" | "failed"
  ) => {
    const res = await fetch("/api/admin/automation/resolve-review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id,
        resolution,
        providerReference:
          resolution === "completed" ? "manual-reconciled-gmail-check" : null,
      }),
    });
    const data = (await res.json()) as {
      event?: OutboxSummary;
      error?: string;
    };
    if (!res.ok || !data.event) {
      toast.error(data.error ?? "Failed to resolve review.");
      return;
    }
    setOutbox((prev) => prev.map((e) => (e.id === id ? data.event! : e)));
    setInspecting(null);
    toast.success(`Event manually resolved as ${resolution}.`);
  };

  const statusBadge = (status: OutboxSummary["status"]) => {
    if (status === "completed") return "green";
    if (status === "processing" || status === "pending") return "blue";
    if (status === "needs_review") return "amber";
    return "red";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">
              Automation Center (n8n Outbox)
            </h1>
            <Badge variant={isConnected ? "green" : "amber"}>
              {isConnected ? "n8n Webhook Configured" : "n8n Webhook Unconfigured"}
            </Badge>
            <Badge variant="neutral">Email Mode: {emailDeliveryMode}</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Transactional outbox guarantees student registration succeeds even
            when n8n is offline. Gmail uncertainty enters{" "}
            <code>needs_review</code> for manual reconciliation.
          </p>
        </div>
      </div>

      {!isConnected && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <strong>Webhook probe unavailable.</strong> To configure it,
            set the shared server-side credential and CGE-01 production webhook URL,
            then publish the probe branch in n8n.
          </div>
        </div>
      )}

      {/* Outbox Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-slate-500">Pending Outbox Events</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">
              {counts.pending}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-slate-500">Completed Events</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
              {counts.completed}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-slate-500">Failed / Dead-Letter</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-red-700">
              {counts.failed}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-slate-500">Needs Human Review</div>
            <div className="mt-1 text-2xl font-bold tabular-nums text-amber-700">
              {counts.needsReview}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Workflows Catalog */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Workflow className="h-4 w-4 text-blue-600" />
            n8n Workflows
          </CardTitle>
          <CardDescription>
            Webhook receipts and outbox job outcomes are shown separately. Editor-only runs and publication for other workflows are visible in n8n.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DataTableContainer>
            <TableHead>
              <tr>
                <TableHeaderCell>Workflow</TableHeaderCell>
                <TableHeaderCell>Purpose</TableHeaderCell>
                <TableHeaderCell>Connection</TableHeaderCell>
                <TableHeaderCell>Latest Evidence</TableHeaderCell>
                <TableHeaderCell className="text-right">Test</TableHeaderCell>
              </tr>
            </TableHead>
            <tbody>
              {WORKFLOW_CATALOG.map((wf) => {
                const isRegistration = wf.code === "CGE-01";
                const job = jobs[wf.code];
                return (
                  <TableRow key={wf.code}>
                    <TableCell>
                      <div className="font-semibold">
                        {wf.code}: {wf.name}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {wf.file}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-md text-xs text-slate-600 dark:text-slate-400">
                      {wf.purpose}
                    </TableCell>
                    <TableCell>
                      <Badge variant={isConnected && isRegistration ? "blue" : "neutral"}>
                        {isRegistration
                          ? isConnected ? "Configured" : "Unconfigured"
                          : n8nSecretConfigured ? "Shared API configured" : "API unconfigured"}
                      </Badge>
                      <div className="mt-1 text-[11px] text-slate-500">
                        {isRegistration && probe?.status === "verified"
                          ? "Active at last probe"
                          : isRegistration && probe?.status === "unavailable"
                            ? "Inactive or probe unavailable"
                            : "Publication unverified"}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {isRegistration && probe && (
                        <div>
                          {probe.status === "verified" ? "Successfully Tested" : "Probe failed"}
                          {probe.executionId && probe.status === "verified" ? ` · Run #${probe.executionId}` : ""}
                          <div>{probe.at.slice(0, 16).replace("T", " ")} UTC</div>
                        </div>
                      )}
                      {job ? (
                        <div>
                          {job.sent ? "Gmail accepted test send" : job.result === "failed" ? "Failed job" : "Completed job"}
                          {job.simulated ? " · Demo" : ""}
                          <div>{job.at.slice(0, 16).replace("T", " ")} UTC</div>
                        </div>
                      ) : !probe || !isRegistration ? (
                        evidenceAvailable ? "No app evidence" : "Evidence unavailable"
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right">
                      {isRegistration ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={!canTestWebhook || !isConnected || testingCode !== null}
                          onClick={() => handleTestRun(wf.code)}
                        >
                          <Play className="h-3 w-3" />
                          Test webhook
                        </Button>
                      ) : (
                        <a className="text-blue-700 underline" href="https://code-rakesh.app.n8n.cloud/home/executions"
                          target="_blank" rel="noreferrer">View in n8n</a>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </tbody>
          </DataTableContainer>
        </CardContent>
      </Card>

      {/* Outbox Events Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Transactional Automation Outbox</CardTitle>
              <CardDescription>
                Inspect event summaries, retry failed jobs, or reconcile{" "}
                <code>needs_review</code> outcomes.
              </CardDescription>
            </div>
            <SelectField
              className="w-44"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="processing">Processing</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
              <option value="needs_review">Needs Review</option>
              <option value="dead_letter">Dead Letter</option>
            </SelectField>
          </div>
        </CardHeader>
        <CardContent>
          <DataTableContainer>
            <TableHead>
              <tr>
                <TableHeaderCell>Event Type</TableHeaderCell>
                <TableHeaderCell>Event ID</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
                <TableHeaderCell>Attempts</TableHeaderCell>
                <TableHeaderCell>Delivery evidence</TableHeaderCell>
                <TableHeaderCell className="text-right">Actions</TableHeaderCell>
              </tr>
            </TableHead>
            <tbody>
              {filteredOutbox.map((evt) => (
                <TableRow key={evt.id}>
                  <TableCell>
                    <div className="font-mono text-xs font-medium">
                      {evt.event_type}
                    </div>
                    {evt.is_simulated && (
                      <Badge variant="amber" className="mt-1">
                        {evt.demoConfirmation ? "Demo confirmation" : "Demo/Simulated"}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="max-w-[200px] truncate font-mono text-[11px]">
                    {evt.id}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusBadge(evt.status)}>
                      {evt.gmailMessageId ? "sent" : evt.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="tabular-nums">{evt.attempts}</TableCell>
                  <TableCell className="max-w-[240px] truncate font-mono text-[11px]">
                    {evt.gmailMessageId ? `Gmail ID: ${evt.gmailMessageId}` :
                      evt.demoConfirmation && evt.status === "needs_review" ? "Delivery unconfirmed" :
                      evt.hasFailure ? "Worker reported a failure" :
                      evt.acknowledgedWithoutDraft ? "Acknowledged without email" : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setInspecting(evt)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
                      </Button>
                      {!evt.demoConfirmation && (evt.status === "failed" ||
                        evt.status === "dead_letter") && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRetry(evt.id)}
                        >
                          <RefreshCw className="h-3 w-3" />
                          Retry
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </tbody>
          </DataTableContainer>
        </CardContent>
      </Card>

      {/* Outbox Event Detail Inspector */}
      <Dialog
        open={Boolean(inspecting)}
        onOpenChange={(open) => !open && setInspecting(null)}
      >
        <DialogContent
          title={`Outbox Event: ${inspecting?.event_type ?? ""}`}
          description={`ID: ${inspecting?.id ?? ""} · Status: ${inspecting?.status ?? ""}`}
        >
          {inspecting && (
            <div className="space-y-4 text-xs">
              <p>Attempts {inspecting.attempts} · Updated {inspecting.updated_at}</p>
              {inspecting.gmailMessageId && <p>Sent · Gmail message ID {inspecting.gmailMessageId}</p>}
              {inspecting.demoConfirmation && inspecting.status === "needs_review" && (
                <p>Delivery is unconfirmed. Search Gmail Sent for CGE-{inspecting.id.slice(-8)}. Automatic retry is disabled.</p>
              )}
              {inspecting.hasFailure && !inspecting.demoConfirmation && <p>Check the workflow in n8n.</p>}
              {inspecting.status === "needs_review" && !inspecting.demoConfirmation && (
                <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                  <div className="font-semibold">
                    Human Reconciliation Required
                  </div>
                  <p>
                    Check Gmail Drafts to confirm whether the
                    external request completed before marking resolved.
                  </p>
                  <div className="flex gap-2 pt-1">
                    <Button
                      size="sm"
                      onClick={() =>
                        handleResolveReview(inspecting.id, "completed")
                      }
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm Completed
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() =>
                        handleResolveReview(inspecting.id, "failed")
                      }
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Mark Failed
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
