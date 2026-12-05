# Reviewer demo script

**Duration:** About four minutes. Start at the [live homepage](https://campus-growth-engine-rust.vercel.app/) in a fresh browser profile. Use fictional names and `@example.com` for both signups. The public walkthrough requires no staff credentials.

| Time | Show | Say |
| --- | --- | --- |
| **0:00–0:35** | Open the homepage and point out the campaign goal. Click **Explore Live Demo**. | “This assessment models recruiting 500 final-year engineering students in seven days with ₹2,000. Campus Growth Engine tracks where signups come from, what they cost, and whom the team has permission to contact.” |
| **0:35–1:00** | In **Overview**, show **Baseline 347 Protected · Session +0**, ₹1,100 spent, and ₹3.17 blended cost per registration. | “This is a fictional Day 5 snapshot. The dashboard starts from shared seed data, and the actions I take belong to this browser session.” |
| **1:00–1:45** | Click **Test Registration**. Select **Fill Test Student**, acknowledge the privacy notice, then select **Complete Free Registration**. Show **campus** attribution. Select **View Live Update in /demo** and confirm **348**. | “The workshop link carries the campus tracking code. The registration generates a personal referral link and increments only my session.” |
| **1:45–2:35** | Select **Test Referral Signup** and register a different fictional student. Show **student_referral** on confirmation. Return to **Overview** and confirm **349**. Open **Referrals** and then **Analytics**. | “The second registration credits the peer referral. The dashboard shows the new signup in the session, and channel reporting includes both acquisition sources.” |
| **2:35–3:15** | Refresh the original tab and show **349**. Open [`/demo`](https://campus-growth-engine-rust.vercel.app/demo) in a different browser profile and show **347**. | “Changes persist across reloads in my session. Another reviewer starts at the protected 347 baseline.” |
| **3:15–4:15** | In the original session, open **Outreach CSV**, select **Validate Sample CSV**, and show the eligibility and consent breakdown. If time permits, use **Simulate Approved Outbox** and show the completed simulated entries, or open **Growth Planner** and save a sample assumption. | “Outreach checks eligibility, consent, and duplicates before queuing. This deployment keeps n8n and email delivery inactive. Planner projections are separate from measured results.” |

If you need to repeat the walkthrough, open a fresh browser profile. Separate tabs in the same profile share a demo session. For technical reviewers, the [test report](TEST_REPORT.md) records the production checks and intermittent navigation timeouts.
