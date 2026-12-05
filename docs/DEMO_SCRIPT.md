# Assessment Reviewer Demo Script

Estimated walkthrough duration: **3 to 5 minutes**. Zero login or database setup is needed to test public routes.

---

## Step 1 — Landing Overview (`/`)

1. Open `/` in a desktop or mobile browser.
2. Observe the headline (**"A smarter way to acquire, engage and convert students."**), the assessment prototype disclaimer, the 4 campaign objective KPIs (500 target registrations, ₹2,000 budget, ≤ ₹4 CPR target, 7-day sprint across Telangana & Andhra Pradesh), the system architecture diagram, and the strategy breakdown.
3. Click **Explore Live Demo** (`/demo`).

---

## Step 2 — Interactive Reviewer Workspace Overview (`/demo`)

1. Verify the header badge reads `Baseline 347 Protected · Session +0`.
2. Notice the **Overview** KPI cards: **347** unique registrations (**69.4%** of 500 target), **₹1,100** expenditure (**₹900** remaining budget), and **₹3.17** blended CPR.
3. Notice the Growth Planner projections and operational Day 5 seeded metrics are explicitly distinguished.

---

## Step 3 — Public Student Registration (`/workshops/ai-project-60?code=CAMP-7KD29`)

1. Click **Test Registration** in `/demo`.
2. Review the workshop landing page (`AI60-001`, explicit **Assessment Demonstration** synthetic data notice, schedule placeholder *Not confirmed*).
3. Click **Fill Test Student** (auto-populates fictional student data with `@example.com`), check privacy acknowledgment, and submit **Complete Free Registration**.
4. Verify:
   - Instant confirmation renders with attribution source `campus` and a personal `?code=REF-...` referral URL + `wa.me` share button.
   - Click **View Live Update in /demo** -> the header increments to `Baseline 347 Protected · Session +1` and Total Registrations reads **348**.

---

## Step 4 — Peer Referral Loop Verification

1. On `/demo` **Overview** (or **Referrals** tab), click **Test Referral Signup** on your newly generated `REF-...` banner.
2. Submit a second fictional student -> confirmation displays `student_referral` attribution.
3. Return to `/demo` -> confirm Total Registrations is now **349** (`Session +2`) and check **Referrals** tab for updated credit counts (masked alias leaderboard).
4. Optional isolation check: Open `/demo` in a separate Incognito browser window and verify the new visitor still sees the clean **347** baseline (`Session +0`).

---

## Step 5 — Permission-Gated Roll-Number CSV Outreach & Outbox Simulation

1. On `/demo`, switch to **Outreach CSV**.
2. Keep the pre-filled CSV (`college_id, roll_number, campaign_id`) containing eligible, already-registered, ineligible/no-consent, and unmatched roll numbers.
3. Click **Validate Sample CSV** -> inspect the breakdown cards and row-level match decisions.
4. Click **Simulate Approved Outbox** -> redirects to **Automation** tab showing a `Session Simulated` outbox event with `EMAIL_DELIVERY_MODE=disabled` (zero real external emails dispatched).

---

## Step 6 — Growth Planner & Rule-Based Analyst

1. Switch to **Growth Planner**, adjust sliders (communities, permissioned email reach, sharing %), and click **Save to My Demo Session**.
2. Switch to **Growth Analyst** -> review aggregate-only bottleneck analysis and 3 prioritized budget actions designed within the remaining ₹900 budget.
3. Switch to **Campus Partners**, **Colleges**, **Campaigns**, **Marketing Assets**, **Experiments**, and **Analytics** tabs to inspect additional modules.
4. Click **Reset My Demo** at any time to restore your session cleanly back to `347`.

---

## Step 7 — Security Guard & Staff Workspace (`/login` -> `/dashboard`)

1. Visit `/dashboard` directly without signing in -> verify `proxy.ts` redirects cleanly to `/login`.
2. Sign in with Supabase Auth + matching `public.profiles` staff user (or in local development with `LOCAL_SANDBOX_MODE=true`) -> inspect full staff CRM, `/integrations` (`Verify Live Connections`), `/automation`, `/students`, and `/ambassador`.
