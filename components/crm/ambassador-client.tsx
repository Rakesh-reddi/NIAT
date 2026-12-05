"use client";

import React from "react";
import { Copy, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { renderTextTemplate } from "@/lib/security/templates";
import { buildWhatsAppShareUrl, formatShortDate } from "@/lib/utils/format";
import type {
  Campaign,
  CampaignPartner,
  CommunicationTemplate,
  TrackingLink,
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

export function AmbassadorPortalClient({
  partnerName,
  collegeName,
  partnerStatus,
  assignments,
  kitTemplates,
  appUrl,
}: {
  partnerName: string;
  collegeName: string;
  partnerStatus: string;
  assignments: Array<{
    campaign: Campaign;
    assignment: CampaignPartner;
    trackingLink: TrackingLink | null;
    registrationsCount: number;
  }>;
  kitTemplates: CommunicationTemplate[];
  appUrl: string;
}) {
  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-semibold tracking-tight">
            Campus Ambassador Portal
          </h1>
          <Badge variant="blue">{partnerStatus}</Badge>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          {partnerName} · {collegeName} · Scoped strictly to your assigned
          campaign links and aggregate referral counts (student personal info is
          hidden).
        </p>
      </div>

      {assignments.map((a) => {
        const origin =
          typeof window !== "undefined" ? window.location.origin : appUrl;
        const url = a.trackingLink
          ? `${origin}/workshops/${a.campaign.slug}?code=${a.trackingLink.code}`
          : `${origin}/workshops/${a.campaign.slug}`;
        const pct =
          a.assignment.registration_target > 0
            ? Math.round(
                (a.registrationsCount / a.assignment.registration_target) * 100
              )
            : 0;
        const whatsappUrl = buildWhatsAppShareUrl(
          `Join "${a.campaign.name}" — free 60-min hands-on AI workshop for final-year engineering students: ${url}`
        );

        return (
          <Card key={a.campaign.id}>
            <CardHeader>
              <CardTitle className="text-base">{a.campaign.name}</CardTitle>
              <CardDescription>
                Workshop Date: {formatShortDate(a.campaign.workshop_at)} ·
                Tracking Code:{" "}
                <span className="font-mono font-semibold text-blue-600">
                  {a.trackingLink?.code ?? "Pending"}
                </span>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="text-slate-500">Your Registrations</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums">
                    {a.registrationsCount}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="text-slate-500">Assigned Target</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums">
                    {a.assignment.registration_target}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 text-xs">
                  <div className="text-slate-500">Target Progress</div>
                  <div className="mt-1 text-2xl font-bold tabular-nums">
                    {pct}%
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 rounded-lg border border-blue-200 bg-blue-50/70 p-3 text-xs">
                <span className="flex-1 break-all font-mono text-blue-900">
                  {url}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void navigator.clipboard.writeText(url);
                    toast.success("Tracking link copied!");
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy Link
                </Button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-emerald-600 px-3 text-xs font-medium text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Share WhatsApp
                </a>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {kitTemplates.slice(0, 4).map((tmpl) => {
                  const copy = renderTextTemplate(tmpl.body, {
                    student_name: "Peer",
                    college_name: collegeName,
                    campaign_name: a.campaign.name,
                    registration_link: url,
                  });
                  return (
                    <div
                      key={tmpl.id}
                      className="rounded-lg border border-slate-200 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">{tmpl.name}</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            void navigator.clipboard.writeText(copy);
                            toast.success("Copied template message!");
                          }}
                        >
                          <Copy className="h-3 w-3" />
                        </Button>
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap text-slate-600">
                        {copy}
                      </p>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
