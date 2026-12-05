import { POST as runAutomationTest } from "@/app/api/admin/automation/test-run/route";
import { workflowEvidence } from "@/lib/automation/evidence";
import { POST as reserveConfirmation } from "@/app/api/internal/automation/reserve-demo-confirmation/route";
import { POST as completeAutomation } from "@/app/api/internal/automation/complete/route";
import { outboxSummary } from "@/lib/automation/evidence";
import { POST as claimAutomation } from "@/app/api/internal/automation/claim/route";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as getAmbassadorSummary } from "@/app/api/ambassador/summary/route";
import { GET as getStudents } from "@/app/api/admin/students/route";
import { GET as getPublicCampaign } from "@/app/api/public/campaigns/[slug]/route";
import { POST as postRegister } from "@/app/api/public/register/route";
import {
  LOCAL_SANDBOX_ACCOUNTS,
  SANDBOX_COOKIE_NAME,
  signSandboxSessionToken,
} from "@/lib/auth/session";
import { LocalSandboxStore } from "@/lib/db/local-store";
import {
  generatePrivateAccessToken,
  generateReferralCode,
} from "@/lib/security/crypto";
import { resetRateLimitsForTests } from "@/lib/security/rate-limit";
import { getPublicDemoSnapshot } from "@/lib/demo/snapshot";

const mockCookieMap = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = mockCookieMap.get(name);
      return value ? { name, value } : undefined;
    },
    getAll: () =>
      Array.from(mockCookieMap.entries()).map(([name, value]) => ({
        name,
        value,
      })),
    set: () => {},
  }),
}));

let activeStore: LocalSandboxStore;

vi.mock("@/lib/db", () => ({
  getDataStore: () => activeStore,
}));

