"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Download,
  Kanban,
  Plus,
  TableProperties,
} from "lucide-react";
import { toast } from "sonner";
import { formatINRFromPaise } from "@/lib/utils/format";
import type {
  CampusPartner,
  College,
  PartnerStatus,
  PartnerType,
} from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input, Label, SelectField, Textarea } from "@/components/ui/input";
import {
  DataTableContainer,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from "@/components/ui/table";

export interface PartnerRow extends CampusPartner {
  collegeName: string;
  trackingCode: string | null;
  registrationTarget: number;
  registrationsCount: number;
  expenditurePaise: number;
}

const PIPELINE_STAGES: Array<{ key: PartnerStatus; label: string }> = [
  { key: "identified", label: "Identified" },
  { key: "contacted", label: "Contacted" },
  { key: "interested", label: "Interested" },
  { key: "approved", label: "Approved" },
  { key: "active", label: "Active" },
  { key: "completed", label: "Completed" },
];

export function PartnersClient({
  initialPartners,
  colleges,
  campaignId,
  campaignName,
  campaignSlug,
  appUrl,
}: {
  initialPartners: PartnerRow[];
  colleges: College[];
  campaignId: string;
  campaignName: string;
  campaignSlug: string;
  appUrl: string;
}) {
  const [partners, setPartners] = useState(initialPartners);
  const [viewMode, setViewMode] = useState<"table" | "kanban">("table");
  const [stageFilter, setStageFilter] = useState("");
  const [addOpen, setAddOpen] = useState(false);

  // Add partner state
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [collegeId, setCollegeId] = useState(colleges[0]?.id ?? "");
  const [partnerType, setPartnerType] =
    useState<PartnerType>("student_ambassador");
  const [target, setTarget] = useState("20");
  const [nextAction, setNextAction] = useState("");

  const filtered = useMemo(() => {
    if (!stageFilter) return partners;
    return partners.filter((p) => p.status === stageFilter);
  }, [partners, stageFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/partners", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        college_id: collegeId,
        partner_type: partnerType,
        status: "approved",
        next_action: nextAction || "Share tracking link in campus community",
        campaign_id: campaignId,
        registration_target: Number(target) || 20,
      }),
    });
    const data = (await res.json()) as {
      partner?: CampusPartner;
      trackingLink?: { code: string } | null;
      error?: string;
    };
    if (!res.ok || !data.partner) {
      toast.error(data.error ?? "Failed to create partner.");
      return;
    }
    const collegeName =
      colleges.find((c) => c.id === data.partner!.college_id)?.name ?? "";
    setPartners((prev) => [
      {
        ...data.partner!,
        collegeName,
        trackingCode: data.trackingLink?.code ?? null,
        registrationTarget: Number(target) || 20,
        registrationsCount: 0,
        expenditurePaise: 0,
      },
      ...prev,
    ]);
    setAddOpen(false);
    setName("");
    setEmail("");
    setNextAction("");
    toast.success("Partner added and tracking link generated.");
  };

  const handleStageUpdate = async (id: string, status: PartnerStatus) => {
    const res = await fetch(`/api/admin/partners/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (!res.ok) {
      toast.error("Failed to update stage.");
      return;
    }
    setPartners((prev) =>
      prev.map((p) => (p.id === id ? { ...p, status } : p))
    );
    toast.success(
      status === "approved"
        ? "Partner approved and onboarding outbox event queued."
        : `Stage updated to ${status}.`
    );
  };

  const getTrackingUrl = (code: string | null) => {
    const origin = typeof window !== "undefined" ? window.location.origin : appUrl;
    return code
      ? `${origin}/workshops/${campaignSlug}?code=${code}`
      : `${origin}/workshops/${campaignSlug}`;
  };

  const downloadMarketingKit = (partner: PartnerRow) => {
    const url = getTrackingUrl(partner.trackingCode);
    const whatsappShare = `https://wa.me/?text=${encodeURIComponent(
      `Don't Just Learn About AI. Start Building With It.\nJoin "${campaignName}" — free 60-min hands-on AI workshop for final-year engineering students: ${url}`
    )}`;
    const content = [
      `CAMPUS GROWTH ENGINE — PARTNER MARKETING KIT`,
      `============================================`,
      `Partner: ${partner.name} (${partner.partner_type.replace(/_/g, " ")})`,
      `College: ${partner.collegeName}`,
      `Campaign: ${campaignName}`,
      `Assigned Target: ${partner.registrationTarget} registrations`,
      ``,
      `1. UNIQUE REGISTRATION LINK`,
      `${url}`,
      ``,
      `2. WHATSAPP SHARE LINK`,
      `${whatsappShare}`,
      ``,
      `3. APPROVED WHATSAPP COPY (VARIANT A - PROJECT FOCUSED)`,
      `Build Your First AI Project Before Graduation.`,
      `Final-year B.Tech/B.E. students: join our free 60-minute hands-on AI workshop.`,
      `Register here: ${url}`,
      ``,
      `4. DISTRIBUTION CHECKLIST`,
      `- Share in 4th-year CSE, IT, ECE class groups right after lab hours.`,
      `- Never spam or collect unauthorized personal data.`,
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `campus-kit-${partner.trackingCode ?? partner.id.slice(0, 6)}.txt`;
    a.click();
    toast.success("Campus marketing kit downloaded.");
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Campus Partner CRM
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Manage ambassadors, tech club leads, placement coordinators, unique
            tracking links, and campus marketing kits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                viewMode === "table"
                  ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                  : "text-slate-600"
              }`}
            >
              <TableProperties className="h-3.5 w-3.5" />
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode("kanban")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                viewMode === "kanban"
                  ? "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                  : "text-slate-600"
              }`}
            >
              <Kanban className="h-3.5 w-3.5" />
              Kanban
            </button>
          </div>

          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-3.5 w-3.5" />
                Add Partner
              </Button>
            </DialogTrigger>
            <DialogContent title="Add & Approve Campus Partner">
              <form onSubmit={handleCreate} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Partner Name</Label>
                    <Input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Email</Label>
                    <Input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>College</Label>
                  <SelectField
                    value={collegeId}
                    onChange={(e) => setCollegeId(e.target.value)}
                  >
                    {colleges.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </SelectField>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Partner Type</Label>
                    <SelectField
                      value={partnerType}
                      onChange={(e) =>
                        setPartnerType(e.target.value as PartnerType)
                      }
                    >
                      <option value="student_ambassador">Student Ambassador</option>
                      <option value="tech_club_rep">Tech Club Rep</option>
                      <option value="placement_coordinator">
                        Placement Coordinator
                      </option>
                      <option value="community_admin">Community Admin</option>
                      <option value="event_organizer">Event Organizer</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1">
                    <Label>Registration Target</Label>
                    <Input
                      type="number"
                      value={target}
                      onChange={(e) => setTarget(e.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Next Action</Label>
                  <Textarea
                    value={nextAction}
                    onChange={(e) => setNextAction(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setAddOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit">Create Partner &amp; Link</Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {viewMode === "table" ? (
        <>
          <div className="flex items-center gap-3">
            <SelectField
              className="w-48"
              value={stageFilter}
              onChange={(e) => setStageFilter(e.target.value)}
            >
              <option value="">All Pipeline Stages</option>
              {PIPELINE_STAGES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </SelectField>
          </div>

          <DataTableContainer>
            <TableHead>
              <tr>
                <TableHeaderCell>Partner</TableHeaderCell>
                <TableHeaderCell>College &amp; Role</TableHeaderCell>
                <TableHeaderCell>Stage</TableHeaderCell>
                <TableHeaderCell>Tracking Link</TableHeaderCell>
                <TableHeaderCell className="text-right">
                  Perf / Target
                </TableHeaderCell>
                <TableHeaderCell className="text-right">Spend</TableHeaderCell>
                <TableHeaderCell className="text-right">Actions</TableHeaderCell>
              </tr>
            </TableHead>
            <tbody>
              {filtered.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {p.name}
                    </div>
                    <div className="text-[11px] text-slate-500">{p.email}</div>
                  </TableCell>
                  <TableCell>
                    <div className="max-w-[200px] truncate font-medium">
                      {p.collegeName}
                    </div>
                    <div className="text-[11px] capitalize text-slate-500">
                      {p.partner_type.replace(/_/g, " ")}
                    </div>
                  </TableCell>
                  <TableCell>
                    <SelectField
                      aria-label={`Pipeline stage for ${p.name}`}
                      className="h-7 w-28 text-xs"
                      value={p.status}
                      onChange={(e) =>
                        handleStageUpdate(p.id, e.target.value as PartnerStatus)
                      }
                    >
                      {PIPELINE_STAGES.map((st) => (
                        <option key={st.key} value={st.key}>
                          {st.label}
                        </option>
                      ))}
                    </SelectField>
                  </TableCell>
                  <TableCell>
                    {p.trackingCode ? (
                      <div className="flex items-center gap-1.5">
                        <Badge variant="blue" className="font-mono">
                          {p.trackingCode}
                        </Badge>
                        <button
                          type="button"
                          title="Copy partner workshop link"
                          onClick={() => {
                            void navigator.clipboard.writeText(
                              getTrackingUrl(p.trackingCode)
                            );
                            toast.success(`Copied link for ${p.trackingCode}`);
                          }}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-slate-400">Pending approval</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {p.registrationsCount} / {p.registrationTarget}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatINRFromPaise(p.expenditurePaise)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      {p.status !== "approved" && p.status !== "active" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleStageUpdate(p.id, "approved")}
                        >
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          Approve
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => downloadMarketingKit(p)}
                        title="Download campus marketing kit"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Kit
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </tbody>
          </DataTableContainer>
        </>
      ) : (
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          {PIPELINE_STAGES.map((stage) => {
            const items = partners.filter((p) => p.status === stage.key);
            return (
              <Card key={stage.key} className="bg-slate-50/70 dark:bg-slate-900/60">
                <CardHeader className="px-3 py-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xs">{stage.label}</CardTitle>
                    <Badge variant="neutral">{items.length}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 px-3 pb-3">
                  {items.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs shadow-2xs dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {p.name}
                      </div>
                      <div className="truncate text-[11px] text-slate-500">
                        {p.collegeName}
                      </div>
                      <div className="mt-2 flex items-center justify-between text-[11px]">
                        <span className="font-mono text-blue-600">
                          {p.trackingCode ?? "No code"}
                        </span>
                        <span className="tabular-nums font-medium">
                          {p.registrationsCount}/{p.registrationTarget}
                        </span>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
