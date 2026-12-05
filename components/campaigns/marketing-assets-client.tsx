"use client";

import React, { useState } from "react";
import { Copy, Download, Plus, Save } from "lucide-react";
import { toast } from "sonner";
import { renderTextTemplate } from "@/lib/security/templates";
import type {
  CampusPartner,
  CommunicationTemplate,
  TemplateChannel,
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
import { Input, Label, SelectField, Textarea } from "@/components/ui/input";

export function MarketingAssetsClient({
  campaignId,
  campaignName,
  campaignSlug,
  appUrl,
  initialTemplates,
  partners,
  partnerCodesById,
}: {
  campaignId: string;
  campaignName: string;
  campaignSlug: string;
  appUrl: string;
  initialTemplates: CommunicationTemplate[];
  partners: CampusPartner[];
  partnerCodesById: Record<string, string>;
}) {
  const [templates, setTemplates] = useState(initialTemplates);
  const [selectedPartnerId, setSelectedPartnerId] = useState(
    partners[0]?.id ?? ""
  );
  const [editing, setEditing] = useState<CommunicationTemplate | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [newChannel, setNewChannel] = useState<TemplateChannel>("whatsapp");
  const [newName, setNewName] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newVariant, setNewVariant] = useState("");

  const activePartnerCode =
    partnerCodesById[selectedPartnerId] ?? "CAMP-7KD29";
  const activeLink = `${appUrl}/workshops/${campaignSlug}?code=${activePartnerCode}`;

  const renderForPreview = (body: string) =>
    renderTextTemplate(body, {
      student_name: "Student",
      college_name: "Your College",
      campaign_name: campaignName,
      registration_link: activeLink,
    });

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const res = await fetch(`/api/admin/templates/${editing.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: editing.name,
        subject: editing.subject,
        body: editing.body,
        variant_label: editing.variant_label,
      }),
    });
    if (!res.ok) {
      toast.error("Failed to save template.");
      return;
    }
    const data = (await res.json()) as { template: CommunicationTemplate };
    setTemplates((prev) =>
      prev.map((t) => (t.id === editing.id ? data.template : t))
    );
    setEditing(null);
    toast.success("Marketing template updated.");
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaign_id: campaignId,
        channel: newChannel,
        name: newName,
        body: newBody,
        variant_label: newVariant || null,
      }),
    });
    const data = (await res.json()) as {
      template?: CommunicationTemplate;
      error?: string;
    };
    if (!res.ok || !data.template) {
      toast.error(data.error ?? "Failed to create template.");
      return;
    }
    setTemplates((prev) => [data.template!, ...prev]);
    setCreateOpen(false);
    setNewName("");
    setNewBody("");
    toast.success("Asset template added.");
  };

  const downloadPartnerKit = () => {
    const partner = partners.find((p) => p.id === selectedPartnerId);
    const lines = [
      `CAMPUS GROWTH ENGINE — PARTNER MARKETING KIT`,
      `Partner: ${partner?.name ?? "Campus Partner"}`,
      `Campaign: ${campaignName}`,
      `Unique Registration URL: ${activeLink}`,
      `WhatsApp Share URL: https://wa.me/?text=${encodeURIComponent(
        `Join "${campaignName}" — free 60-min hands-on AI workshop: ${activeLink}`
      )}`,
      ``,
      ...templates.map(
        (t) =>
          `--- ${t.name} (${t.channel}) ---\n${renderForPreview(t.body)}\n`
      ),
    ].join("\n");
    const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `marketing-kit-${activePartnerCode}.txt`;
    a.click();
    toast.success("Marketing kit exported.");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Marketing Assets &amp; Partner Kit Library
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Editable copy across WhatsApp, Campus Outreach, Email, Instagram,
            and Experiment A/B variants with automatic tracking links.
          </p>
        </div>

        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-3.5 w-3.5" />
              New Asset Template
            </Button>
          </DialogTrigger>
          <DialogContent title="Create Marketing Asset">
            <form onSubmit={handleCreate} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Channel</Label>
                  <SelectField
                    value={newChannel}
                    onChange={(e) =>
                      setNewChannel(e.target.value as TemplateChannel)
                    }
                  >
                    <option value="whatsapp">WhatsApp</option>
                    <option value="campus_kit">Campus Kit</option>
                    <option value="email">Email</option>
                    <option value="instagram">Instagram</option>
                    <option value="poster">Poster Copy</option>
                  </SelectField>
                </div>
                <div className="space-y-1">
                  <Label>Variant Label (Optional)</Label>
                  <Input
                    placeholder="Variant C"
                    value={newVariant}
                    onChange={(e) => setNewVariant(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Asset Name</Label>
                <Input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Template Copy (supports {"{{registration_link}}"})</Label>
                <Textarea
                  required
                  rows={5}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Save Asset</Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Partner Kit Generator Bar */}
      <Card>
        <CardContent className="flex flex-col justify-between gap-3 pt-5 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1">
            <Label>Preview Tracking Link &amp; Export Kit for Partner</Label>
            <SelectField
              value={selectedPartnerId}
              onChange={(e) => setSelectedPartnerId(e.target.value)}
            >
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({partnerCodesById[p.id] ?? "No code"})
                </option>
              ))}
            </SelectField>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void navigator.clipboard.writeText(activeLink);
                toast.success("Copied partner link!");
              }}
            >
              <Copy className="h-3.5 w-3.5" />
              Copy Link ({activePartnerCode})
            </Button>
            <Button size="sm" onClick={downloadPartnerKit}>
              <Download className="h-3.5 w-3.5" />
              Download Partner Kit
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Asset Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {templates.map((t) => {
          const rendered = renderForPreview(t.body);
          return (
            <Card key={t.id}>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="blue">{t.channel}</Badge>
                      {t.variant_label && (
                        <Badge variant="amber">{t.variant_label}</Badge>
                      )}
                    </div>
                    <CardTitle className="mt-2">{t.name}</CardTitle>
                    {t.subject && (
                      <CardDescription>Subject: {t.subject}</CardDescription>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        void navigator.clipboard.writeText(rendered);
                        toast.success("Copied rendered copy!");
                      }}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditing(t)}
                    >
                      Edit
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <pre className="whitespace-pre-wrap rounded-lg border border-slate-100 bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  {rendered}
                </pre>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent title="Edit Marketing Asset">
          {editing && (
            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div className="space-y-1">
                <Label>Name</Label>
                <Input
                  value={editing.name}
                  onChange={(e) =>
                    setEditing({ ...editing, name: e.target.value })
                  }
                />
              </div>
              {editing.channel === "email" && (
                <div className="space-y-1">
                  <Label>Subject</Label>
                  <Input
                    value={editing.subject ?? ""}
                    onChange={(e) =>
                      setEditing({ ...editing, subject: e.target.value })
                    }
                  />
                </div>
              )}
              <div className="space-y-1">
                <Label>Body</Label>
                <Textarea
                  rows={6}
                  value={editing.body}
                  onChange={(e) =>
                    setEditing({ ...editing, body: e.target.value })
                  }
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditing(null)}
                >
                  Cancel
                </Button>
                <Button type="submit">
                  <Save className="h-3.5 w-3.5" />
                  Save Changes
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
