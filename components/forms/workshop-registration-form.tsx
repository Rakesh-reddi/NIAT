"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  MessageCircle,
  Share2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  publicRegistrationSchema,
  type PublicRegistrationPayload,
} from "@/features/registrations/validation";
import { buildWhatsAppShareUrl, formatShortDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, SelectField } from "@/components/ui/input";

interface CollegeOption {
  id: string;
  name: string;
  city: string;
  state: string;
}

interface RegistrationSuccessData {
  id: string;
  campaignName: string;
  campaignSlug: string;
  workshopAt: string | null;
  referralCode: string;
  referralAccessToken: string;
  referralUrl?: string;
  source: string;
  demoIsolated?: boolean;
  confirmationQueued?: boolean;
}

const FICTIONAL_FIRST_NAMES = [
  "Meghana",
  "Teja",
  "Kavya",
  "Harsha",
  "Ananya",
  "Siddharth",
];
const FICTIONAL_LAST_NAMES = ["Reddy", "Varma", "Naidu", "Rao", "Sharma"];

export function WorkshopRegistrationForm({
  canAuthorizeDemoConfirmation,
  campaignId,
  campaignSlug,
  campaignName,
  campaignStatus,
  campaignMode,
  workshopAt,
  appUrl,
  colleges,
  trackingCode,
  utmMetadata,
}: {
  canAuthorizeDemoConfirmation: boolean;
  campaignId: string;
  campaignSlug: string;
  campaignName: string;
  campaignStatus: string;
  campaignMode: string;
  workshopAt: string | null;
  appUrl: string;
  colleges: CollegeOption[];
  trackingCode: string | null;
  utmMetadata: Record<string, string>;
}) {
  const [successData, setSuccessData] = useState<RegistrationSuccessData | null>(
    null
  );
  const [copied, setCopied] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [formStarted, setFormStarted] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PublicRegistrationPayload>({
    resolver: zodResolver(publicRegistrationSchema) as never,
    defaultValues: {
      campaignSlug,
      name: "",
      email: "",
      collegeId: "",
      branch: "",
      academicYear: "4th Year",
      graduationYear: 2027,
      rollNumber: "",
      privacyAcknowledged: false as unknown as true,
      workshopCommunicationPermission: true,
      marketingPermission: false,
      authorizeDemoConfirmation: false,
      trackingCode,
      utmMetadata,
    },
  });

  useEffect(() => {
    try {
      const storageKey = `cge_anon_${campaignId}`;
      let sessionId = sessionStorage.getItem(storageKey);
      if (!sessionId) {
        sessionId = `sess_${Math.random().toString(36).slice(2, 12)}`;
        sessionStorage.setItem(storageKey, sessionId);
      }
      void fetch("/api/public/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId,
          trackingCode,
          eventType: "page_visit",
          anonymousSessionId: sessionId,
        }),
      });
    } catch {
      // Analytics is non-blocking
    }
  }, [campaignId, trackingCode]);

  const recordFormStart = () => {
    if (formStarted) return;
    setFormStarted(true);
    try {
      const sessionId =
        sessionStorage.getItem(`cge_anon_${campaignId}`) || "sess_form";
      void fetch("/api/public/analytics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignId,
          trackingCode,
          eventType: "form_start",
          anonymousSessionId: sessionId,
        }),
      });
    } catch {
      // Non-blocking
    }
  };

  const fillFictionalStudent = () => {
    const first =
      FICTIONAL_FIRST_NAMES[
        Math.floor(Math.random() * FICTIONAL_FIRST_NAMES.length)
      ];
    const last =
      FICTIONAL_LAST_NAMES[
        Math.floor(Math.random() * FICTIONAL_LAST_NAMES.length)
      ];
    const tag = Math.random().toString(36).slice(2, 7);
    const college =
      colleges[Math.floor(Math.random() * Math.min(colleges.length, 5))] ??
      colleges[0];

    setValue("name", `${first} ${last} (Test)`, { shouldValidate: true });
    setValue(
      "email",
      `${first.toLowerCase()}.${last.toLowerCase()}.${tag}@example.com`,
      { shouldValidate: true }
    );
    if (college) {
      setValue("collegeId", college.id, { shouldValidate: true });
    }
    setValue("branch", "CSE", { shouldValidate: true });
    setValue("academicYear", "4th Year", { shouldValidate: true });
    setValue("graduationYear", 2027);
    setValue("privacyAcknowledged", true, { shouldValidate: true });
    toast.info("Filled fictional student details for testing.");
  };

  const onSubmit = async (values: PublicRegistrationPayload) => {
    setServerError(null);
    try {
      const res = await fetch("/api/public/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          trackingCode,
          utmMetadata,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        registration?: RegistrationSuccessData;
      };

      if (!res.ok || !data.ok || !data.registration) {
        const msg = data.message ?? "Registration could not be completed.";
        setServerError(msg);
        toast.error(msg);
        return;
      }

      setSuccessData(data.registration);
      toast.success(data.registration.confirmationQueued
        ? "Demo registration recorded. Confirmation queued for the test inbox."
        : "Demonstration registration recorded!");
      if (values.authorizeDemoConfirmation && !data.registration.confirmationQueued) {
        toast.warning("The test confirmation could not be queued. Use a new fictional registration to try again.");
      }
    } catch {
      setServerError("Network error while submitting registration.");
    }
  };

  if (campaignStatus !== "active") {
    return (
      <Card className="border-amber-200 bg-amber-50/70">
        <CardHeader>
          <CardTitle className="text-base">
            Registrations Currently Closed
          </CardTitle>
          <CardDescription className="text-amber-800">
            Campaign status is currently{" "}
            <strong className="uppercase">{campaignStatus}</strong>. New public
            registrations are accepted only when a campaign is active.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (successData) {
    const origin =
      typeof window !== "undefined" ? window.location.origin : appUrl;
    const referralUrl =
      successData.referralUrl ||
      `${origin}/workshops/${successData.campaignSlug}?code=${successData.referralCode}`;
    const whatsappMessage = `I tested registration for "${successData.campaignName}" (Campus Growth Engine Prototype). Try registering via this referral link: ${referralUrl}`;
    const whatsappHref = buildWhatsAppShareUrl(whatsappMessage);

    const copyLink = async () => {
      try {
        await navigator.clipboard.writeText(referralUrl);
        setCopied(true);
        toast.success("Referral link copied!");
        setTimeout(() => setCopied(false), 2000);
      } catch {
        toast.error("Copy failed — select the link manually.");
      }
    };

    return (
      <Card className="border-emerald-200 shadow-sm">
        <CardHeader>
          <div className="flex items-center gap-2 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
            <CardTitle className="text-base text-emerald-900">
              You&apos;re registered!
            </CardTitle>
          </div>
          <CardDescription className="text-slate-600">
            Invite your classmates and learn AI together.
            {successData.demoIsolated &&
              " (Recorded inside your isolated demo session.)"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <div>
              <span className="text-slate-500">Workshop:</span>{" "}
              <strong className="text-slate-900">
                {successData.campaignName}
              </strong>
            </div>
            <div>
              <span className="text-slate-500">Workshop Date:</span>{" "}
              <strong className="text-slate-900">
                {formatShortDate(successData.workshopAt)}
              </strong>
            </div>
            <div>
              <span className="text-slate-500">Attribution Source:</span>{" "}
              <span className="font-mono font-semibold text-blue-700">
                {successData.source}
              </span>
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-900">
              <Share2 className="h-3.5 w-3.5" />
              Your Personal Referral Link
            </div>
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={referralUrl}
                aria-label="Personal referral link"
                className="bg-white font-mono text-xs"
              />
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={copyLink}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied" : "Copy"}
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Share on WhatsApp
              </a>
              <Link
                href={`/workshops/${successData.campaignSlug}/referral/${successData.referralAccessToken}`}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Referral Status
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href="/demo"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              View Live Update in /demo
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSuccessData(null)}
            >
              Test Another Signup
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base">
              Register for Free Workshop
            </CardTitle>
            <CardDescription>
              Final-year B.Tech &amp; B.E. students · Date:{" "}
              {formatShortDate(workshopAt)}.
              {trackingCode ? (
                <span className="ml-1 font-mono text-[11px] text-blue-600">
                  (Code: {trackingCode})
                </span>
              ) : null}
            </CardDescription>
          </div>

          {campaignMode === "demo" && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={fillFictionalStudent}
            >
              <Sparkles className="h-3.5 w-3.5 text-blue-600" />
              Fill Test Student
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={handleSubmit(onSubmit)}
          onFocus={recordFormStart}
          className="space-y-3.5"
          noValidate
        >
          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {serverError}
            </div>
          )}

          <div className="space-y-1">
            <Label htmlFor="reg-name">Full Name (Fictional for Demo) *</Label>
            <Input
              id="reg-name"
              placeholder="e.g. Ananya Reddy"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-[11px] text-red-600">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="reg-email">Email Address *</Label>
            <Input
              id="reg-email"
              type="email"
              placeholder="fictional.student@example.com"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-[11px] text-red-600">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1">
            <Label htmlFor="reg-college">College *</Label>
            <SelectField id="reg-college" {...register("collegeId")}>
              <option value="">Select your college</option>
              {colleges.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.name} ({col.city})
                </option>
              ))}
            </SelectField>
            {errors.collegeId && (
              <p className="text-[11px] text-red-600">
                {errors.collegeId.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="reg-branch">Engineering Branch *</Label>
              <SelectField id="reg-branch" {...register("branch")}>
                <option value="">Select branch</option>
                <option value="CSE">CSE</option>
                <option value="CSE (AI & ML)">CSE (AI &amp; ML)</option>
                <option value="Information Technology">
                  Information Technology
                </option>
                <option value="Data Science">Data Science</option>
                <option value="ECE">ECE</option>
                <option value="EEE">EEE</option>
                <option value="Mechanical">Mechanical</option>
              </SelectField>
              {errors.branch && (
                <p className="text-[11px] text-red-600">
                  {errors.branch.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="reg-year">Current Academic Year *</Label>
              <SelectField id="reg-year" {...register("academicYear")}>
                <option value="4th Year">4th Year (Final Year)</option>
                <option value="Final Year">Final Year B.E. / B.Tech</option>
                <option value="3rd Year">3rd Year</option>
                <option value="2nd Year">2nd Year</option>
                <option value="1st Year">1st Year</option>
              </SelectField>
              {errors.academicYear && (
                <p className="text-[11px] text-red-600">
                  {errors.academicYear.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="reg-grad">Graduation Year (Optional)</Label>
              <Input
                id="reg-grad"
                type="number"
                placeholder="2027"
                {...register("graduationYear", { valueAsNumber: true })}
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="reg-roll">Roll Number (Optional)</Label>
              <Input
                id="reg-roll"
                placeholder="e.g. 22HYD001"
                {...register("rollNumber")}
              />
            </div>
          </div>

          <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs">
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                {...register("privacyAcknowledged")}
              />
              <span className="text-slate-700">
                I acknowledge the privacy notice and understand this is a{" "}
                <strong>{campaignName}</strong> assessment demonstration. *
              </span>
            </label>
            {errors.privacyAcknowledged && (
              <p className="text-[11px] text-red-600">
                {errors.privacyAcknowledged.message}
              </p>
            )}

            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                {...register("workshopCommunicationPermission")}
              />
              <span className="text-slate-700">
                Receive workshop schedule &amp; joining link reminders for this
                session.
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                {...register("marketingPermission")}
              />
              <span className="text-slate-600">
                (Optional) Receive future workshop &amp; learning updates. Not
                required to register.
              </span>
            </label>
          </div>

          {canAuthorizeDemoConfirmation && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" {...register("authorizeDemoConfirmation")} />
              Send this demo confirmation to the configured test inbox
            </label>
          )}
          <Button type="submit" className="w-full" size="lg" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Registering...
              </>
            ) : (
              "Complete Free Registration"
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
