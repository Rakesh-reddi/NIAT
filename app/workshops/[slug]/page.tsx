import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Code2,
  Cpu,
  GraduationCap,
  Layers,
  ShieldCheck,
  Sparkles,
  Terminal,
} from "lucide-react";
import { WorkshopRegistrationForm } from "@/components/forms/workshop-registration-form";
import { Badge } from "@/components/ui/badge";
import { getAuthenticatedActor } from "@/lib/auth/session";
import { getConfirmationInbox } from "@/lib/automation/demo-confirmation";
import { getDataStore } from "@/lib/db";
import { resolvePublicAppUrl, validateEnv } from "@/lib/env";
import { formatShortDate } from "@/lib/utils/format";

export default async function PublicWorkshopPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const env = validateEnv();

  if (!env.valid) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 text-sm text-amber-900">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-5 w-5" />
            Cloud Database Configuration Required
          </div>
          <p className="mt-2 text-xs leading-relaxed">
            Configure your Supabase cloud environment variables (
            <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
            <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, and{" "}
            <code>SUPABASE_SECRET_KEY</code>) and apply migrations + seed SQL
            to load live campaign registration data.
          </p>
          <div className="mt-4 flex gap-3 text-xs">
            <Link href="/" className="font-medium text-blue-700 underline">
              Return to Homepage
            </Link>
            <Link href="/login" className="font-medium text-blue-700 underline">
              Admin Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const reqHeaders = await headers();
  const appUrl = resolvePublicAppUrl(reqHeaders);
  const store = getDataStore();
  const [campaign, colleges] = await Promise.all([
    store.getCampaignBySlug(slug),
    store.listColleges(),
  ]);

  if (!campaign || !["active", "paused", "completed"].includes(campaign.status)) {
    notFound();
  }

  const canAuthorizeDemoConfirmation = campaign.mode === "demo" && env.demoMode && env.publicDemoEnabled &&
    Boolean(getConfirmationInbox()) && (await getAuthenticatedActor())?.role === "admin";

  const trackingCode =
    typeof query.code === "string" ? query.code.trim() : null;

  const utmMetadata: Record<string, string> = {};
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content"]) {
    const val = query[key];
    if (typeof val === "string" && val.trim()) {
      utmMetadata[key] = val.trim().slice(0, 100);
    }
  }

  const heroHeadline =
    campaign.settings?.hero_headline ||
    "Don't Just Learn About AI. Start Building With It.";
  const heroSubheadline = campaign.settings?.hero_subheadline || campaign.name;
  const valueProp =
    campaign.settings?.value_proposition ||
    "A free online workshop designed for final-year engineering students interested in developing practical AI skills.";
  const geography =
    campaign.settings?.target_geography || "Telangana and Andhra Pradesh";
  const eligibility =
    campaign.settings?.audience_eligibility ||
    "Final-year B.Tech and B.E. students";

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* 1. Header & Campaign Identity */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white">
                <GraduationCap className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold tracking-tight">
                  Campus Growth Engine
                </div>
                <div className="text-[11px] text-slate-500">
                  Assessment Prototype · {campaign.code}
                </div>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/demo"
              className="hidden rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex"
            >
              Interactive Demo
            </Link>
            <a
              href="#register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Test Registration
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* Assessment Demonstration Notice */}
      {campaign.mode === "demo" && (
        <div className="border-b border-amber-200 bg-amber-50/90 px-4 py-2 text-center text-xs text-amber-900">
          <strong>Assessment Demonstration:</strong> Please use fictional
          student details (e.g., <code>@example.com</code>). Submitting this form
          records an isolated demo registration and does not enroll you in an
          official NxtWave workshop.
        </div>
      )}

      {/* 2. Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200 bg-slate-50/70">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(#cbd5e1 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-start lg:py-20">
          <div className="space-y-6 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">Free 60-Minute Hands-On Workshop</Badge>
              <Badge variant="neutral">{eligibility}</Badge>
              <Badge variant="neutral">{geography}</Badge>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl">
              {heroHeadline}
            </h1>
            <p className="text-lg font-medium text-blue-700 sm:text-xl">
              {heroSubheadline}
            </p>
            <p className="max-w-2xl text-base leading-relaxed text-slate-600">
              {valueProp}
            </p>

            <div className="grid gap-3 pt-2 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <CalendarClock className="h-4 w-4 text-blue-600" />
                  Workshop Schedule
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900">
                  {formatShortDate(campaign.workshop_at)}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Terminal className="h-4 w-4 text-blue-600" />
                  Session Format
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900">
                  Live Online · 60 Mins
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  <Sparkles className="h-4 w-4 text-blue-600" />
                  Registration Fee
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900">
                  Free (₹0)
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>60-Minute Build Architecture Preview</span>
                <span className="font-mono text-[11px] text-blue-600">
                  Prompt → Tooling → Working Prototype
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-lg bg-slate-50 px-2 py-2.5 font-medium text-slate-700">
                  1. Problem Framing
                </div>
                <div className="rounded-lg bg-blue-50 px-2 py-2.5 font-medium text-blue-700">
                  2. Structured AI API
                </div>
                <div className="rounded-lg bg-emerald-50 px-2 py-2.5 font-medium text-emerald-700">
                  3. Live Project Demo
                </div>
              </div>
            </div>
          </div>

          <div id="register" className="lg:col-span-5">
            <WorkshopRegistrationForm
              canAuthorizeDemoConfirmation={canAuthorizeDemoConfirmation}
              campaignId={campaign.id}
              campaignSlug={campaign.slug}
              campaignName={campaign.name}
              campaignStatus={campaign.status}
              campaignMode={campaign.mode}
              workshopAt={campaign.workshop_at}
              appUrl={appUrl}
              colleges={colleges.map((c) => ({
                id: c.id,
                name: c.name,
                city: c.city,
                state: c.state,
              }))}
              trackingCode={trackingCode}
              utmMetadata={utmMetadata}
            />
          </div>
        </div>
      </section>

      {/* 3 & 4. Value Proposition */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-3">
            <Badge variant="neutral">Why Practical AI Skills Matter</Badge>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
              Move from textbook theory to demonstrable engineering output
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Most engineering graduates read high-level AI concepts without
              shipping a working application. Building even one clean, scoped
              project helps you understand prompts, structured outputs, error
              handling, and trade-offs you can discuss clearly in technical
              interviews.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                icon: Code2,
                title: "Hands-On Implementation",
                desc: "Follow along step-by-step from an empty folder to a functioning AI utility.",
              },
              {
                icon: Layers,
                title: "Clean Architecture",
                desc: "Understand API calls, input validation, and output parsing without buzzwords.",
              },
              {
                icon: Cpu,
                title: "Built for Final-Year Peers",
                desc: "Scoped specifically to bridge B.Tech/B.E. coursework and real project design.",
              },
              {
                icon: CheckCircle2,
                title: "Share & Learn Together",
                desc: "After registering, invite classmates using your personal referral link.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <Icon className="h-4 w-4 text-blue-600" />
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5 & 6. Learning Experience & FAQs */}
      <section className="border-y border-slate-200 bg-slate-50/70">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-2">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-slate-950">
                Expected 60-Minute Learning Experience
              </h2>
              <ol className="mt-5 space-y-3 text-sm text-slate-700">
                <li className="rounded-lg border border-slate-200 bg-white p-3.5">
                  <span className="font-mono text-xs font-semibold text-blue-600">
                    00–15 MIN
                  </span>
                  <div className="mt-0.5 font-medium">
                    Scoping a real AI mini-project &amp; workflow architecture
                  </div>
                </li>
                <li className="rounded-lg border border-slate-200 bg-white p-3.5">
                  <span className="font-mono text-xs font-semibold text-blue-600">
                    15–45 MIN
                  </span>
                  <div className="mt-0.5 font-medium">
                    Guided build: structured prompts, validation &amp; interactive UI
                  </div>
                </li>
                <li className="rounded-lg border border-slate-200 bg-white p-3.5">
                  <span className="font-mono text-xs font-semibold text-blue-600">
                    45–60 MIN
                  </span>
                  <div className="mt-0.5 font-medium">
                    Testing edge cases, extending the project &amp; live Q&amp;A
                  </div>
                </li>
              </ol>
            </div>

            <div className="space-y-3">
              <h2 className="text-xl font-semibold tracking-tight text-slate-950">
                Frequently Asked Questions
              </h2>
              <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs">
                <div className="font-semibold text-slate-900">
                  Is this an official NxtWave registration page?
                </div>
                <p className="mt-1 text-slate-600">
                  No. This page is an assessment prototype demonstrating
                  campaign attribution, duplicate prevention, and referral
                  tracking for the NxtWave Growth Intern Challenge.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs">
                <div className="font-semibold text-slate-900">
                  When is the workshop scheduled?
                </div>
                <p className="mt-1 text-slate-600">
                  Current workshop date status:{" "}
                  <strong>{formatShortDate(campaign.workshop_at)}</strong>. Dates
                  are configurable per campaign rather than hardcoded.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-white py-10">
        <div className="mx-auto max-w-6xl space-y-4 px-4 sm:px-6">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
            <div className="font-semibold text-slate-900">Privacy Notice</div>
            <p className="mt-1">
              In assessment demonstration mode, please submit fictional student
              details (`@example.com`). Workshop logistics consent is stored
              separately from optional future promotional consent.
            </p>
          </div>
          <div className="flex flex-col gap-2 border-t border-slate-200 pt-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-slate-400" />
              <span>
                Assessment Prototype Disclaimer: Developed for the NxtWave
                Growth Intern Challenge simulation. Not an official NxtWave
                product.
              </span>
            </div>
            <div className="flex gap-4">
              <Link href="/demo" className="text-blue-600 hover:underline">
                Hosted Demo
              </Link>
              <Link href="/login" className="text-blue-600 hover:underline">
                Admin Console
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
