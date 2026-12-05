import { expect, test, type Page } from "@playwright/test";

const workshop = "/workshops/ai-project-60";
const staffPages = [
  "dashboard", "campaigns", "growth-planner", "students", "colleges", "partners",
  "registrations", "outreach", "marketing-assets", "referrals", "experiments",
  "automation", "execution-logs", "integrations", "analytics", "ai-analyst",
  "settings", "help", "ambassador",
];
const runId = Date.now().toString(36);
const fictionalName = "Fictional Live QA " + runId;

async function register(page: Page, email: string, marketingPermission = false) {
  await page.getByLabel(/Full Name/i).fill(fictionalName);
  await page.getByLabel("Email Address *").fill(email);
  await page.getByLabel("College *").selectOption({ index: 1 });
  await page.getByLabel("Engineering Branch *").selectOption("CSE");
  await page.getByLabel("Current Academic Year *").selectOption("4th Year");
  await page.getByLabel(/acknowledge the privacy notice/i).check();
  if (marketingPermission) await page.getByLabel(/Receive future workshop/i).check();
  const response = page.waitForResponse(r =>
    new URL(r.url()).pathname === "/api/public/register" && r.request().method() === "POST"
  );
  await page.getByRole("button", { name: /Complete Free Registration/i }).click();
  return response;
}

test("production flags and protected endpoints", async ({ request, baseURL }) => {
  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({
    ok: true, mode: "supabase", isVercelHosted: true, publicDemoEnabled: true,
    emailDeliveryMode: "disabled", databaseConfigured: true, authenticationConfigured: true,
    integrations: { n8nConfigured: false, n8nWebhookConfigured: false },
  });
  for (const route of ["/dashboard", "/students", "/settings", "/analytics", "/ambassador"]) {
    const response = await request.get(route, { maxRedirects: 0 });
    expect(response.status(), route).toBe(307);
    const location = new URL(response.headers().location, baseURL);
    expect(location.origin).toBe(new URL(baseURL!).origin);
    expect(location.pathname).toBe("/login");
  }
  expect((await request.get("/api/admin/students")).status()).toBe(401);
  expect((await request.get("/api/ambassador/summary")).status()).toBe(401);
  expect((await request.post("/api/internal/automation/claim")).status()).toBe(503);
  expect((await request.get("/api/public/campaigns/qa-nonexistent")).status()).toBe(404);
  const published = await request.get("/api/public/campaigns/ai-project-60");
  expect(published.status()).toBe(200);
  const { campaign } = await published.json();
  const publicSettings = [
    "hero_headline", "hero_subheadline", "value_proposition", "target_geography",
    "audience_eligibility", "channels", "disclaimer",
  ];
  expect(Object.keys(campaign.settings).every(key => publicSettings.includes(key))).toBe(true);
});

test("anonymous Supabase access is limited by grants or RLS", async ({ request }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  test.skip(!url || !key, "Supply the public Supabase project settings.");
  const headers = { apikey: key! };
  const publicRows = await request.get(url + "/rest/v1/colleges?select=id&limit=1", { headers });
  expect(publicRows.status()).toBe(200);
  expect((await publicRows.json()).length).toBe(1);
  for (const table of ["profiles", "students", "registrations", "demo_sessions", "automation_outbox"]) {
    const response = await request.get(url + "/rest/v1/" + table + "?select=id&limit=1", { headers });
    if (response.ok()) expect(await response.json(), table).toEqual([]);
    else expect([401, 403], table).toContain(response.status());
  }
});

test("invalid credentials and malformed registration are rejected", async ({ request }) => {
  expect((await request.post("/api/auth/login", {
    data: { email: "fictional-qa-" + runId + "@example.com", password: "fictional-invalid-password" },
  })).status()).toBe(401);
  expect((await request.post("/api/public/register", {
    data: { name: "Fictional QA", email: "invalid", privacyAcknowledged: false },
  })).status()).toBe(400);
});

