# Decisions pending with Pablo

Queue of nonblocking questions. Record date, who is asking, question, options, recommendation,
and what changes. Move answered questions to the Decisions made section of `agenda.md`.

| Date | Who | Question | Recommendation | Status |
|---|---|---|---|---|
| 2026-12-07 | Architect | Approve ADR-001 for the new Amplify (Gen 3) on Basic | Approve | ✅ Approved |
| 2026-12-07 | PM | Which category, #social-good or #commercial-potential? | (PM makes the case in the PRD) | Pending |
| 2026-12-07 | Orchestrator | May the team merge to `main` on its own when the gates pass? | Yes | ✅ Yes |
| 2026-12-07 | PM | Approve specs 001–010 | Approve | ✅ Approved 2026-12-08 (all ten) |
| 2026-12-07 | PM | What does AI do? | — | ✅ Both reference letter (core) and screenshot reading (spec 007, after core) |
| 2026-12-07 | PM | Which reference country? | — | ✅ Colombia (COP, Law 1581) |
| 2026-12-07 | PM / UX research | Pilot with Pablo's mother, 2 employers, and 1 landlord starting December 14 | His mother works informally in Colombia (occupation to confirm) | Caregiving ✅ · witnesses to confirm |
| 2026-12-07 | Architect | Approve ADR-002 (D1–D9) and resolve D4. AI reference letter or screenshot reading (spec 007)? | Approve | ✅ Approved |
| 2026-12-07 | DevOps | Access to the AWS account, update AWS CLI for Gen 3, and install the Amplify skill | Needed for the spike | ✅ Authorized on the free plan. Confirm before spending or making an irreversible deletion. |
| 2026-12-08 | Legal / PM | Who is the data controller for the pilot? | Pablo, with a dedicated mailbox | ✅ Pablo; contact: his personal email (2026-12-08) |
| 2026-12-08 | PM | Does the pilot worker use email on her phone (OTP sign-in)? | — | ✅ Yes, email OTP stays |
| 2026-12-08 | PM / Legal | R1 labor exposure of client households | Honest notice in the witness flow + Colombian labor lawyer reads it before Dec 14 | ✅ Approved (Pablo arranges the lawyer) |
| 2026-12-08 | PM | Keep the "new witness account" flag even though every pilot witness will show it | Keep | ✅ Keep |
| 2026-12-08 | PM | Terms clause: confirmations stay in the other party's record after deletion | As drafted in spec 009 | ✅ Approved |
| 2026-12-08 | PM | Differentiation vs La Jefa / Meu Acerto (two-party confirmation is not new) | Lead with the QR-verifiable constancia and the caregiver case | ✅ Approved |
| 2026-12-08 | PM | Category tag | #social-good | ✅ Approved with "approve all" |
| 2026-12-09 | Legal / PM | Run the pilot with real data or demo data, after the AI legal opinion's gates? | Demo first | ✅ Demo data for the hackathon; real pilot only after the gates in `docs/legal/legal-opinion.md` |
| 2026-12-09 | Legal / PM | Amend spec 009: on account deletion, the person's confirmations are erased or anonymized (no Terms-based retention of linkable data) | Yes | ✅ Approved |
| 2026-12-09 | Legal | Controller address and phone for the privacy notice | — | ✅ Provided by Pablo (city to confirm) |
| 2026-12-09 | Architect | ADR-003 two-step account deletion; AC-4 promise becomes "immediately, or within 24 h if a temporary failure occurs" | Accept | ✅ Accepted |
| 2026-12-09 | Orchestrator | Enable Bedrock (Nova Lite) in production for spec 008 and create the AWS Budget alerts at USD 1 and 5 (≈ USD 0.07/month, cap < USD 1) | Yes, after spec 008 merges | ✅ Approved 2026-12-09 |
| 2026-12-09 | Security / PM | Sock-puppet witness: a worker can confirm her own payments with a second account and then delete it; the certificate then shows "Former witness" and loses the "new witness account" flag (spec 009 AC-17). Keep a non-identifying `witness_was_new` boolean on the link before erasure and keep showing the flag? | Yes (no personal data kept; preserves the trust signal for verifiers). Small spec 009 amendment + one migration | ✅ Approved 2026-12-09 (spec 009 rev. 7) |
| 2026-12-09 | Orchestrator | Approve spec 011 (public landing at `/` with "See a sample certificate", sign-in secondary) — mock judging's #2 change | Approve | ✅ Approved 2026-12-09 |
| 2026-12-09 | Orchestrator | Run the spec 010 demo seed once against production (3 `+constancia-demo` accounts, synthetic payments, one public demo certificate for judges) | Yes, right after the next deploy | ✅ Approved 2026-12-09 |
| 2026-12-09 | Orchestrator / UX research | Impact evidence: 5 caregivers or domestic workers and 3 landlords try the demo certificate this week (`usability-test.md`), answers recorded without personal data | Yes; Pablo recruits, the team prepares the script | Pending |
| 2026-12-09 | Orchestrator | Deploy `main` to production (specs 008 and 009 are merged, not live) | Yes | ✅ Approved 2026-12-09 |
| 2026-12-20 | PM | Approve spec 012 | Approve the simulated role switch, six-month synthetic certificate and saved bilingual AI examples. Defer production re-seeding to separate explicit approval. | ✅ Approved 2026-12-21 (production re-seeding still needs a separate ok) |

## 2026-12-21 · After the 7.0/10 mock judging

1. ✅ 2026-12-22 Approved. **Let judges press "Doesn't match" in `/demo`?** New behaviour, about 9 h of estimated work, before the January 3 freeze. Recommended: yes, it shows the most original rule. Without it the tour only shows a finished correction.
2. ✅ 2026-12-22 Approved. **Show the overall total ("20 confirmed payments · COP 2,000,000") above the table on `/v`?** Small addition to spec 006. Recommended: yes. Without it a landlord adds up the months.
3. ✅ 2026-12-22 Approved. **Allow one real Bedrock letter from the demo account for the video?** Costs a fraction of a cent. Recommended: yes. Without it the video shows the standard text.
4. ✅ 2026-12-22 MIT. **Blocking: which open-source license?** The official rules require a public repository under an OSI-approved license, and ours has none. Recommended: MIT, short and widely known. It lets anyone reuse the code, and copies already taken under it stay licensed.
