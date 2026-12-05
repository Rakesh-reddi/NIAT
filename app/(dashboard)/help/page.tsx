import Link from "next/link";
import { BookOpen, FileCode2, ShieldCheck, Workflow } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function HelpDocumentationPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Help &amp; Beginner Setup Guide
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Quick reference for running the NxtWave Growth Intern Challenge
          prototype locally, configuring Supabase &amp; n8n, and delivering the
          live demo.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileCode2 className="h-4 w-4 text-blue-600" />
              1. Architecture Overview
            </CardTitle>
            <CardDescription>
              Decoupled acquisition + asynchronous outbox
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <p>
              <strong>Flow:</strong> Public Landing Page (
              <code>/workshops/ai-project-60</code>) →{" "}
              <code>POST /api/public/register</code> → Atomic PostgreSQL
              transaction (Student + Registration + Referral Link +{" "}
              <code>automation_outbox</code>) → n8n worker claims event →
              Gmail Draft.
            </p>
            <p>
              If n8n is offline, student registration still succeeds immediately
              and pending events remain safely queued in{" "}
              <code>automation_outbox</code>.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Workflow className="h-4 w-4 text-blue-600" />
              2. Connecting n8n &amp; Gmail
            </CardTitle>
            <CardDescription>
              Import the 7 JSON files from /n8n/workflows/
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            <p>
              1. Generate a 32-character secret and put it in{" "}
              <code>N8N_INTERNAL_SECRET</code> inside <code>.env.local</code>.
            </p>
            <p>
              2. Import <code>01-registration-confirmation.json</code> through{" "}
              <code>07-sheets-sync.json</code> into n8n Cloud or Docker n8n.
            </p>
            <p>
              3. Connect your Gmail OAuth2 credential in n8n and keep{" "}
              <code>EMAIL_DELIVERY_MODE=draft</code> so outreach creates safe
              drafts first.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-600" />
              3. Roll-Number CSV Format
            </CardTitle>
            <CardDescription>
              Authorized matching without email guessing
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
            <p>Upload a CSV with exact column headers:</p>
            <pre className="rounded bg-slate-100 p-2 font-mono text-[11px] dark:bg-slate-950">
              college_id,roll_number,campaign_id{"\n"}
              COL-HYD-01,22HYD361,AI60-001
            </pre>
            <p>
              Only final-year students with{" "}
              <code>marketing_permission = true</code> and{" "}
              <code>do_not_contact = false</code> become eligible for approval.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-blue-600" />
              4. Demonstration Quick Links
            </CardTitle>
            <CardDescription>
              Jump directly to key challenge steps
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 text-xs">
            <Link href="/dashboard" className="text-blue-600 hover:underline">
              → Executive Overview (500 target, ₹2,000 budget, 347 demo regs)
            </Link>
            <Link href="/partners" className="text-blue-600 hover:underline">
              → Campus Partners &amp; Tracking Codes (CAMP-7KD29)
            </Link>
            <Link
              href="/workshops/ai-project-60?code=CAMP-7KD29"
              target="_blank"
              className="text-blue-600 hover:underline"
            >
              → Public Workshop Page with Campus Attribution
            </Link>
            <Link href="/outreach" className="text-blue-600 hover:underline">
              → Roll-Number CSV Matcher &amp; Approval Queue
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
