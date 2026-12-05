import { expect, test } from "@playwright/test";

test.describe("Campus Growth Engine E2E", () => {
  test("Public registration with campus tracking, referral chain, duplicate rejection, and admin dashboard/outreach", async ({
    page,
  }) => {
    // 1. Open public workshop page with campus partner code CAMP-7KD29
    await page.goto("/workshops/ai-project-60?code=CAMP-7KD29");
    await expect(
      page.getByRole("heading", {
        name: /Don't Just Learn About AI/i,
      })
    ).toBeVisible();

    const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const studentEmail = `e2e.student.${uniqueSuffix}@example.com`;

    await page.getByLabel(/Full Name/i).fill("Meghana Reddy");
    await page.getByLabel("Email Address *").fill(studentEmail);
    await page.getByLabel("College *").selectOption({ index: 1 });
    await page.getByLabel("Engineering Branch *").selectOption("CSE");
    await page.getByLabel("Current Academic Year *").selectOption("4th Year");
    await page
      .getByLabel(/acknowledge the privacy notice/i)
      .check();
    await page.getByRole("button", { name: /Complete Free Registration/i }).click();

    await expect(page.getByText(/You're registered!/i)).toBeVisible();
    const refInput = page.getByLabel("Personal referral link");
    const referralUrl = await refInput.inputValue();
    expect(referralUrl).toContain("?code=REF-");

    // Verify WhatsApp share button URL encoding
    const waLink = page.getByRole("link", { name: /Share on WhatsApp/i });
    const waHref = await waLink.getAttribute("href");
    expect(waHref).toContain("https://wa.me/?text=");

    // 2. Register a second student using that referral link
    const urlObj = new URL(referralUrl);
    await page.goto(`${urlObj.pathname}${urlObj.search}`);
    await page.getByLabel(/Full Name/i).fill("Teja Kumar");
    await page
      .getByLabel("Email Address *")
      .fill(`e2e.peer.${uniqueSuffix}@example.com`);
    await page.getByLabel("College *").selectOption({ index: 2 });
    await page.getByLabel("Engineering Branch *").selectOption("ECE");
    await page.getByLabel("Current Academic Year *").selectOption("4th Year");
    await page
      .getByLabel(/acknowledge the privacy notice/i)
      .check();
    await page.getByRole("button", { name: /Complete Free Registration/i }).click();
    await expect(page.getByText(/You're registered!/i)).toBeVisible();

    // 3. Attempt duplicate registration with first student's email -> blocked cleanly
    await page.goto("/workshops/ai-project-60");
    await page.getByLabel(/Full Name/i).fill("Meghana Duplicate");
    await page.getByLabel("Email Address *").fill(studentEmail);
    await page.getByLabel("College *").selectOption({ index: 1 });
    await page.getByLabel("Engineering Branch *").selectOption("CSE");
    await page.getByLabel("Current Academic Year *").selectOption("4th Year");
    await page
      .getByLabel(/acknowledge the privacy notice/i)
      .check();
    await page.getByRole("button", { name: /Complete Free Registration/i }).click();
    await expect(
      page.getByRole("alert").getByText(/already registered for this workshop/i)
    ).toBeVisible();

    // 4. Sign in as Admin in Local Sandbox and verify Dashboard & Roll-Number Outreach
    await page.goto("/login");
    await page.getByRole("button", { name: "Admin" }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(
      page.getByRole("heading", { name: /Campaign Executive Overview/i })
    ).toBeVisible();
    const viewport = page.viewportSize();
    if (viewport && viewport.width < 768) {
      await page.setViewportSize({ width: 375, height: 812 });
      await expect.poll(() =>
        page.evaluate(() => document.documentElement.scrollWidth)
      ).toBeLessThanOrEqual(375);
    }

    // 5. Verify Roll-Number CSV Matcher on /outreach
    await page.goto("/outreach");
    await page
      .getByRole("button", { name: /Validate & Match Records/i })
      .click();
    await expect(
      page.getByText(/CSV Matching & Permission Summary/i)
    ).toBeVisible();
  });

  test("Public homepage, isolated /demo flow (347 -> 348 -> 349), outreach simulation, and /dashboard guard", async ({
    page,
    browser,
  }) => {
    // 1. Homepage -> /demo
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: /A smarter way to acquire, engage and convert students/i,
      })
    ).toBeVisible();

    await page.getByRole("link", { name: /Explore Live Demo/i }).first().click();
    await expect(page).toHaveURL(/\/demo/);
    await expect(page.getByText(/Baseline 347 Protected · Session \+0/i)).toBeVisible();
    await expect(page.getByText("347").first()).toBeVisible();

    // 2. Register test student from /demo link -> verify isolated count increments to 348
    await page.getByRole("link", { name: /Test Registration/i }).first().click();
    await expect(page).toHaveURL(/\/workshops\/ai-project-60/);

    const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    await page.getByLabel(/Full Name/i).fill("Demo Reviewer Alpha");
    await page.getByLabel("Email Address *").fill(`demo.alpha.${uniqueSuffix}@example.com`);
    await page.getByLabel("College *").selectOption({ index: 1 });
    await page.getByLabel("Engineering Branch *").selectOption("CSE");
    await page.getByLabel("Current Academic Year *").selectOption("4th Year");
    await page.getByLabel(/acknowledge the privacy notice/i).check();
    await page.getByRole("button", { name: /Complete Free Registration/i }).click();

    await expect(page.getByText(/You're registered!/i)).toBeVisible();
    await page.getByRole("link", { name: /View Live Update in \/demo/i }).click();
    await expect(page).toHaveURL(/\/demo/);
    await expect(page.getByText(/Baseline 347 Protected · Session \+1/i)).toBeVisible();
    await expect(page.getByText("348").first()).toBeVisible();

    // 3. Follow session referral link to register peer -> increments to 349
    const referralLink = page.getByRole("link", { name: /Test Referral Signup/i });
    const referralHref = await referralLink.getAttribute("href");
    expect(new URL(referralHref ?? "", page.url()).origin).toBe(new URL(page.url()).origin);
    await referralLink.click();
    await page.getByLabel(/Full Name/i).fill("Demo Reviewer Beta");
    await page.getByLabel("Email Address *").fill(`demo.beta.${uniqueSuffix}@example.com`);
    await page.getByLabel("College *").selectOption({ index: 2 });
    await page.getByLabel("Engineering Branch *").selectOption("ECE");
    await page.getByLabel("Current Academic Year *").selectOption("4th Year");
    await page.getByLabel(/acknowledge the privacy notice/i).check();
    await page.getByRole("button", { name: /Complete Free Registration/i }).click();
    await expect(page.getByText(/You're registered!/i)).toBeVisible();

    await page.goto("/demo");
    await expect(page.getByText(/Baseline 347 Protected · Session \+2/i)).toBeVisible();
    await expect(page.getByText("349").first()).toBeVisible();

    // 4. Outreach CSV validation & simulated outbox in /demo
    await page.getByRole("button", { name: /^Outreach CSV$/i }).click();
    await page.getByRole("button", { name: /Validate Sample CSV/i }).click();
    await expect(page.getByText(/Validation Breakdown/i)).toBeVisible();
    await page.getByRole("button", { name: /Simulate Approved Outbox/i }).click();
    await expect(page.getByText(/Automation Outbox Status/i).first()).toBeVisible();

    await page.getByRole("button", { name: "Growth Planner", exact: true }).click();
    await page.getByLabel("College Communities").fill("19");
    await page.getByRole("button", { name: "Save Demo Assumptions" }).click();
    await expect(page.getByText(/Planner assumptions saved/i)).toBeVisible();
    await page.reload();
    await page.getByRole("button", { name: "Growth Planner", exact: true }).click();
    await expect(page.getByLabel("College Communities")).toHaveValue("19");

    // 5. Unauthenticated context visiting /dashboard must redirect to /login
    const unauthContext = await browser.newContext();
    const unauthPage = await unauthContext.newPage();
    await unauthPage.goto("/dashboard");
    await expect(unauthPage).toHaveURL(/\/login/);
    await unauthContext.close();
  });
});