describe("Integration: Registration, Concurrency, RBAC, Outbox & Expenses", () => {
  beforeEach(() => {
    activeStore = new LocalSandboxStore({ persistToFile: false });
    mockCookieMap.clear();
    resetRateLimitsForTests();
    process.env.DEMO_MODE = "true";
    process.env.LOCAL_SANDBOX_MODE = "true";
    process.env.N8N_INTERNAL_SECRET = "test-internal-secret-1234567890";
    delete process.env.N8N_WEBHOOK_URL;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("keeps draft campaigns private and restricts the reviewer snapshot to the seeded demo", async () => {
    const demo = await activeStore.getCampaignBySlug("ai-project-60");
    if (!demo) throw new Error("The demo fixture is missing.");

    const draft = await activeStore.createCampaign({
      ...demo, code: "QA-DRAFT", slug: "qa-draft", name: "Fictional QA Draft", status: "draft",
    });
    const publicDraft = await getPublicCampaign(new Request("http://localhost"), {
      params: Promise.resolve({ slug: draft.slug }),
    });
    expect(publicDraft.status).toBe(404);

    await activeStore.updateCampaign(demo.id, {
      settings: { ...demo.settings, email_test_recipient: "fixture@example.com" },
    });
    const publicDemo = await getPublicCampaign(new Request("http://localhost"), {
      params: Promise.resolve({ slug: demo.slug }),
    });
    expect(publicDemo.status).toBe(200);
    expect((await publicDemo.json()).campaign.settings).not.toHaveProperty("email_test_recipient");

    const liveCampaign = await activeStore.createCampaign({
      ...demo, code: "QA-LIVE", slug: "qa-live", mode: "live",
    });
    const otherSession = await activeStore.createDemoSession(liveCampaign.id);
    const snapshot = await getPublicDemoSnapshot(activeStore, otherSession.id);
    expect(snapshot?.snapshot.campaign.id).toBe(demo.id);
    expect(snapshot?.session).toBeNull();

    await activeStore.updateCampaign(demo.id, { mode: "live" });
    expect(await getPublicDemoSnapshot(activeStore, null)).toBeNull();
  });

  it("1, 8, 9, 10 & 17. registers final-year student even when n8n is unavailable, attributes campus & referral links, and falls back on invalid codes", async () => {
    // Campus attribution (?code=CAMP-7KD29) via HTTP handler while N8N_WEBHOOK_URL is unset
    const req1 = new NextRequest("http://localhost:3000/api/public/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignSlug: "ai-project-60",
        name: "Kiranmai Rao",
        email: "Kiranmai.Rao@Example.com",
        collegeId: "00000000-0000-4000-8010-000000000001",
        branch: "CSE",
        academicYear: "4th Year",
        graduationYear: 2027,
        privacyAcknowledged: true,
        workshopCommunicationPermission: true,
        marketingPermission: false,
        trackingCode: "CAMP-7KD29",
      }),
    });

    const res1 = await postRegister(req1);
    const body1 = await res1.json();
    expect(res1.status).toBe(201);
    expect(body1.ok).toBe(true);
    expect(body1.registration.source).toBe("campus");
    expect(body1.registration.referralCode).toMatch(/^REF-/);
    expect(body1.automationQueued).toBe(true);
    expect(body1.n8nNotified).toBe(false);

    // Propagate cge_demo_session cookie emitted by res1 into the simulated browser jar
    const demoCookie = res1.cookies.get("cge_demo_session");
    if (demoCookie?.value) {
      mockCookieMap.set("cge_demo_session", demoCookie.value);
    }

    // Student referral attribution using Kiranmai's generated referral code
    const req2 = new NextRequest("http://localhost:3000/api/public/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignSlug: "ai-project-60",
        name: "Sandeep Varma",
        email: "sandeep.varma@example.com",
        collegeId: "00000000-0000-4000-8010-000000000002",
        branch: "ECE",
        academicYear: "Final Year",
        privacyAcknowledged: true,
        trackingCode: body1.registration.referralCode,
      }),
    });

    const res2 = await postRegister(req2);
    const body2 = await res2.json();
    expect(res2.status).toBe(201);
    expect(body2.registration.source).toBe("student_referral");

    // Invalid tracking code falls back cleanly to direct
    const req3 = new NextRequest("http://localhost:3000/api/public/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        campaignSlug: "ai-project-60",
        name: "Deepthi Nair",
        email: "deepthi.nair@example.com",
        collegeId: "00000000-0000-4000-8010-000000000003",
        branch: "IT",
        academicYear: "4th Year",
        privacyAcknowledged: true,
        trackingCode: "NONEXISTENT-CODE-999",
      }),
    });
    const res3 = await postRegister(req3);
    const body3 = await res3.json();
    expect(res3.status).toBe(201);
    expect(body3.registration.source).toBe("direct");
  });

  it("4, 5, 6 & 11. blocks closed campaigns, duplicate registrations, concurrent duplicates, and self-referrals", async () => {
    const snapshot = await activeStore.getCampaignSnapshot();
    const campId = snapshot.campaign!.id;

    // 5 & 6. Concurrent duplicate requests for the same email
    const makePayload = () => ({
      campaignSlug: "ai-project-60",
      name: "Concurrent Tester",
      email: "concurrent@example.com",
      collegeId: "00000000-0000-4000-8010-000000000001",
      branch: "CSE",
      academicYear: "4th Year",
      graduationYear: 2027,
      rollNumber: null,
      marketingPermission: false,
      workshopCommunicationPermission: true,
      trackingCode: null,
      utmMetadata: {},
      referralCode: generateReferralCode(),
      referralAccessToken: generatePrivateAccessToken(),
    });

    const [rA, rB] = await Promise.all([
      activeStore.registerStudent(makePayload()),
      activeStore.registerStudent(makePayload()),
    ]);

    const successes = [rA, rB].filter((r) => r.ok);
    const failures = [rA, rB].filter((r) => !r.ok);
    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);
    if (!failures[0].ok) {
      expect(failures[0].errorCode).toBe("DUPLICATE_REGISTRATION");
    }

    // 11. Self-referral prevention: create a second active campaign where student[0] registers using a link owned by student[0]
    const camp2 = await activeStore.createCampaign({
      code: "AI60-002",
      slug: "ai-project-next",
      name: "AI Project Bootcamp 2",
      description: "Follow-up workshop",
      target_registrations: 100,
      budget_paise: 100_000,
      start_at: new Date().toISOString(),
      end_at: new Date(Date.now() + 86_400_000).toISOString(),
      workshop_at: null,
      workshop_url: null,
      status: "active",
      mode: "demo",
      settings: {},
    });

    const student0 = snapshot.students[0];
    await activeStore.createTrackingLink({
      campaign_id: camp2.id,
      code: "REF-SELF01",
      source: "student_referral",
      medium: "referral",
      content_variant: "test",
      owner_type: "student",
      owner_id: student0.id,
      active: true,
    });

    const selfRefAttempt = await activeStore.registerStudent({
      campaignSlug: camp2.slug,
      name: student0.name,
      email: student0.normalized_email,
      collegeId: student0.college_id,
      branch: student0.branch,
      academicYear: "4th Year",
      graduationYear: 2027,
      rollNumber: student0.roll_number,
      marketingPermission: false,
      workshopCommunicationPermission: true,
      trackingCode: "REF-SELF01",
      utmMetadata: {},
      referralCode: generateReferralCode(),
      referralAccessToken: generatePrivateAccessToken(),
    });

    expect(selfRefAttempt.ok).toBe(false);
    if (!selfRefAttempt.ok) {
      expect(selfRefAttempt.errorCode).toBe("SELF_REFERRAL_BLOCKED");
    }

    // 7. Existing student registers cleanly in another campaign without creating duplicate student row
    const beforeStudents = (await activeStore.getCampaignSnapshot()).students.length;
    const crossCamp = await activeStore.registerStudent({
      campaignSlug: camp2.slug,
      name: student0.name,
      email: student0.normalized_email,
      collegeId: student0.college_id,
      branch: student0.branch,
      academicYear: "4th Year",
      graduationYear: 2027,
      rollNumber: student0.roll_number,
      marketingPermission: false,
      workshopCommunicationPermission: true,
      trackingCode: null,
      utmMetadata: {},
      referralCode: generateReferralCode(),
      referralAccessToken: generatePrivateAccessToken(),
    });
    expect(crossCamp.ok).toBe(true);
    const afterStudents = (await activeStore.getCampaignSnapshot()).students.length;
    expect(afterStudents).toBe(beforeStudents);

    // 4. Closed / paused campaign rejects new registrations
    await activeStore.updateCampaign(campId, { status: "paused" });
    const pausedAttempt = await activeStore.registerStudent({
      campaignSlug: "ai-project-60",
      name: "Late Student",
      email: "late@example.com",
      collegeId: student0.college_id,
      branch: "CSE",
      academicYear: "4th Year",
      graduationYear: 2027,
      rollNumber: null,
      marketingPermission: false,
      workshopCommunicationPermission: true,
      trackingCode: null,
      utmMetadata: {},
      referralCode: generateReferralCode(),
      referralAccessToken: generatePrivateAccessToken(),
    });
    expect(pausedAttempt.ok).toBe(false);
    if (!pausedAttempt.ok) {
      expect(pausedAttempt.errorCode).toBe("CAMPAIGN_CLOSED");
    }
  });

  it("persists verified webhook receipts only for the supported workflow and authorized staff", async () => {
    const post = (workflowCode: string) => runAutomationTest(new NextRequest(
      "http://localhost:3000/api/admin/automation/test-run", {
        method: "POST", body: JSON.stringify({ workflowCode }),
      }
    ));
    expect((await post("CGE-01")).status).toBe(401);

    const admin = LOCAL_SANDBOX_ACCOUNTS.find(account => account.actor.role === "admin")!;
    mockCookieMap.set(SANDBOX_COOKIE_NAME, signSandboxSessionToken(admin.actor));
    const fetchMock = vi.fn(async (_url: URL, init: RequestInit) => {
      const { probeId } = JSON.parse(String(init.body));
      return Response.json({ workflowCode: "CGE-01", probeId, executionId: "745" });
    });
    vi.stubGlobal("fetch", fetchMock);
    process.env.N8N_WEBHOOK_URL = "https://workspace.example.com/webhook/cge-registration-confirmation";

    expect((await post("CGE-02")).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
    const response = await post("CGE-01");
    expect(await response.json()).toMatchObject({ ok: true });
    const evidence = workflowEvidence(await activeStore.listAutomationActivity());
    expect(evidence.probe).toMatchObject({ status: "verified", metadata: { executionId: "745" } });
  });

  it("allows only a fresh authorized demo registration to reserve and record one actual send", async () => {
    vi.stubEnv("EMAIL_DELIVERY_MODE", "test_inbox");
    vi.stubEnv("EMAIL_TEST_RECIPIENT", "assignment@example.com");
    vi.stubEnv("PUBLIC_DEMO_ENABLED", "true");
    const registration = {
      campaignSlug: "ai-project-60", name: "Demo Fixture", email: "new-confirmation@example.com",
      collegeId: "00000000-0000-4000-8010-000000000001", branch: "CSE",
      academicYear: "4th Year", privacyAcknowledged: true, authorizeDemoConfirmation: true,
    };
    const request = (path: string, body: unknown, internal = false) => new NextRequest("http://localhost:3000/api/" + path, {
      method: "POST", body: JSON.stringify(body),
      headers: internal ? { "x-cge-internal-secret": process.env.N8N_INTERNAL_SECRET! } : {},
    });
    const register = (payload = registration) => postRegister(request("public/register", payload));
    expect((await register()).status).toBe(403);
    const admin = LOCAL_SANDBOX_ACCOUNTS.find(account => account.actor.role === "admin")!;
    mockCookieMap.set(SANDBOX_COOKIE_NAME, signSandboxSessionToken(admin.actor));
    expect((await register({ ...registration, email: "student@college.example" })).status).toBe(400);
    const fresh = await register();
    expect(fresh.status).toBe(201);
    expect((await fresh.json()).registration).toMatchObject({ confirmationQueued: true, demoIsolated: true });
    const repeated = await register();
    expect(repeated.status).toBe(201);
    expect((await repeated.json()).registration.confirmationQueued).toBe(false);
    const sessionCookie = fresh.cookies.get("cge_demo_session");
    if (!sessionCookie) throw new Error("Missing demo session cookie.");
    mockCookieMap.set(sessionCookie.name, sessionCookie.value);
    expect((await register()).status).toBe(409);

    const claimed = await claimAutomation(request("internal/automation/claim", {
      eventType: "registration_confirmation", limit: 50,
    }, true));
    const { events } = await claimed.json();
    const eligible = events.filter((event: { deliveryConfig: { allowDemoConfirmation: boolean } }) =>
      event.deliveryConfig.allowDemoConfirmation);
    expect(eligible).toHaveLength(1);
    const event = eligible[0];
    expect(event.payload).not.toHaveProperty("email");
    expect(event.payload).not.toHaveProperty("student_name");
    expect(event.deliveryConfig.testRecipient).toBeNull();
    const reserve = (id: string, claimToken: string, internal = true) => reserveConfirmation(
      request("internal/automation/reserve-demo-confirmation", { id, claimToken }, internal));
    expect((await reserve(event.id, event.claim_token, false)).status).toBe(401);
    const historical = events.find((item: { id: string }) => item.id !== event.id);
    expect((await reserve(historical.id, historical.claim_token)).status).toBe(409);

    vi.stubEnv("EMAIL_DELIVERY_MODE", "disabled");
    expect((await reserve(event.id, event.claim_token)).status).toBe(409);
    vi.stubEnv("EMAIL_DELIVERY_MODE", "test_inbox");
    vi.stubEnv("EMAIL_TEST_RECIPIENT", "different@example.com");
    expect((await reserve(event.id, event.claim_token)).status).toBe(409);
    vi.stubEnv("EMAIL_TEST_RECIPIENT", "assignment@example.com");
    const reservations = await Promise.all([reserve(event.id, event.claim_token), reserve(event.id, event.claim_token)]);
    expect(reservations.map(response => response.status).sort()).toEqual([200, 409]);
    expect(await reservations.find(response => response.ok)!.json()).toEqual({ recipient: "assignment@example.com" });
    const snapshot = await activeStore.getCampaignSnapshot();
    expect(snapshot.outbox.find(row => row.id === event.id)).toMatchObject({ status: "needs_review" });
    expect(await activeStore.retryOutboxEvent(event.id)).toBeNull();
    expect(await activeStore.resolveOutboxNeedsReview(event.id, "failed")).toBeNull();
    expect(await activeStore.claimOutboxEvents("registration_confirmation", 50, 120)).toEqual([]);

    const complete = (providerReference: string) => completeAutomation(request("internal/automation/complete", {
      id: event.id, claimToken: event.claim_token, providerReference, deliveryStatus: "sent",
    }, true));
    expect((await complete("")).status).toBe(409);
    expect((await complete("abc123456789")).status).toBe(200);
    expect((await complete("abc123456789")).status).toBe(409);
    const completed = (await activeStore.getCampaignSnapshot()).outbox.find(row => row.id === event.id)!;
    expect(outboxSummary(completed)).toMatchObject({ status: "completed", gmailMessageId: "abc123456789" });
    expect(workflowEvidence(await activeStore.listAutomationActivity()).jobs["CGE-01"]).toMatchObject({ sent: true });
    const reviewer = await getPublicDemoSnapshot(activeStore, null);
    expect(reviewer?.snapshot.outbox.some(row => row.id === event.id)).toBe(false);
    expect(reviewer?.snapshot.activityLogs.some(row => row.entity_id === event.id)).toBe(false);
  });

  it("enriches legacy registration claim payloads from their campaign", async () => {
    const body = JSON.stringify({ eventType: "registration_confirmation", limit: 1 });
    const request = (authenticated = false) => new NextRequest("http://localhost:3000/api/internal/automation/claim", {
      method: "POST", body,
      headers: authenticated ? { "x-cge-internal-secret": process.env.N8N_INTERNAL_SECRET! } : {},
    });
    expect((await claimAutomation(request())).status).toBe(401);
    const response = await claimAutomation(request(true));
    expect(response.status).toBe(200);
    const { events } = await response.json();
    expect(events[0].payload.campaign_slug).toBe("ai-project-60");
    const snapshot = await activeStore.getCampaignSnapshot();
    expect(snapshot.outbox.find(item => item.id === events[0].id)?.payload.campaign_slug).toBeUndefined();
  });

  it("16 & 24. handles Gmail draft failures, needs_review isolation, and retry rules", async () => {
    const claimed = await activeStore.claimOutboxEvents(
      "registration_confirmation",
      5,
      120
    );
    expect(claimed.length).toBeGreaterThanOrEqual(1);
    const evt = claimed[0];

    // Uncertain Gmail failure -> needs_review
    const flagged = await activeStore.failOutboxEvent({
      id: evt.id,
      claimToken: evt.claim_token!,
      error: "Gmail API timeout after request dispatch",
      needsReview: true,
    });
    expect(flagged?.status).toBe("needs_review");

    // Retry must refuse needs_review events until human reconciles
    const refusedRetry = await activeStore.retryOutboxEvent(evt.id);
    expect(refusedRetry).toBeNull();

    // Human reconciles review -> completed
    const resolved = await activeStore.resolveOutboxNeedsReview(
      evt.id,
      "completed",
      "gmail-draft-9988"
    );
    expect(resolved?.status).toBe("completed");
    expect(resolved?.provider_reference).toBe("gmail-draft-9988");
  });

  it("18 & 19. blocks unauthorized admin access and enforces Campus Ambassador isolation", async () => {
    // Unauthenticated call -> 401
    const unauthReq = new NextRequest("http://localhost:3000/api/admin/students");
    const unauthRes = await getStudents(unauthReq);
    expect(unauthRes.status).toBe(401);

    // Ambassador token trying to hit /api/admin/students -> 403 Forbidden
    const ambActor = LOCAL_SANDBOX_ACCOUNTS.find(
      (a) => a.actor.role === "campus_ambassador"
    )!.actor;
    mockCookieMap.set(SANDBOX_COOKIE_NAME, signSandboxSessionToken(ambActor));

    const ambAdminRes = await getStudents(unauthReq);
    expect(ambAdminRes.status).toBe(403);

    // Ambassador hitting /api/ambassador/summary gets ONLY own partner & zero student PII
    const ambSummaryRes = await getAmbassadorSummary();
    expect(ambSummaryRes.status).toBe(200);
    const summaryJson = await ambSummaryRes.json();
    expect(summaryJson.partner.id).toBe(ambActor.partnerId);
    expect(summaryJson.assignments).toHaveLength(1);
    expect(JSON.stringify(summaryJson)).not.toContain("@example.com");
  });

  it("supports explicit expense reversal while blocking direct negative expense amounts", async () => {
    const snap = await activeStore.getCampaignSnapshot();
    await expect(
      activeStore.createExpense({
        campaign_id: snap.campaign!.id,
        channel: "campus",
        partner_id: null,
        description: "Invalid negative",
        amount_paise: -500,
        expense_date: "2026-12-05",
        is_simulated: true,
      })
    ).rejects.toThrow();

    const firstExp = snap.expenses[0];
    const reversal = await activeStore.reverseExpense(
      firstExp.id,
      "Duplicate vendor invoice reversed"
    );
    expect(reversal?.entry_type).toBe("reversal");
    expect(reversal?.amount_paise).toBe(-firstExp.amount_paise);
  });

  it("isolates concurrent reviewer /demo sessions while keeping the 347 baseline and n8n queue clean", async () => {
    const baseline = await activeStore.getCampaignSnapshot();
    expect(baseline.registrations).toHaveLength(347);
    const campId = baseline.campaign!.id;

    const sessionA = await activeStore.createDemoSession(campId);
    const sessionB = await activeStore.createDemoSession(campId);

    const college = baseline.colleges[0];
    const regA1 = await activeStore.registerStudent({
      campaignSlug: "ai-project-60",
      name: "Reviewer Student One",
      email: "reviewer.one@example.com",
      collegeId: college.id,
      branch: "CSE",
      academicYear: "4th Year",
      graduationYear: 2027,
      rollNumber: "22REV001",
      marketingPermission: true,
      workshopCommunicationPermission: true,
      trackingCode: "CAMP-7KD29",
      utmMetadata: {},
      referralCode: generateReferralCode(),
      referralAccessToken: generatePrivateAccessToken(),
      demoSessionId: sessionA.id,
    });
    expect(regA1.ok).toBe(true);
    if (!regA1.ok) return;

    const regA2 = await activeStore.registerStudent({
      campaignSlug: "ai-project-60",
      name: "Reviewer Student Two",
      email: "reviewer.two@example.com",
      collegeId: baseline.colleges[1].id,
      branch: "ECE",
      academicYear: "4th Year",
      graduationYear: 2027,
      rollNumber: null,
      marketingPermission: false,
      workshopCommunicationPermission: true,
      trackingCode: regA1.referralCode,
      utmMetadata: {},
      referralCode: generateReferralCode(),
      referralAccessToken: generatePrivateAccessToken(),
      demoSessionId: sessionA.id,
    });
    expect(regA2.ok).toBe(true);

    // Session A sees 347 + 2 = 349; Session B and baseline still see 347
    const snapA = await activeStore.getCampaignSnapshot(campId, {
      demoSessionId: sessionA.id,
    });
    const snapB = await activeStore.getCampaignSnapshot(campId, {
      demoSessionId: sessionB.id,
    });
    const snapBaseAfter = await activeStore.getCampaignSnapshot(campId);

    expect(snapA.registrations).toHaveLength(349);
    expect(snapB.registrations).toHaveLength(347);
    expect(snapBaseAfter.registrations).toHaveLength(347);

    // Claiming live outbox events for n8n MUST NOT pick up demo-isolated events
    const claimedLive = await activeStore.claimOutboxEvents(
      "registration_confirmation",
      50,
      120
    );
    expect(claimedLive.every((evt) => !evt.demo_session_id)).toBe(true);

    // Simulate outreach outbox inside Session A
    const unregisteredEligible = snapA.students.find(
      (s) =>
        s.marketing_permission &&
        s.academic_year === "4th Year" &&
        !snapA.registrations.some((r) => r.student_id === s.id)
    );
    expect(unregisteredEligible).toBeDefined();
    const simulated = await activeStore.simulateDemoOutreachOutbox(
      sessionA.id,
      campId,
      [unregisteredEligible!.id]
    );
    expect(simulated).toBe(1);
    const snapAfterSim = await activeStore.getCampaignSnapshot(campId, {
      demoSessionId: sessionA.id,
    });
    expect(
      snapAfterSim.outbox.some(
        (o) =>
          o.demo_session_id === sessionA.id && o.event_type === "email_outreach"
      )
    ).toBe(true);

    // Reset Session A restores count to 347 cleanly
    await activeStore.resetDemoSession(sessionA.id);
    const snapReset = await activeStore.getCampaignSnapshot(campId, {
      demoSessionId: sessionA.id,
    });
    expect(snapReset.registrations).toHaveLength(347);
  });
});
