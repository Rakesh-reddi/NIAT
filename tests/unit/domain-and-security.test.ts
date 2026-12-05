import { describe, expect, it } from "vitest";
import {
  buildAggregateOnlyPayload,
  generateDeterministicAnalystReport,
} from "@/features/ai-analyst/analyzer";
import { computeCampaignAnalytics } from "@/features/analytics/metrics";
import {
  buildScenarioComparison,
  calculateGrowthProjection,
  DEFAULT_PLANNER_INPUTS,
} from "@/features/growth-planner/model";
import { parseAndMatchOutreachCsv } from "@/features/outreach/csv-matcher";
import { publicRegistrationSchema } from "@/features/registrations/validation";
import { verifyInternalAutomationRequest } from "@/lib/automation/auth";
import { resolvePublicAppUrl, validateEnv } from "@/lib/env";
import { buildDemoDataset } from "@/lib/seed/demo-dataset";
import { sanitizeCsvCell } from "@/lib/security/csv";
import { renderSafeEmailHtmlPreview } from "@/lib/security/templates";
import { formatINRFromPaise } from "@/lib/utils/format";

describe("Domain, Security & Analytics Calculations", () => {
  it("20. calculates exact demo dashboard metrics from seeded dataset", () => {
    const data = buildDemoDataset();
    const analytics = computeCampaignAnalytics(
      {
        campaign: data.campaigns[0],
        registrations: data.registrations,
        expenses: data.expenses,
        partners: data.campus_partners,
        campaignPartners: data.campaign_partners,
        colleges: data.colleges,
        analyticsEvents: data.analytics_events,
        attendance: [],
      },
      { referenceNow: new Date("2026-12-05T12:00:00.000Z") }
    );

    expect(analytics.totalRegistrations).toBe(347);
    expect(analytics.campusRegistrations).toBe(207);
    expect(analytics.referralRegistrations).toBe(108);
    expect(analytics.emailRegistrations).toBe(32);
    expect(analytics.targetRegistrations).toBe(500);
    expect(analytics.targetAchievementPct).toBe(69.4);
    expect(analytics.remainingRegistrations).toBe(153);
    expect(analytics.totalExpenditurePaise).toBe(110_000);
    expect(analytics.remainingBudgetPaise).toBe(90_000);
    expect(analytics.blendedCprPaise).toBe(317); // ₹3.17
    expect(formatINRFromPaise(analytics.blendedCprPaise!, { decimals: 2 })).toBe(
      "₹3.17"
    );
    expect(analytics.attendanceRatePct).toBeNull();
  });

  it("21. computes Growth Planner default scenario (300 + 50 + 151 = 501) and budget scenarios", () => {
    const out = calculateGrowthProjection(DEFAULT_PLANNER_INPUTS);
    expect(out.campusRegistrations).toBe(300);
    expect(out.emailRegistrations).toBe(50);
    expect(out.initialRegistrations).toBe(350);
    expect(out.referralRegistrations).toBe(151);
    expect(out.projectedTotalRegistrations).toBe(501);
    expect(out.totalAllocatedBudgetRupees).toBe(2000);
    expect(out.projectedCprRupees).toBeCloseTo(3.99, 2);

    const scenarios = buildScenarioComparison(DEFAULT_PLANNER_INPUTS);
    expect(scenarios.conservative.projection.projectedTotalRegistrations).toBeLessThan(
      scenarios.base.projection.projectedTotalRegistrations
    );
    expect(scenarios.optimistic.projection.projectedTotalRegistrations).toBeGreaterThan(
      scenarios.base.projection.projectedTotalRegistrations
    );
  });

  it("2 & 3. validates email format and rejects non-final-year students", () => {
    const badEmail = publicRegistrationSchema.safeParse({
      campaignSlug: "ai-project-60",
      name: "Test Student",
      email: "not-an-email",
      collegeId: "00000000-0000-4000-8010-000000000001",
      branch: "CSE",
      academicYear: "4th Year",
      privacyAcknowledged: true,
    });
    expect(badEmail.success).toBe(false);

    const ineligibleYear = publicRegistrationSchema.safeParse({
      campaignSlug: "ai-project-60",
      name: "Second Year Student",
      email: "second@example.com",
      collegeId: "00000000-0000-4000-8010-000000000001",
      branch: "CSE",
      academicYear: "2nd Year",
      privacyAcknowledged: true,
    });
    expect(ineligibleYear.success).toBe(false);
  });

  it("12, 13, 14 & 15. CSV outreach matcher enforces roll matching, duplicates, eligibility & marketing permission", () => {
    const data = buildDemoDataset();
    // student[360] = 22HYD361 (idx 360 % 15 = 0 -> COL-HYD-01, perm true? 360 % 5 === 0 -> true!)
    // student[410] = do_not_contact = true (COL-NLR-10, 22NLR411)
    // student[430] = 3rd Year ineligible (COL-GNT-06? 430 % 15 = 10 -> COL-NZB-11, 22NZB431)
    const eligibleStudent = data.students[360];
    const dncStudent = data.students[410];
    const ineligibleStudent = data.students[430];
    const alreadyQueuedStudent = data.students[350]; // in data.outreach_queue!

    const colCode = (id: string) =>
      data.colleges.find((c) => c.id === id)?.short_code ?? id;

    const csv = [
      "college_id,roll_number,campaign_id",
      `${colCode(eligibleStudent.college_id)}, ${eligibleStudent.roll_number!.toLowerCase()}, AI60-001`,
      `${colCode(eligibleStudent.college_id)}, ${eligibleStudent.roll_number!}, AI60-001`, // duplicate in CSV
      `${colCode(alreadyQueuedStudent.college_id)}, ${alreadyQueuedStudent.roll_number!}, AI60-001`, // duplicate in queue
      `${colCode(dncStudent.college_id)}, ${dncStudent.roll_number!}, AI60-001`, // without permission / DNC
      `${colCode(ineligibleStudent.college_id)}, ${ineligibleStudent.roll_number!}, AI60-001`, // 3rd year
      `COL-HYD-01, UNKNOWN999, AI60-001`, // unmatched
    ].join("\n");

    const res = parseAndMatchOutreachCsv({
      csvContent: csv,
      colleges: data.colleges,
      students: data.students,
      campaigns: data.campaigns,
      existingOutreach: data.outreach_queue,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.summary.totalUploaded).toBe(6);
      expect(res.summary.eligibleForApproval).toBe(1);
      expect(res.summary.duplicate).toBe(2);
      expect(res.summary.withoutPermission).toBe(1);
      expect(res.summary.ineligible).toBe(1);
      expect(res.summary.unmatched).toBe(1);
    }
  });

  it("22. validates environment configuration accurately", () => {
    const missing = validateEnv({
      DEMO_MODE: "true",
      LOCAL_SANDBOX_MODE: "false",
    });
    expect(missing.valid).toBe(false);
    expect(missing.mode).toBe("unconfigured");
    expect(missing.errors.length).toBeGreaterThanOrEqual(3);

    const sandboxValid = validateEnv({
      DEMO_MODE: "true",
      LOCAL_SANDBOX_MODE: "true",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    });
    expect(sandboxValid.valid).toBe(true);
    expect(sandboxValid.mode).toBe("local_sandbox");
  });

  it("23. rejects invalid internal n8n automation secrets using constant-time check", () => {
    const configured = "super-secret-n8n-token-123456";
    const missingHeader = verifyInternalAutomationRequest(new Headers(), configured);
    expect(missingHeader.ok).toBe(false);

    const wrongHeader = verifyInternalAutomationRequest(
      new Headers({ "x-cge-internal-secret": "wrong-secret" }),
      configured
    );
    expect(wrongHeader.ok).toBe(false);

    const goodHeader = verifyInternalAutomationRequest(
      new Headers({ "x-cge-internal-secret": configured }),
      configured
    );
    expect(goodHeader.ok).toBe(true);
  });

  it("prevents CSV formula injection and XSS in email HTML previews", () => {
    expect(sanitizeCsvCell("=CMD('calc')")).toBe(`"'=CMD('calc')"`);
    expect(sanitizeCsvCell("+SUM(A1)")).toBe(`"'+SUM(A1)"`);
    expect(sanitizeCsvCell("-1+1")).toBe(`"'-1+1"`);
    expect(sanitizeCsvCell("@SUM")).toBe(`"'@SUM"`);

    const html = renderSafeEmailHtmlPreview("Hello {{student_name}}", {
      student_name: "<script>alert(1)</script>",
    });
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("AI analyst strips PII and produces rule-based report when Gemini key absent", () => {
    const data = buildDemoDataset();
    const analytics = computeCampaignAnalytics({
      campaign: data.campaigns[0],
      registrations: data.registrations,
      expenses: data.expenses,
      partners: data.campus_partners,
      campaignPartners: data.campaign_partners,
      colleges: data.colleges,
      analyticsEvents: data.analytics_events,
      attendance: [],
    });

    const payload = buildAggregateOnlyPayload(analytics);
    const json = JSON.stringify(payload);
    expect(json).not.toContain("@example.com");
    expect(json).not.toContain("22HYD");

    const report = generateDeterministicAnalystReport(analytics);
    expect(report.engine).toBe("rule_based");
    expect(report.prioritizedActions).toHaveLength(3);
    const actionSpend = report.prioritizedActions.reduce(
      (s, a) => s + a.estimatedBudgetRupees,
      0
    );
    expect(actionSpend).toBeLessThanOrEqual(
      analytics.remainingBudgetPaise / 100
    );
  });

  it("22b. supports SUPABASE_SECRET_KEY, blocks LOCAL_SANDBOX_MODE on Vercel, and resolves Vercel domain", () => {
    const modernCloud = validateEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://demo-project.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_1234567890abcdef",
      SUPABASE_SECRET_KEY: "sb_secret_1234567890abcdef",
      LOCAL_SANDBOX_MODE: "false",
      DEMO_MODE: "true",
      PUBLIC_DEMO_ENABLED: "true",
      VERCEL: "1",
    });
    expect(modernCloud.valid).toBe(true);
    expect(modernCloud.mode).toBe("supabase");
    expect(modernCloud.database.keyFormat).toBe("secret_key");
    expect(modernCloud.emailDeliveryMode).toBe("disabled");

    const legacyCloud = validateEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://demo-project.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9_pub",
      SUPABASE_SERVICE_ROLE_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9_srv",
      LOCAL_SANDBOX_MODE: "false",
    });
    expect(legacyCloud.valid).toBe(true);
    expect(legacyCloud.database.keyFormat).toBe("service_role_key");

    const blockedVercelSandbox = validateEnv({
      LOCAL_SANDBOX_MODE: "true",
      VERCEL: "1",
      VERCEL_ENV: "production",
    });
    expect(blockedVercelSandbox.valid).toBe(false);
    expect(blockedVercelSandbox.mode).toBe("unconfigured");
    expect(
      blockedVercelSandbox.errors.some((e) =>
        e.includes("LOCAL_SANDBOX_MODE=true is disallowed in hosted Vercel deployments")
      )
    ).toBe(true);

    const resolvedUrl = resolvePublicAppUrl(
      new Headers({
        "x-forwarded-host": "campus-growth-prototype.vercel.app",
        "x-forwarded-proto": "https",
      })
    );
    expect(resolvedUrl).toBe("https://campus-growth-prototype.vercel.app");
  });
});
