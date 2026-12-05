# Test and verification report

**Application release:** [`7487425`](https://github.com/Rakesh-reddi/NIAT/commit/74874253a46228ca692b90d003aa863e7bc0de8e) · **Environment:** [Vercel production](https://campus-growth-engine-rust.vercel.app/) with Supabase Cloud, sandbox off, public demo enabled, and n8n and email delivery inactive.

## Automated results

| Suite or gate | Outcome | Command or scope |
| --- | --- | --- |
| ESLint, TypeScript, production build | Passed | `npm run lint`, `npm run typecheck`, `npm run build` |
| Unit and integration | 16 passed | `npm test` |
| Local Playwright | 4 passed | `npm run test:e2e` against the production build with sandbox fixtures on desktop and mobile Chrome |
| Full live Playwright | 9 passed, 3 failed, 0 skipped | Deployed Vercel URL, with 12 cases in `tests/live/deployment.spec.ts` |
| Targeted live reruns | Desktop and planner cases passed. Both staff pages that initially timed out rendered in individual browser retries. | Results remain separate from the full-suite totals. |

The live run recorded intermittent stylesheet and script request failures on the 1920 × 1080 check, a planner confirmation timeout, and staff navigation timeouts on **Students** and **Colleges**. The desktop and planner test cases passed on isolated reruns. The two staff pages returned HTTP 200 and rendered their headings in targeted browser retries. An additional authenticated Students document request still timed out. A single clean end-to-end production run remains unverified.

## Verified workflows

- **Reviewer and persistence:** The production journey reached **347 → 348 → 349** with campus and peer referral attribution. Duplicate registration was rejected. Reload preserved the reviewer count, and another browser session stayed at **347**.
- **Demo boundaries:** The original draft returned HTTP 404 anonymously. The public campaign API returned only public settings fields. Simulated outreach accepted an eligible fictional student in their own session and processed zero records from the second session.
- **Reset:** Tested with a fresh isolated session after confirming no child records existed. It cleared the planner override and left the shared 347-registration baseline intact.
- **Staff access:** Verified admin sign-in, session persistence, logout, and anonymous access denial. All 19 staff routes rendered across the full run and targeted retries. Non-admin role behavior was covered locally. Live role coverage beyond admin remains pending.
- **UI and runtime:** Public views were exercised at 375 × 812, 390 × 844, 768 × 1024, 1366 × 768, and 1920 × 1080. After release, the dashboard fit the two phone widths, the demo heading and planner labels were accessible, and a browser saved and displayed **19** communities after reload.
- **Security:** Anonymous RLS checks denied private data or returned no rows. The configured server key was absent from the sampled HTML and all 18 sampled browser scripts. Production URLs used the live HTTPS origin.

## Performance samples

| Measurement | Earlier QA | Release sample median |
| --- | --- | --- |
| Homepage LCP | 1.15 s | 0.12 s |
| Public demo LCP | 2.24 s | 1.64 s |
| Workshop LCP | 1.31 s | 0.82 s |
| Dashboard DOM ready | 2.72 s | 3.58 s |
| Demo-state API | 3.59 s | 2.56 s |

These were small Chrome samples. The release measurements included warm navigations and should be treated as observations. The demo-state API ranged from 2.28 s to 3.21 s. The dashboard shell now reads campaign metadata through the campaign list, and session creation avoids a redundant full snapshot. Dashboard performance remained variable. Field Web Vitals, production server logs, and database query plans were outside the verified coverage.

**Assessment readiness: 91/100.** The main reviewer flow and privacy regressions were verified in production. Intermittent asset and staff-navigation timeouts remain the reliability constraint.
