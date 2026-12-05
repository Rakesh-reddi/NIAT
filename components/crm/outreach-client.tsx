"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  FileSpreadsheet,
  MailCheck,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import type { CsvOutreachPreviewSummary } from "@/features/outreach/csv-matcher";
import {
  renderSafeEmailHtmlPreview,
  renderTextTemplate,
} from "@/lib/security/templates";
import type {
  CommunicationTemplate,
  OutreachQueueItem,
  Student,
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
import { Input, Label, SelectField, Textarea } from "@/components/ui/input";
import {
  DataTableContainer,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui/table";

const SAMPLE_OUTREACH_CSV = `college_id,roll_number,campaign_id
COL-HYD-01,22HYD361,AI60-001
COL-WGL-02,22WGL362,AI60-001
COL-RJY-03,22RJY363,AI60-001
COL-HYD-01,22HYD421,AI60-001
COL-WGL-02,22WGL432,AI60-001
COL-HYD-01,22UNKNOWN99,AI60-001`;

export function OutreachClient({
  campaignId,
  campaignName,
  campaignSlug,
  appUrl,
  emailDeliveryMode,
  testRecipient,
  initialQueue,
  studentsById,
  templates,
}: {
  campaignId: string;
  campaignName: string;
  campaignSlug: string;
  appUrl: string;
  emailDeliveryMode: "disabled" | "draft" | "test_inbox";
  testRecipient: string | null;
  initialQueue: OutreachQueueItem[];
  studentsById: Record<string, Student>;
  templates: CommunicationTemplate[];
}) {
  const router = useRouter();
  const emailTemplates = templates.filter((t) => t.channel === "email");
  const [selectedTemplateId, setSelectedTemplateId] = useState(
    emailTemplates[0]?.id ?? ""
  );
  const [subject, setSubject] = useState(
    emailTemplates[0]?.subject ??
      "Build your first AI project in 60 minutes — free final-year workshop"
  );
  const [body, setBody] = useState(
    emailTemplates[0]?.body ??
      "Hi {{student_name}},\n\nAs a final-year student at {{college_name}}, you are invited to {{campaign_name}}.\n\nRegister: {{registration_link}}"
  );
  const [csvContent, setCsvContent] = useState(SAMPLE_OUTREACH_CSV);
  const [preview, setPreview] = useState<CsvOutreachPreviewSummary | null>(null);
  const [queue, setQueue] = useState(initialQueue);
  const [selectedQueueIds, setSelectedQueueIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const trackingLink = `${appUrl}/workshops/${campaignSlug}?code=EMAIL001`;
  const previewVariables = useMemo(
    () => ({
      student_name: "Ananya Reddy",
      college_name: "Deccan Institute of Engineering & Innovation (Demo)",
      campaign_name: campaignName,
      registration_link: trackingLink,
    }),
    [campaignName, trackingLink]
  );

  const renderedSubject = useMemo(
    () => renderTextTemplate(subject, previewVariables),
    [subject, previewVariables]
  );
  const renderedHtmlPreview = useMemo(
    () => renderSafeEmailHtmlPreview(body, previewVariables),
    [body, previewVariables]
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvContent(reader.result);
        toast.info(`Loaded ${file.name}`);
      }
    };
    reader.readAsText(file);
  };

  const handlePreviewCsv = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/outreach/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csvContent, campaignId }),
      });
      const data = (await res.json()) as {
        summary?: CsvOutreachPreviewSummary;
        error?: string;
      };
      if (!res.ok || !data.summary) {
        toast.error(data.error ?? "Failed to match CSV.");
        return;
      }
      setPreview(data.summary);
      toast.success("CSV validated and matched against Student CRM.");
    } finally {
      setBusy(false);
    }
  };

  const handleEnqueueEligible = async () => {
    if (!preview) return;
    const eligibleRows = preview.rows.filter(
      (r) => r.status === "eligible" && r.matchedStudentId && r.matchedCampaignId
    );
    if (eligibleRows.length === 0) {
      toast.error("No eligible students found in preview.");
      return;
    }

    setBusy(true);
    try {
      const res = await fetch("/api/admin/outreach/enqueue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: eligibleRows.map((r) => ({
            campaignId: r.matchedCampaignId!,
            studentId: r.matchedStudentId!,
            templateId: selectedTemplateId || null,
          })),
        }),
      });
      const data = (await res.json()) as {
        added?: number;
        skippedDuplicates?: number;
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "Failed to queue outreach.");
        return;
      }
      toast.success(
        `Queued ${data.added ?? 0} eligible records (${data.skippedDuplicates ?? 0} duplicates skipped).`
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleApproveSelected = async () => {
    if (selectedQueueIds.length === 0) {
      toast.error("Select one or more pending outreach rows to approve.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/outreach/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: selectedQueueIds,
          templateId: selectedTemplateId || null,
        }),
      });
      const data = (await res.json()) as {
        approved?: number;
        outboxCreated?: number;
        error?: string;
      };
      if (!res.ok) {
        toast.error(data.error ?? "Approval failed.");
        return;
      }
      setQueue((prev) =>
        prev.map((q) =>
          selectedQueueIds.includes(q.id)
            ? { ...q, approval_status: "approved", status: "queued" }
            : q
        )
      );
      setSelectedQueueIds([]);
      toast.success(
        `Approved ${data.approved ?? 0} record(s); ${data.outboxCreated ?? 0} automation outbox job(s) created.`
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  const handleRejectSelected = async () => {
    if (selectedQueueIds.length === 0) return;
    const res = await fetch("/api/admin/outreach/reject", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: selectedQueueIds }),
    });
    if (res.ok) {
      setQueue((prev) =>
        prev.map((q) =>
          selectedQueueIds.includes(q.id)
            ? { ...q, approval_status: "rejected", status: "skipped" }
            : q
        )
      );
      setSelectedQueueIds([]);
      toast.info("Selected items marked skipped.");
    }
  };

  const statusBadge = (status: string) => {
    if (status === "eligible" || status === "sent") return "green";
    if (status === "approved" || status === "queued" || status === "drafted")
      return "blue";
    if (status === "without_permission" || status === "needs_review")
      return "amber";
    if (status === "failed" || status === "invalid_email") return "red";
    return "neutral";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Roll-Number Authorized Email Outreach
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Match <code>college_id, roll_number, campaign_id</code> against
            authorized CRM records—no email guessing or unauthorized bulk sending.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="amber">
            Delivery Mode:{" "}
            {emailDeliveryMode === "disabled"
              ? "Disabled (Safe Default)"
              : emailDeliveryMode === "draft"
                ? "Gmail Draft Only"
                : `Test Inbox (${testRecipient ?? "Unset"})`}
          </Badge>
        </div>
      </div>

      {/* Step 1: CSV Upload & Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-blue-600" />
              1. Upload or Paste Roll-Number CSV
            </CardTitle>
            <CardDescription>
              Required headers: <code>college_id, roll_number, campaign_id</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileUpload}
                className="text-xs text-slate-600 file:mr-3 file:rounded-md file:border file:border-slate-200 file:bg-slate-50 file:px-3 file:py-1.5 file:text-xs file:font-medium"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setCsvContent(SAMPLE_OUTREACH_CSV)}
              >
                Load Demo Sample CSV
              </Button>
            </div>
            <Textarea
              rows={7}
              className="font-mono text-xs"
              value={csvContent}
              onChange={(e) => setCsvContent(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button onClick={handlePreviewCsv} disabled={busy}>
                Validate &amp; Match Records
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Step 2: Email Template Editor */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MailCheck className="h-4 w-4 text-blue-600" />
              2. Safe Email Template Editor
            </CardTitle>
            <CardDescription>
              Supports <code>{"{{student_name}}"}</code>,{" "}
              <code>{"{{college_name}}"}</code>,{" "}
              <code>{"{{campaign_name}}"}</code>,{" "}
              <code>{"{{registration_link}}"}</code>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {emailTemplates.length > 0 && (
              <SelectField
                value={selectedTemplateId}
                onChange={(e) => {
                  const tmpl = emailTemplates.find((t) => t.id === e.target.value);
                  setSelectedTemplateId(e.target.value);
                  if (tmpl) {
                    setSubject(tmpl.subject ?? "");
                    setBody(tmpl.body);
                  }
                }}
              >
                {emailTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </SelectField>
            )}
            <div className="space-y-1">
              <Label>Subject</Label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Message Body</Label>
              <Textarea
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
              <div className="font-semibold text-slate-700 dark:text-slate-300">
                Sanitized Preview ({renderedSubject})
              </div>
              <div
                className="mt-1.5 text-slate-600 dark:text-slate-400"
                dangerouslySetInnerHTML={{ __html: renderedHtmlPreview }}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Validation Summary & Matched Preview */}
      {preview && (
        <Card>
          <CardHeader>
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <CardTitle>CSV Matching &amp; Permission Summary</CardTitle>
                <CardDescription>
                  Unauthorized, ineligible, duplicate, and unmatched rows are
                  automatically excluded.
                </CardDescription>
              </div>
              <Button
                size="sm"
                onClick={handleEnqueueEligible}
                disabled={busy || preview.eligibleForApproval === 0}
              >
                Add {preview.eligibleForApproval} Eligible to Outreach Queue
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
              {[
                ["Uploaded", preview.totalUploaded],
                ["Matched", preview.matched],
                ["Unmatched", preview.unmatched],
                ["Invalid Email", preview.invalidEmail],
                ["Ineligible", preview.ineligible],
                ["Duplicate", preview.duplicate],
                ["No Consent", preview.withoutPermission],
                ["Eligible", preview.eligibleForApproval],
              ].map(([label, val]) => (
                <div
                  key={String(label)}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-center dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="text-[10px] font-medium uppercase text-slate-500">
                    {label}
                  </div>
                  <div className="mt-0.5 text-lg font-bold tabular-nums">
                    {val}
                  </div>
                </div>
              ))}
            </div>

            <DataTableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>Row</TableHeaderCell>
                  <TableHeaderCell>College / Roll No.</TableHeaderCell>
                  <TableHeaderCell>Matched Student</TableHeaderCell>
                  <TableHeaderCell>Status</TableHeaderCell>
                  <TableHeaderCell>Reason</TableHeaderCell>
                </tr>
              </TableHead>
              <tbody>
                {preview.rows.map((r) => (
                  <TableRow key={r.rowNumber}>
                    <TableCell className="font-mono">{r.rowNumber}</TableCell>
                    <TableCell className="font-mono">
                      {r.rawCollegeId} · {r.normalizedRollNumber}
                    </TableCell>
                    <TableCell>
                      {r.matchedStudentName ? (
                        <div>
                          <div className="font-medium">{r.matchedStudentName}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {r.matchedStudentEmail}
                          </div>
                        </div>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusBadge(r.status)}>{r.status}</Badge>
                    </TableCell>
                    <TableCell>{r.reason}</TableCell>
                  </TableRow>
                ))}
              </tbody>
            </DataTableContainer>
          </CardContent>
        </Card>
      )}

      {/* Human Approval Queue */}
      <Card>
        <CardHeader>
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <CardTitle>Outreach Approval Queue</CardTitle>
              <CardDescription>
                Manual approval moves eligible students into{" "}
                <code>automation_outbox</code> for n8n Gmail Draft creation.
                Drafts are never counted as sent emails.
              </CardDescription>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={selectedQueueIds.length === 0 || busy}
                onClick={handleRejectSelected}
              >
                <XCircle className="h-3.5 w-3.5" />
                Skip Selected
              </Button>
              <Button
                size="sm"
                disabled={selectedQueueIds.length === 0 || busy}
                onClick={handleApproveSelected}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Approve &amp; Queue ({selectedQueueIds.length})
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900">
            <ShieldAlert className="h-4 w-4 shrink-0" />
            <span>
              Guardrail active: Bulk sending is disabled by default; n8n
              workflow CGE-02 creates Gmail Drafts or delivers only to{" "}
              <strong>{testRecipient ?? "configured EMAIL_TEST_RECIPIENT"}</strong>.
            </span>
          </div>
          <DataTableContainer>
            <TableHead>
              <tr>
                <TableHeaderCell className="w-8">
                  <input
                    type="checkbox"
                    aria-label="Select all queue items"
                    checked={
                      queue.length > 0 &&
                      queue.every((q) => selectedQueueIds.includes(q.id))
                    }
                    onChange={(e) =>
                      setSelectedQueueIds(
                        e.target.checked ? queue.map((q) => q.id) : []
                      )
                    }
                  />
                </TableHeaderCell>
                <TableHeaderCell>Student</TableHeaderCell>
                <TableHeaderCell>Approval</TableHeaderCell>
                <TableHeaderCell>Delivery Status</TableHeaderCell>
                <TableHeaderCell>Provider Ref / Notes</TableHeaderCell>
              </tr>
            </TableHead>
            <tbody>
              {queue.map((item) => {
                const student = studentsById[item.student_id];
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={selectedQueueIds.includes(item.id)}
                        onChange={(e) =>
                          setSelectedQueueIds((prev) =>
                            e.target.checked
                              ? [...prev, item.id]
                              : prev.filter((id) => id !== item.id)
                          )
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">
                        {student?.name ?? item.student_id}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500">
                        {student?.normalized_email} · {student?.roll_number ?? "No roll"}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          item.approval_status === "approved"
                            ? "green"
                            : item.approval_status === "rejected"
                              ? "red"
                              : "amber"
                        }
                      >
                        {item.approval_status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusBadge(item.status)}>
                        {item.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-[11px]">
                      {item.provider_reference ?? item.error_reason ?? "—"}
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
