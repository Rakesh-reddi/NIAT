# NxtWave Growth Intern Assessment Submission — Case Study

**Application:** Campus Growth Engine (*Acquire. Engage. Convert. Scale.*)  
**Simulated Assessment Campaign:** *Build Your First AI Project in 60 Minutes* (`AI60-001`)  
**Prototype Disclaimer:** Independent assessment simulation built for demonstration; not an official NxtWave product. All seeded student names, colleges, roll numbers, campaign figures, and logs are fictional demonstration data.

[Live reviewer workspace](https://campus-growth-engine-rust.vercel.app/demo) · [Timed walkthrough](DEMO_SCRIPT.md) · [Production test report](TEST_REPORT.md)

---

## 1. Problem Statement & Business Context

An education company planning a 7-day online hands-on workshop (*Build Your First AI Project in 60 Minutes*) for final-year B.Tech and B.E. students in **Telangana & Andhra Pradesh** must acquire **500 unique student registrations** on a strict **₹2,000 budget** (target blended cost per registration **≤ ₹4.00**).

Executing low-budget campus growth purely in ad-hoc spreadsheets introduces three failure modes:
1. Unattributed signups across college clubs, campus ambassadors, and peer shares.
2. Duplicate, non-consented, or non-final-year records entering email outreach lists.
3. Unreliable webhook calls losing confirmation messages or double-emailing students.

**Solution:** Campus Growth Engine unifies campaign budgeting, college/partner CRM, student CRM, referral tracking, permission-gated roll-number CSV matching, transactional outbox automation (n8n + Gmail safety modes), analytics, experiments, and an aggregate-only AI growth analyst inside one modular system.

---

## 2. Explicit Distinction: Planning Projections vs. Simulated Demo State

| Concept | Purpose | Values in System |
| --- | --- | --- |
| **Growth Planner Scenario Model** (`features/growth-planner/model.ts`) | Interactive planning model for reaching 500 registrations within ₹2,000 | Default inputs project about **501** registrations from a campus reach of 15 communities, 500 permissioned email recipients, and a 30% referral sharing rate |
| **Seeded Operational Demo Snapshot** (`lib/seed/demo-dataset.ts`) | Simulated **Day 5 in-flight execution dataset** allowing reviewers to inspect bottlenecks, CPR, referral lift, and CRM operations immediately | **347 unique registrations** (207 campus, 108 referral, 32 email) across 15 demo colleges, **₹1,100 spent** (**₹3.17 blended CPR**), **₹900 remaining**, 153 remaining to target |

Both concepts remain strictly separated across the UI, analytics engine, Growth Planner (`/growth-planner`), and hosted reviewer `/demo` workspace.

---

## 3. High-Level Architecture & Data Isolation

```text
Public /workshops/[slug] & /demo
  -> Next.js 16 App Router API (/api/public/register, /api/demo/*)
    -> Supabase PostgreSQL + Row Level Security (migrations 0001–0005)
      -> Transactional registration + automation_outbox + isolated demo_session_id
        -> Optional n8n and Gmail drafts (inactive on the assessment deployment)
```

- **Concurrent Reviewer Isolation (`/demo`):** Anonymous visitors receive a signed HTTP-only `cge_demo_session` cookie tied to a UUID in `public.demo_sessions`. Every test registration, referral link signup, CSV outbox simulation, or planner tweak performed by that reviewer is tagged with their `demo_session_id`. Other visitors—and the protected `347` baseline—remain completely isolated.
- **Role-Based Admin Workspace:** Staff routes are protected by request checks, server-side role validation, and PostgreSQL RLS. Supabase Auth provides identity and `public.profiles` provides the application role. The `campus_ambassador` role can view aggregate metrics for its assigned partner.
- **Financial & Integrity Controls:** Campaign expenses are recorded in **integer paise** with explicit negative reversals (`reverseExpense`) and DB checks blocking negative expense entries; duplicate registrations per campaign email fail cleanly (`409 Conflict` + friendly message); self-referrals are blocked in PostgreSQL RPC and application logic.

---

## 4. Assessment Reviewer Walkthrough

Reviewers can complete the public assessment walkthrough without creating an account. Staff operations require a staff login.

1. **Landing Overview (`/`)** — Reviews campaign goals, system workflow, budget strategy, and architecture.
2. **Interactive Reviewer Workspace (`/demo`)** — Follow the 7-step banner across 13 live tabs:
   - Check Day 5 snapshot (`347` registrations, `₹1,100` spent, `₹3.17` blended CPR).
   - Launch **Test Registration** (`/workshops/ai-project-60?code=CAMP-7KD29`), click **Fill Test Student**, submit -> isolated session increments `347 -> 348`.
   - Click **View Live Update in /demo**, copy/open the generated `?code=REF-...` link to register a peer -> count increments `348 -> 349` and attributes `student_referral`.
   - Switch to **Outreach CSV** -> validate sample `college_id, roll_number, campaign_id` rows (checks final-year eligibility, duplicates, marketing permission, do-not-contact) -> click **Simulate Approved Outbox** (zero real emails sent).
   - Switch to **Growth Planner** and **Growth Analyst** to model closing the remaining 153 registrations within ₹900 remaining budget.
   - Refresh to verify the session count persists. Open another browser profile and verify it starts at `347`.

---

## 5. Integration Reality Matrix & Limitations

| Integration | Status in Prototype | Behavior |
| --- | --- | --- |
| **PostgreSQL & RLS** | Verified on Supabase Cloud with migrations `0001`–`0005` | Relational persistence, atomic registration, and isolated demo sessions |
| **Authentication** | Supabase Auth SSR + `profiles` RBAC | Real login required for `/dashboard` staff views; `/demo` stays credential-free |
| **n8n Workflows** | Inactive in the deployed assessment | Workflow templates and outbox endpoints support optional dedicated test environments |
| **Email Delivery** | `EMAIL_DELIVERY_MODE=disabled` on Vercel | Bundled Gmail workflows create drafts when configured. Reviewer outreach is simulated. |
| **Google Gemini AI** | Optional (`GEMINI_API_KEY`) | Aggregate-only payload (never raw student PII); deterministic rule-based engine active when absent |
| **Google Sheets** | Optional n8n workflow (`07-sheets-sync.json`) | Summary reporting export only; never treated as primary database |

**Known Prototype Boundaries:**
- Workshop schedule/time displays as *Not confirmed* (explicit placeholder rather than invented finalized calendar invite).
- Demo registration emails should use synthetic/example domains (`@example.com`); outbound email delivery defaults to `disabled` so anonymous testing never dispatches unwanted emails.
