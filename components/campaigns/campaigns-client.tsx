"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy, ExternalLink, Pause, Play, Plus } from "lucide-react";
import { toast } from "sonner";
import { formatINRFromPaise, formatShortDate } from "@/lib/utils/format";
import type { Campaign, CampaignStatus } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Input, Label, SelectField, Textarea } from "@/components/ui/input";

export function CampaignsClient({
  campaigns: initialCampaigns,
  regCountByCampaign,
  expenseByCampaign,
  appUrl,
}: {
  campaigns: Campaign[];
  regCountByCampaign: Record<string, number>;
  expenseByCampaign: Record<string, number>;
  appUrl: string;
}) {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState(initialCampaigns);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Campaign | null>(null);
  const [saving, setSaving] = useState(false);

  // Create form state
  const [code, setCode] = useState("BOOT-002");
  const [slug, setSlug] = useState("ai-bootcamp-2027");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [target, setTarget] = useState("300");
  const [budgetRupees, setBudgetRupees] = useState("2000");
  const [geography, setGeography] = useState("Telangana and Andhra Pradesh");
  const [eligibility, setEligibility] = useState("Final-year B.Tech and B.E. students");

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const start = new Date();
      const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000);
      const res = await fetch("/api/admin/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          slug,
          name,
          description,
          target_registrations: Number(target) || 100,
          budget_paise: Math.round((Number(budgetRupees) || 0) * 100),
          start_at: start.toISOString(),
          end_at: end.toISOString(),
          status: "draft",
          mode: "live",
          settings: {
            target_geography: geography,
            audience_eligibility: eligibility,
          },
        }),
      });
      const data = (await res.json()) as { campaign?: Campaign; error?: string };
      if (!res.ok || !data.campaign) {
        toast.error(data.error ?? "Failed to create campaign.");
        return;
      }
      setCampaigns((prev) => [data.campaign!, ...prev]);
      setCreateOpen(false);
      toast.success("Campaign created.");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, status: CampaignStatus) => {
    const res = await fetch(`/api/admin/campaigns/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = (await res.json()) as { campaign?: Campaign; error?: string };
    if (!res.ok || !data.campaign) {
      toast.error(data.error ?? "Failed to update status.");
      return;
    }
    setCampaigns((prev) =>
      prev.map((c) => (c.id === id ? data.campaign! : c))
    );
    toast.success(`Campaign status updated to ${status}.`);
    router.refresh();
  };

  const handleDuplicate = async (id: string) => {
    const res = await fetch(`/api/admin/campaigns/${id}/duplicate`, {
      method: "POST",
    });
    const data = (await res.json()) as { campaign?: Campaign; error?: string };
    if (!res.ok || !data.campaign) {
      toast.error(data.error ?? "Duplication failed.");
      return;
    }
    setCampaigns((prev) => [data.campaign!, ...prev]);
    toast.success("Campaign duplicated as draft.");
    router.refresh();
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/campaigns/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editing.name,
          description: editing.description,
          target_registrations: editing.target_registrations,
          budget_paise: editing.budget_paise,
          workshop_at: editing.workshop_at || null,
          workshop_url: editing.workshop_url || null,
          settings: editing.settings,
        }),
      });
      const data = (await res.json()) as { campaign?: Campaign; error?: string };
      if (!res.ok || !data.campaign) {
        toast.error(data.error ?? "Update failed.");
        return;
      }
      setCampaigns((prev) =>
        prev.map((c) => (c.id === editing.id ? data.campaign! : c))
      );
      setEditing(null);
      toast.success("Campaign updated.");
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Campaign Management
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Configure reusable workshops, bootcamps, targets, budgets, landing
            content, and status lifecycles.
          </p>
        </div>

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4" />
              New Campaign
            </Button>
          </DialogTrigger>
          <DialogContent
            title="Create Campaign"
            description="Launch a new reusable educational workshop or event campaign."
          >
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Campaign Code</Label>
                  <Input
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Public URL Slug</Label>
                  <Input
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Campaign Name</Label>
                <Input
                  required
                  placeholder="e.g. Build Your First RAG App"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Description</Label>
                <Textarea
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Registration Target</Label>
                  <Input
                    type="number"
                    required
                    value={target}
                    onChange={(e) => setTarget(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Budget (INR ₹)</Label>
                  <Input
                    type="number"
                    required
                    value={budgetRupees}
                    onChange={(e) => setBudgetRupees(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Target Geography</Label>
                  <Input
                    value={geography}
                    onChange={(e) => setGeography(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Eligibility</Label>
                  <Input
                    value={eligibility}
                    onChange={(e) => setEligibility(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Creating..." : "Create Draft"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4">
        {campaigns.map((camp) => {
          const regs = regCountByCampaign[camp.id] ?? 0;
          const spend = expenseByCampaign[camp.id] ?? 0;
          const publicUrl = `${appUrl}/workshops/${camp.slug}`;
          return (
            <Card key={camp.id}>
              <CardHeader>
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="blue" className="font-mono">
                        {camp.code}
                      </Badge>
                      <Badge
                        variant={
                          camp.status === "active"
                            ? "green"
                            : camp.status === "paused"
                              ? "amber"
                              : "neutral"
                        }
                      >
                        {camp.status}
                      </Badge>
                      <Badge variant={camp.mode === "demo" ? "amber" : "neutral"}>
                        {camp.mode.toUpperCase()}
                      </Badge>
                    </div>
                    <CardTitle className="mt-2 text-base">{camp.name}</CardTitle>
                    <CardDescription className="mt-1">
                      {camp.description}
                    </CardDescription>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {camp.status !== "active" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleStatusChange(camp.id, "active")}
                      >
                        <Play className="h-3.5 w-3.5 text-emerald-600" />
                        Activate
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleStatusChange(camp.id, "paused")}
                      >
                        <Pause className="h-3.5 w-3.5 text-amber-600" />
                        Pause
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditing(camp)}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDuplicate(camp.id)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Duplicate
                    </Button>
                    <SelectField
                      aria-label="Campaign lifecycle status"
                      className="h-8 w-28 text-xs"
                      value={camp.status}
                      onChange={(e) =>
                        handleStatusChange(
                          camp.id,
                          e.target.value as CampaignStatus
                        )
                      }
                    >
                      <option value="draft">Draft</option>
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="completed">Completed</option>
                      <option value="archived">Archived</option>
                    </SelectField>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 rounded-lg border border-slate-100 bg-slate-50/80 p-3 text-xs sm:grid-cols-5 dark:border-slate-800 dark:bg-slate-950/60">
                  <div>
                    <span className="text-slate-500">Registrations</span>
                    <div className="mt-0.5 font-semibold tabular-nums">
                      {regs} / {camp.target_registrations}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500">Budget / Spend</span>
                    <div className="mt-0.5 font-semibold tabular-nums">
                      {formatINRFromPaise(spend)} /{" "}
                      {formatINRFromPaise(camp.budget_paise)}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500">Campaign Window</span>
                    <div className="mt-0.5 font-medium">
                      {formatShortDate(camp.start_at)} –{" "}
                      {formatShortDate(camp.end_at)}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500">Workshop Date</span>
                    <div className="mt-0.5 font-medium">
                      {formatShortDate(camp.workshop_at)}
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <Link
                      href={`/workshops/${camp.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                    >
                      Landing Page
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                    <button
                      type="button"
                      className="text-slate-500 hover:text-slate-900"
                      onClick={() => {
                        void navigator.clipboard.writeText(publicUrl);
                        toast.success("Public link copied!");
                      }}
                    >
                      Copy URL
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Edit Modal */}
      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent
          title="Edit Campaign Settings"
          description="Update targets, budget, confirmed workshop date, and joining URL."
        >
          {editing && (
            <form onSubmit={handleEditSubmit} className="space-y-3">
              <div className="space-y-1">
                <Label>Campaign Name</Label>
                <Input
                  value={editing.name}
                  onChange={(e) =>
                    setEditing({ ...editing, name: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Description</Label>
                <Textarea
                  value={editing.description}
                  onChange={(e) =>
                    setEditing({ ...editing, description: e.target.value })
                  }
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Target Registrations</Label>
                  <Input
                    type="number"
                    value={editing.target_registrations}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        target_registrations: Number(e.target.value) || 1,
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Budget (INR ₹)</Label>
                  <Input
                    type="number"
                    value={editing.budget_paise / 100}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        budget_paise: Math.round(
                          (Number(e.target.value) || 0) * 100
                        ),
                      })
                    }
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Workshop Date/Time (Optional ISO or empty)</Label>
                  <Input
                    placeholder="Leave empty for Not confirmed"
                    value={editing.workshop_at ?? ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        workshop_at: e.target.value || null,
                      })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Workshop Joining URL (Optional)</Label>
                  <Input
                    placeholder="https://meet.example.com/..."
                    value={editing.workshop_url ?? ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        workshop_url: e.target.value || null,
                      })
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
