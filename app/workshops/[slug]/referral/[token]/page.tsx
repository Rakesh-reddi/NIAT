import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Share2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getDataStore } from "@/lib/db";
import { resolvePublicAppUrl } from "@/lib/env";
import { buildWhatsAppShareUrl, formatShortDate } from "@/lib/utils/format";

export default async function PrivateReferralStatusPage({
  params,
}: {
  params: Promise<{ slug: string; token: string }>;
}) {
  const { slug, token } = await params;
  const appUrl = resolvePublicAppUrl(await headers());
  const store = getDataStore();
  const status = await store.getReferralStatusByToken(token);

  if (!status || status.campaignSlug !== slug) {
    notFound();
  }

  const referralUrl = `${appUrl}/workshops/${status.campaignSlug}?code=${status.referralCode}`;
  const whatsappUrl = buildWhatsAppShareUrl(
    `Join me for "${status.campaignName}" — free 60-min hands-on AI workshop for final-year engineering students: ${referralUrl}`
  );

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-14">
      <div className="mx-auto max-w-lg space-y-4">
        <Link
          href={`/workshops/${slug}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Workshop Page
        </Link>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <Badge variant="blue">Private Referral Summary</Badge>
              <span className="font-mono text-xs text-slate-500">
                {status.referralCode}
              </span>
            </div>
            <CardTitle className="pt-2 text-lg">{status.campaignName}</CardTitle>
            <CardDescription>
              Workshop Date: {formatShortDate(status.workshopAt)} · Shows only
              your aggregate referred count.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">
                    Valid Referred Registrations
                  </div>
                  <div className="text-2xl font-bold tabular-nums text-slate-900">
                    {status.referredCount}
                  </div>
                </div>
              </div>
              <Share2 className="h-5 w-5 text-slate-400" />
            </div>

            <div className="rounded-lg border border-slate-200 p-3 text-xs">
              <div className="font-medium text-slate-700">
                Your Shareable Referral URL
              </div>
              <div className="mt-1 break-all font-mono text-[11px] text-blue-700">
                {referralUrl}
              </div>
            </div>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-emerald-700"
            >
              Invite More Classmates via WhatsApp
            </a>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
