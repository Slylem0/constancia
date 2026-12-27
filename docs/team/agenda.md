# Decision agenda

Topics are listed in order. Record the decision and link to its ADR or spec.

| # | Topic | Why it matters | Status |
|---|---|---|---|
| 1 | **Idea and category** | Determines impact, the video story, and who we compete against | ✅ Constancia (category open) |
| 2 | Frontend stack (React+Vite vs. Next.js) | Amplify hosting, SSR, and build speed | Open |
| 3 | AI use in the app (Bedrock via Amplify Gen 3 integration) | Originality and creative use of AWS, with cost implications | Open |
| 4 | Engineering harness (`npm run check`, Vitest, Playwright, Claude Code hooks) | Gives the team a verifiable definition of done | Open |
| 5 | CI and branch previews in Amplify | QA gate on a real URL | Open |
| 6 | Weekly schedule through January 15 | Leaves time to polish the video and article | Open |
| 7 | How to document orchestration for the article | Contributes to originality and communication | Open |

## Decisions made

- 2026-12-07 — Agent team with installed roles (option B) and SDD/TDD/PDD. See
  `docs/superpowers/specs/2026-12-07-equipo-y-arnes-design.md`.
- 2026-12-07 — **Idea: Constancia**, a co-confirmed income history for informal work.
  Three-round debate (32 ideas, originality check, and cross-critique) in `docs/product/ideation/`.
- 2026-12-07 — Platform. ADR-001 proposes the new Amplify (Gen 3) on Basic. ✅ Approved by Pablo.
- 2026-12-07 — Pilot participant. Pablo's mother (informal work, Colombia). Reference country is Colombia.
- 2026-12-07 — Autonomous merges to `main` authorized when all gates pass.
- 2026-12-07 — ADR-002 accepted. AI scope includes a reference letter and screenshot reading
  (007, after the core). The AWS account spike is authorized.
- 2026-12-07 — Pilot participant works as a caregiver in Colombia. Elder care is a saturated
  category in Builder Center. Constancia addresses the caregiver's **income**.
- 2026-12-09 — ADR-003 accepted (two-step account deletion). Pablo approved: deploy `main` + run the demo seed in production, spec 011 (public landing), enabling Bedrock Nova Lite with AWS Budget alerts at USD 1 and 5, and keeping the new-witness flag after witness deletion (`witness_was_new`).
- 2026-12-22 — Pablo approved: MIT license; "Doesn't match" replay in /demo; overall total on /v; landing labels (three-month illustration vs six-month sample); one real Bedrock letter from the demo account for the video. Asked the team to use the doubled Claude quota to improve the whole app and deploy.
- 2026-12-25 — Pablo approved the expansion plan (`plan-2026-12-25.md`), the signed certificate direction with its security work, and the practice room without an account. Creating the production signing key, merging and publishing still need his yes.
- 2026-12-25 — Pablo decided that a payment history request asks for fixed dates, not a period that moves with the day the link is opened (spec 018).
