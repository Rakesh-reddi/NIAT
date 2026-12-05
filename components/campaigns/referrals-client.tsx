"use client";

import React, { useState } from "react";
import { AlertTriangle, Copy, Plus, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import type { AcquisitionSource, TrackingLink } from "@/types/domain";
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

export function ReferralsClient({
  campaignId,
  campaignSlug,
  appUrl,
  totalRegistrations,
  referralRegistrations,
  referralContributionPct,
  leaderboard,
  initialTrackingLinks,
  linkConversions,
}: {
  campaignId: string;
  campaignSlug: string;
  appUrl: string;
  totalRegistrations: number;
  referralRegistrations: number;
  referralContributionPct: number;
  leaderboard: Array<{
    studentId: string;
    alias: string;
    collegeName: string;
    referralCode: string;
    referredCount: number;
    shareOfTotalPct: number;
  }>;
  initialTrackingLinks: TrackingLink[];
  linkConversions: Record<string, { visits: number; regs: number }>;
}) {
  const [links, setLinks] = useState(initialTrackingLinks);
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<AcquisitionSource>("whatsapp");
  const [medium, setMedium] = useState("community_post");
  const [customCode, setCustomCode] = useState("");
  const [variant, setVariant] = useState("");

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/tracking-links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaign_id: campaignId,
        code: customCode || undefined,
        source,
        medium,
        content_variant: variant || null,
        owner_type: "channel",
      }),
    });
    const data = (await res.json()) as {
      trackingLink?: TrackingLink;
      error?: string;
    };
    if (!res.ok || !data.trackingLink) {
      toast.error(data.error ?? "Failed to create link.");
      return;
    }
    setLinks((prev) => [data.trackingLink!, ...prev]);
    setOpen(false);
    setCustomCode("");
    setVariant("");
    toast.success(`Created tracking link ${data.trackingLink.code}`);
  };

  const handleToggle = async (id: string, active: boolean) => {
    const res = await fetch(`/api/admin/tracking-links/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active }),
    });
    if (res.ok) {
      setLinks((prev) =>
        prev.map((l) => (l.id === id ? { ...l, active } : l))
      );
      toast.success(active ? "Tracking link activated." : "Tracking link paused.");
    }
  };

  const highVolumeFlags = leaderboard.filter((l) => l.referredCount >= 10);
  const campaignChannelLinks = links.filter(
    (l) => l.owner_type !== "student"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Referrals &amp; Tracking Attribution
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Single-attribution tracking model: credits only valid campaign-scoped
            codes with self-referral blocking and zero click-gaming.
          </p>
        </div>

        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" />
              Create Channel Link
            </Button>
          </DialogTrigger>
          <DialogContent title="Create Universal Tracking Link">
            <form onSubmit={handleCreateLink} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Source Channel</Label>
                  <SelectField
                    value={source}
                    onChange={(e) =>
                      setSource(e.target.value as AcquisitionSource)
                    }
                  >
                    <option value="campus">Campus</option>
                    <option value="whatsapp">WhatsApp Community</option>
                    <option value="email">Email</option>
                    <option value="instagram">Instagram</option>
                    <option value="organic">Organic</option>
                    <option value="other">Other</option>
                  </SelectField>
                </div>
                <div className="space-y-1">
                  <Label>Custom Code (Optional)</Label>
                  <Input
                    placeholder="Auto-generated if empty"
                    value={customCode}
                    onChange={(e) => setCustomCode(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Medium</Label>
                  <Input
                    value={medium}
                    onChange={(e) => setMedium(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Content Variant</Label>
                  <Input
                    placeholder="e.g. poster_qr"
                    value={variant}
                    onChange={(e) => setVariant(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Generate Link</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-slate-500">Referral Registrations</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">
              {referralRegistrations}
            </div>
            <div className="text-[11px] text-slate-500">
              {referralContributionPct}% of {totalRegistrations} total
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-slate-500">Active Referrers</div>
            <div className="mt-1 text-2xl font-bold tabular-nums">
              {leaderboard.length}
            </div>
            <div className="text-[11px] text-slate-500">
              Unique students generating ≥ 1 valid signup
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="text-xs text-slate-500">Fraud Review Indicator</div>
            <div className="mt-1 flex items-center gap-2 text-lg font-semibold">
              {highVolumeFlags.length > 0 ? (
                <>
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  <span>{highVolumeFlags.length} high-volume spike(s)</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>Normal Peer Distribution</span>
                </>
              )}
            </div>
            <div className="text-[11px] text-slate-500">
              Self-referrals &amp; duplicates blocked at DB layer
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Leaderboard */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Referral Leaderboard</CardTitle>
            <CardDescription>
              Non-identifying display aliases protecting student privacy.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 text-xs">
              {leaderboard.slice(0, 12).map((row, idx) => (
                <div
                  key={row.studentId}
                  className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="font-medium">
                      #{idx + 1} {row.alias}{" "}
                      <span className="font-mono text-[11px] text-slate-400">
                        ({row.referralCode})
                      </span>
                    </div>
                    <div className="truncate text-[11px] text-slate-500">
                      {row.collegeName}
                    </div>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-semibold">{row.referredCount} refs</div>
                    <div className="text-[11px] text-slate-500">
                      {row.shareOfTotalPct}%
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Universal Tracking Links */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Campaign &amp; Channel Tracking Links</CardTitle>
            <CardDescription>
              Partner, email, and experiment tracking codes scoped to this
              campaign.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DataTableContainer>
              <TableHead>
                <tr>
                  <TableHeaderCell>Code</TableHeaderCell>
                  <TableHeaderCell>Source / Owner</TableHeaderCell>
                  <TableHeaderCell className="text-right">Visits</TableHeaderCell>
                  <TableHeaderCell className="text-right">Regs</TableHeaderCell>
                  <TableHeaderCell className="text-right">State</TableHeaderCell>
                </tr>
              </TableHead>
              <tbody>
                {campaignChannelLinks.map((link) => {
                  const stats = linkConversions[link.id] ?? {
                    visits: 0,
                    regs: 0,
                  };
                  const fullUrl = `${appUrl}/workshops/${campaignSlug}?code=${link.code}`;
                  return (
                    <TableRow key={link.id}>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-semibold text-blue-700">
                            {link.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard.writeText(fullUrl);
                              toast.success(`Copied ${link.code} link!`);
                            }}
                            title="Copy full URL"
                          >
                            <Copy className="h-3 w-3 text-slate-400 hover:text-slate-700" />
                          </button>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="capitalize">{link.source}</div>
                        <div className="text-[11px] text-slate-500">
                          {link.owner_type} · {link.content_variant ?? link.medium}
                        </div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {stats.visits}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {stats.regs}
                      </TableCell>
                      <TableCell className="text-right">
                        <button
                          type="button"
                          onClick={() => handleToggle(link.id, !link.active)}
                        >
                          <Badge variant={link.active ? "green" : "neutral"}>
                            {link.active ? "Active" : "Paused"}
                          </Badge>
                        </button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </tbody>
            </DataTableContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
