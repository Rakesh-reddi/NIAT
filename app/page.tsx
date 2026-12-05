import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  FlaskConical,
  GraduationCap,
  Handshake,
  IndianRupee,
  Layers,
  MailCheck,
  Share2,
  ShieldCheck,
  Target,
  Users,
  Workflow,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight">
                Campus Growth Engine
              </div>
              <div className="text-[11px] text-slate-500">
                Acquire. Engage. Convert. Scale.
              </div>
            </div>
          </div>

          <nav className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/workshops/ai-project-60"
              className="hidden rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 sm:inline-flex dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-900"
            >
              Test Registration
            </Link>
            <Link
              href="/demo"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Explore Live Demo
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-900"
            >
              Admin Login
            </Link>
          </nav>
        </div>
      </header>

      <main>
        {/* 1. Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/30">
          <div
            className="pointer-events-none absolute inset-0 opacity-40 dark:opacity-15"
            style={{
              backgroundImage:
                "radial-gradient(#cbd5e1 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />
          <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-22">
            <div className="max-w-3xl space-y-6">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="amber">
                  NxtWave Growth Intern Assessment Prototype
                </Badge>
                <Badge variant="blue">
                  Cloud PostgreSQL · Isolated Reviewer Demo
                </Badge>
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl dark:text-white">
                A smarter way to acquire, engage and convert students.
              </h1>

              <p className="text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
                Campus Growth Engine is a growth operating system combining
                campus marketing, CRM, referral acquisition, intelligent
                automation and real-time campaign analytics.
              </p>

              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/demo"
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-700"
                >
                  Explore Live Demo
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/workshops/ai-project-60"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  Test Student Registration
                </Link>
                <a
                  href="#growth-strategy"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100/80 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-200/70 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200"
                >
                  View Growth Strategy
                </a>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white"
                >
                  Admin Login
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Campaign Objective */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <Badge variant="neutral">Assessment Campaign Simulation</Badge>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                Build Your First AI Project in 60 Minutes
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Built to model a 7-day student acquisition sprint targeting
                final-year B.Tech / B.E. students across Telangana and Andhra
                Pradesh.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Target,
                label: "Registration Target",
                value: "500 Students",
                note: "Final-year engineering cohort",
              },
              {
                icon: IndianRupee,
                label: "Maximum Campaign Budget",
                value: "₹2,000",
                note: "Tracked in integer paise",
              },
              {
                icon: BarChart3,
                label: "Target Blended CPR",
                value: "≤ ₹4.00",
                note: "Demo baseline: ₹3.17 CPR",
              },
              {
                icon: Layers,
                label: "Campaign Duration",
                value: "7 Days",
                note: "Reusable for future workshops",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-slate-500">
                      {item.label}
                    </span>
                    <Icon className="h-4 w-4 text-blue-600" />
                  </div>
                  <div className="mt-2 text-2xl font-bold tabular-nums">
                    {item.value}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">{item.note}</div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. Product Features */}
        <section className="border-y border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/30">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-tight">
              Integrated Growth Operating System
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Every module is connected around a central PostgreSQL schema so
              attribution, consent, and cost efficiency stay auditable.
            </p>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: Handshake,
                  title: "Campus Partner & College CRM",
                  desc: "Track 15+ college communities and 20 campus partners with Kanban stages, targets, and unique tracking URLs like CAMP-7KD29.",
                },
                {
                  icon: Share2,
                  title: "Viral Student Referral Loop",
                  desc: "Every registration generates a cryptographic REF-* link and encoded WhatsApp share URL while blocking duplicates and self-referrals.",
                },
                {
                  icon: MailCheck,
                  title: "Permission-Safe Roll-Number Outreach",
                  desc: "Upload college_id + roll_number + campaign_id CSVs to match authorized opted-in CRM records without guessing emails.",
                },
                {
                  icon: Workflow,
                  title: "Transactional n8n Outbox",
                  desc: "Outbox events persist atomically in PostgreSQL; n8n claims events via authenticated HTTP endpoints so outages never block signups.",
                },
                {
                  icon: FlaskConical,
                  title: "Experimentation & Growth Planner",
                  desc: "Compare conservative, base, and optimistic scenarios alongside tracked A/B messaging variants without premature winner calls.",
                },
                {
                  icon: Cpu,
                  title: "Privacy-Safe AI & Rule Analyst",
                  desc: "Evaluates strictly aggregate metrics (zero student PII) with optional Gemini API synthesis and deterministic rule-based fallback.",
                },
              ].map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="text-sm font-semibold">{feat.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {feat.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4 & 5. End-to-End Growth Workflow & Interactive Product Demo */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-7">
              <Badge variant="blue">End-to-End Architecture</Badge>
              <h2 className="text-2xl font-semibold tracking-tight">
                How the Student Acquisition Funnel Operates
              </h2>
              <ol className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                {[
                  "Campus clubs & ambassadors share tracked URLs (?code=CAMP-7KD29) or approved roll-number email invitations.",
                  "Students submit the mobile-first workshop form (/workshops/ai-project-60) with separate workshop vs promotional consent.",
                  "Next.js invokes an atomic PostgreSQL transaction: validates eligibility, blocks duplicates & self-referrals, and writes an outbox event.",
                  "Confirmation card issues a personalized referral URL + WhatsApp share button so classmates invite peers.",
                  "Hosted n8n claims queued outbox items via authenticated APIs to draft Gmail updates without risking signup downtime.",
                ].map((step, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
                      {i + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <Badge variant="green">No Login Required for Reviewers</Badge>
              <h3 className="mt-3 text-lg font-semibold">
                Test the Interactive Reviewer Demo
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Explore the live 347-registration simulated baseline, register
                a fictional student (`347 → 348`), test referral attribution
                (`348 → 349`), and run the roll-number CSV matcher inside your
                own isolated demo session.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Protected baseline dataset — each reviewer gets isolated storage
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Zero external emails sent from anonymous demo sessions
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                  Reset your session anytime back to 347 baseline
                </li>
              </ul>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link
                  href="/demo"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Open /demo Workspace
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/workshops/ai-project-60"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  Open Registration Form
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Acquisition Strategy (Projections Clearly Labelled) */}
        <section
          id="growth-strategy"
          className="border-t border-slate-200 bg-slate-50/60 dark:border-slate-800 dark:bg-slate-900/30"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="amber">Planning Projections (Assumptions)</Badge>
            </div>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">
              ₹2,000 Acquisition Strategy &amp; Funnel Math
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Projected channel mix to hit 500 registrations within ₹2,000. All
              planner figures below represent unvalidated planning assumptions.
            </p>

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-blue-600">
                    Campus Communities
                  </span>
                  <Users className="h-4 w-4 text-slate-400" />
                </div>
                <div className="mt-2 text-2xl font-bold tabular-nums">
                  ~300 Projected
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  15 college communities × 200 eligible students × 10%
                  conversion. Planned allocation: ₹800.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-blue-600">
                    Authorized Email Outreach
                  </span>
                  <MailCheck className="h-4 w-4 text-slate-400" />
                </div>
                <div className="mt-2 text-2xl font-bold tabular-nums">
                  ~50 Projected
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  500 opted-in roll-number matched recipients × 10% conversion.
                  Creative testing &amp; contingency: ₹500.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-blue-600">
                    Student Referrals
                  </span>
                  <Share2 className="h-4 w-4 text-slate-400" />
                </div>
                <div className="mt-2 text-2xl font-bold tabular-nums">
                  ~151 Projected
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  350 initial registrants × 30% sharing × 8 peers × 18%
                  conversion. Planned allocation: ₹700.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Technology Stack */}
        <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Database className="h-4 w-4 text-blue-600" />
            Production Technology Stack
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Next.js App Router", "TypeScript strict + Tailwind CSS + Recharts + Zod"],
              ["Supabase Cloud", "PostgreSQL, SSR Auth, Row Level Security & RPCs"],
              ["n8n Cloud Automation", "7 outbox workflows with Gmail Draft safety"],
              ["Vercel Hosting", "Edge security headers & serverless API routes"],
            ].map(([title, desc]) => (
              <div
                key={title}
                className="rounded-xl border border-slate-200 p-4 dark:border-slate-800"
              >
                <div className="text-sm font-semibold">{title}</div>
                <div className="mt-1 text-xs text-slate-500">{desc}</div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* 8. Assessment Prototype Disclaimer Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-8 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:text-slate-400">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
            <span>
              This is an independent working prototype developed for the NxtWave
              Growth Intern assessment. Campaign performance data is simulated,
              and this is not an official NxtWave product.
            </span>
          </div>
          <div className="flex shrink-0 gap-4">
            <Link href="/demo" className="font-medium text-blue-600 hover:underline">
              Live Demo
            </Link>
            <Link href="/login" className="font-medium text-blue-600 hover:underline">
              Admin Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