for (const [width, height] of [[375, 812], [390, 844], [768, 1024], [1366, 768], [1920, 1080]]) {
  test(`public layout and navigation at ${width}×${height}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    const failures: string[] = [];
    page.on("pageerror", error => failures.push("pageerror: " + error.name));
    page.on("console", message => { if (message.type() === "error") failures.push("console error"); });
    page.on("response", response => {
      if (response.status() >= 500) failures.push(response.status() + " " + new URL(response.url()).pathname);
    });
    page.on("requestfailed", request => {
      if (request.failure()?.errorText !== "net::ERR_ABORTED") failures.push("request failed: " + request.resourceType());
    });
    const overflow: string[] = [];
    for (const [route, label] of [["/", /A smarter way/i], [workshop, /Don't Just Learn About AI/i], ["/login", /Campus Growth Engine/i], ["/demo", /Baseline 347 Protected/i]] as const) {
      const response = await page.goto(route, { waitUntil: "domcontentloaded" });
      expect(response?.status(), route).toBe(200);
      const marker = route === "/demo" ? page.getByText(label) : page.getByRole("heading", { name: label });
      await expect(marker.first()).toBeVisible();
      await page.keyboard.press("Tab");
      const layout = await page.evaluate(() => ({
        width: document.documentElement.clientWidth,
        scroll: document.documentElement.scrollWidth,
        broken: [...document.images].filter(img => img.complete && img.naturalWidth === 0).length,
      }));
      expect.soft(layout.broken, route + " broken images").toBe(0);
      if (layout.scroll > layout.width + 2) {
        overflow.push(`${route} ${layout.scroll}px for ${layout.width}px`);
        const path = info.outputPath(`overflow-${route.replaceAll("/", "-")}.png`);
        await page.screenshot({ path, fullPage: false });
        await info.attach("horizontal overflow", { path, contentType: "image/png" });
      }
    }
    expect.soft(overflow).toEqual([]);
    expect(failures).toEqual([]);
  });
}

test("public demo registration, referral, duplicate rejection and isolation", async ({ page, browser, baseURL }) => {
  const initial = await page.request.get("/api/demo/state");
  expect(initial.status()).toBe(200);
  const { state } = await initial.json();
  expect(state.appUrl).toBe(new URL(baseURL!).origin);
  expect(state.analytics.totalRegistrations).toBe(347);
  await page.goto(workshop + "?code=CAMP-7KD29");
  const first = await register(page, `live-qa-${runId}@example.com`, true);
  expect(first.status()).toBe(201);
  const body = await first.json();
  expect(body.registration).toMatchObject({ source: "campus", demoIsolated: true });
  expect(body.n8nNotified).toBe(false);
  await expect(page.getByText(/You're registered!/i)).toBeVisible();
  const referral = new URL(await page.getByLabel("Personal referral link").inputValue());
  expect(referral.origin).toBe(new URL(baseURL!).origin);
  const afterFirst = await (await page.request.get("/api/demo/state")).json();
  expect(afterFirst.state.analytics.totalRegistrations).toBe(348);
  await page.goto(referral.pathname + referral.search);
  const peer = await register(page, `live-qa-peer-${runId}@example.com`);
  expect(peer.status()).toBe(201);
  expect((await peer.json()).registration.source).toBe("student_referral");
  await page.goto(workshop);
  expect((await register(page, `live-qa-${runId}@example.com`)).status()).toBe(409);
  await page.goto("/demo");
  await expect(page.getByText(/Baseline 347 Protected · Session \+2/i)).toBeVisible();
  await page.reload();
  await expect(page.getByText(/Baseline 347 Protected · Session \+2/i)).toBeVisible();
  const final = await (await page.request.get("/api/demo/state")).json();
  expect(final.state.analytics.totalRegistrations).toBe(349);
  const student = final.state.studentsPreview.find(
    (row: { maskedEmail: string }) => row.maskedEmail === `live-qa-${runId}@example.com`
  );
  expect(student?.isSessionRecord).toBe(true);
  const separate = await browser.newContext({ baseURL });
  try {
    const other = await (await separate.request.get("/api/demo/state")).json();
    expect(other.state.sessionId).not.toBe(state.sessionId);
    expect(other.state.analytics.totalRegistrations).toBe(347);
    expect(JSON.stringify(other)).not.toContain(fictionalName);
    const foreign = await separate.request.post("/api/demo/outreach-simulate", {
      data: { studentIds: [student.id] },
    });
    expect(foreign.status()).toBe(200);
    expect((await foreign.json()).simulatedCount).toBe(0);
  } finally {
    await separate.close();
  }
  const own = await page.request.post("/api/demo/outreach-simulate", {
    data: { studentIds: [student.id] },
  });
  expect(own.status()).toBe(200);
  expect((await own.json()).simulatedCount).toBe(1);

  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SECRET_KEY) {
    const db = await import("@supabase/supabase-js");
    const client = db.createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const baseline = await client.from("registrations").select("id", { count: "exact", head: true }).is("demo_session_id", null);
    expect(baseline.error?.code).toBeUndefined();
    expect(baseline.count).toBe(347);
    const stored = await client.from("registrations").select("source,demo_session_id")
      .in("normalized_email", [`live-qa-${runId}@example.com`, `live-qa-peer-${runId}@example.com`]);
    expect(stored.error?.code).toBeUndefined();
    expect(stored.data).toEqual(expect.arrayContaining([
      { source: "campus", demo_session_id: state.sessionId },
      { source: "student_referral", demo_session_id: state.sessionId },
    ]));
  }
});

test("public demo has a primary heading for assistive navigation", async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/demo", { waitUntil: "domcontentloaded" });
  await expect(page.getByText(/Baseline 347 Protected/i)).toBeVisible();
  if (!(await page.locator("h1").count())) {
    const path = info.outputPath("demo-mobile-heading.png");
    await page.screenshot({ path });
    await info.attach("Demo header without a primary heading", { path, contentType: "image/png" });
  }
  await expect(page.locator("h1")).toHaveText(/Campus Growth Engine/i);
  await page.getByRole("button", { name: "Growth Planner", exact: true }).click();
  await expect(page.getByLabel("College Communities")).toBeVisible();
});

test("demo modules, outreach preview and planner changes persist", async ({ page }) => {
  expect((await page.request.get("/api/demo/state")).status()).toBe(200);
  await page.goto("/demo", { waitUntil: "domcontentloaded" });
  for (const [tab, heading] of [
    ["Campus Partners", /Campus Partner Pipeline/i],
    ["Referrals", /Your Session Referral Links/i],
    ["Colleges", /College CRM/i],
    ["Campaigns", /Build Your First AI Project/i],
    ["Analytics", /Channel Mix/i],
  ] as const) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
  }
  for (const tab of ["Student CRM", "Marketing Assets", "Experiments", "Automation", "Growth Analyst"]) {
    const button = page.getByRole("button", { name: tab, exact: true });
    await button.click();
    await expect(button).toHaveClass(/bg-blue-600/);
  }
  await page.getByRole("button", { name: "Outreach CSV", exact: true }).click();
  await page.getByRole("button", { name: /Validate Sample CSV/i }).click();
  await expect(page.getByText(/Validation Breakdown/i)).toBeVisible();
  await page.getByRole("button", { name: /Simulate Approved Outbox/i }).click();
  await expect(page.getByText(/Automation Outbox Status/i).first()).toBeVisible();
  await page.getByRole("button", { name: "Growth Planner", exact: true }).click();
  await page.getByRole("spinbutton").first().fill("19");
  await page.getByRole("button", { name: "Save Demo Assumptions" }).click();
  await expect(page.getByText(/Planner assumptions saved/i)).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Growth Planner", exact: true }).click();
  await expect(page.getByRole("spinbutton").first()).toHaveValue("19");
});

test("staff sign-in, persistence, route rendering, campaign persistence and logout", async ({ page, browser, baseURL }) => {
  test.setTimeout(300_000);
  const email = process.env.CGE_ADMIN_EMAIL;
  const password = process.env.CGE_ADMIN_PASSWORD;
  test.skip(!email || !password, "Supply existing admin credentials in the process environment.");
  // Keep traces and screenshots disabled for this authenticated test.
  const auth = await page.request.post("/api/auth/login", {
    data: { email, password },
    timeout: 20_000,
  });
  expect(auth.status()).toBe(200);
  expect((await auth.json()).role).toBe("admin");
  await page.goto("/dashboard", { waitUntil: "domcontentloaded", timeout: 25_000 });
  await expect(page.getByRole("heading", { name: /Campaign Executive Overview/i })).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded", timeout: 25_000 });
  await expect(page.getByRole("heading", { name: /Campaign Executive Overview/i })).toBeVisible();
  console.log("Dashboard reload timings (ms)", await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    return { ttfb: Math.round(nav.responseStart), dom: Math.round(nav.domContentLoadedEventEnd) };
  }));
  const dashboardOverflow: number[] = [];
  for (const [width, height] of [[375, 812], [390, 844], [768, 1024], [1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width, height });
    const spills = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2);
    if (spills) dashboardOverflow.push(width);
  }
  expect.soft(dashboardOverflow, "Dashboard horizontal overflow by viewport width").toEqual([]);
  const draft = await page.request.post("/api/admin/campaigns", { data: {
    code: "LIVE-QA-" + runId, slug: "fictional-live-qa-" + runId, name: fictionalName,
    description: "Fictional draft for deployed endpoint QA.", status: "draft", mode: "demo",
    target_registrations: 1, budget_paise: 0,
    start_at: new Date().toISOString(),
    end_at: new Date(Date.now() + 86400000).toISOString(),
  } });
  expect(draft.status()).toBe(201);
  const { campaign } = await draft.json();
  expect((await page.request.patch("/api/admin/campaigns/" + campaign.id, {
    data: { target_registrations: 2 },
  })).status()).toBe(200);
  const result = await page.request.get("/api/admin/campaigns");
  const persisted = (await result.json()).campaigns.find((item: { id: string }) => item.id === campaign.id);
  expect(persisted).toMatchObject({ status: "draft", target_registrations: 2 });
  const anonymous = await browser.newContext({ baseURL });
  try {
    const response = await anonymous.request.get("/api/public/campaigns/" + campaign.slug);
    expect.soft(response.status(), "A fictional draft should remain private").toBe(404);
  } finally {
    await anonymous.close();
  }
  const failures: string[] = [];
  for (const route of staffPages) {
    try {
      const response = await page.goto("/" + route, { waitUntil: "domcontentloaded", timeout: 12_000 });
      if (response?.status() !== 200 || new URL(page.url()).pathname !== "/" + route) failures.push(route);
    } catch {
      failures.push(route + " (navigation timeout)");
    }
  }
  console.log("Authenticated route sweep", { attempted: staffPages.length, failures });
  expect.soft(failures).toEqual([]);
  expect((await page.request.post("/api/auth/logout")).status()).toBe(200);
  expect((await page.request.get("/api/admin/campaigns")).status()).toBe(401);
});
