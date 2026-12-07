# PRD: Constancia

- Status: draft (Pablo approves)
- Author: `product-manager` subagent · Date: 2026-12-07 (rev. 3: English, Colombia, caregiver
  persona, bilingual app, AI decision D4, ADR-002 accepted)
- Sources: `docs/product/ideation/r1-pm.md` (idea 1), `r2-originalidad-a.md`, `r2-originalidad-c.md`
  (Unforged), `r3-codex.md` (critique of Constancia), `r3-pm.md` (critique A1),
  `docs/decisions/ADR-001-plataforma-amplify.md` (accepted), `docs/decisions/ADR-002-arquitectura-constancia.md`
  (accepted) and `docs/architecture.md`.
- Platform: the new AWS Amplify (Gen 3), Basic plan (ADR-001). Postgres with RLS, managed Better
  Auth, Data API. Per ADR-002: all writes through Postgres functions (RPC), a static verifier page,
  a single SSR route handler for Bedrock, and a daily heartbeat (Lambda + EventBridge Scheduler).
- Reference country: **Colombia** (Colombian pesos, COP; personal data law: Ley 1581 de 2012).
- Language: the repo is in English. **The app is bilingual: English by default, with a complete
  Spanish (es-CO) translation for pilot users.**

---

## 1. In one sentence

Constancia is a **payment history confirmed by both parties** for people who earn a living from an
informal trade and are paid by several clients in cash, Nequi or Daviplata, with no pay slip: she
records each payment, the person who paid confirms it from their own account and, when she needs
it, she shares a certificate that a landlord can check on a phone.

**What we promise and what we don't** (from Codex's critique):
- We promise: **"payments confirmed by both parties"**. Each payment has an exact amount and date
  that the worker and the witness each confirmed from their own account.
- We do not promise "verified income". We do not verify legal identities or the origin of the
  money, and we cannot stop two people from agreeing to lie. The certificate says so in plain words
  on the page itself.

**What Constancia is not:** a care-management app. It never tracks patients, schedules,
medication or care tasks. It is about **the caregiver's proof of income**, nothing else (elderly-
care apps are a saturated theme in the Builder Center; see section 9).

## 2. Problem

Marisol is a caregiver in Bogotá. For 6 years she has looked after elderly people in three
different households, one or two 12-hour shifts a week in each, paid by a relative of the person
she cares for. She earns $110,000 (COP) per shift, sometimes in cash, sometimes by Nequi. When she
tries to rent an apartment, the landlord asks for an employment letter and the last three months
of pay slips. She has none. **That is the moment of loss**: she finds a co-signer she doesn't
have, pays several months in advance, or loses the apartment.

- In Colombia, **54.5 %** of employed people were informal in July–September 2026 (DANE, GEIH,
  technical bulletin of 13 Nov 2026). Business press put the number of informal workers above
  13 million (La República, DANE data for March–May 2026).
- Paid domestic work, where caregivers hired directly by households are usually classified
  [INFERENCE: to verify against GEIH occupational codes], employs about **739,181 people, 94.8 %
  women**, and **86.8 % work under a verbal agreement**, with no written contract (UGPP, using the
  GEIH of October 2024). No written contract means no employment letter and no pay slip.
- In Latin America and the Caribbean there are 14.6 M domestic workers, and more than 3 in 4 are
  informal (ILO, 2025). The pattern repeats across other trades.
- Today the only proof is the worker's word or loose Nequi screenshots, which can be edited and
  reused (exactly the problem Unforged starts from), and cash leaves no trace at all.
- What we **don't** know yet, and the pilot must measure: whether a landlord accepts this history
  as supporting evidence, and whether the people who pay agree to confirm.

## 3. Users

### 3.1 Target user (broadened)

**People with informal trades who are paid by several recurring clients or employers**, with no
written contract or pay slip, in cash or by digital wallet. Examples: caregiving, domestic work by
the day, sewing and alterations, childcare, trades (plumbing, painting, gardening), made-to-order
sales to regular clients.

What they share, and what defines the product:
1. **Repeated payments from the same people** (no repetition, no history; no payer, no witness).
2. **No document** that proves the income.
3. **A concrete moment of loss** when someone asks for that proof (renting, a loan, a child's
   school enrolment).

Out of scope: income from one-off, anonymous customers (street vendors): there is no recurring
witness to confirm.

### 3.2 Personas

The primary persona is **one person**: Marisol, a caregiver. Specs and the video are written for
her.

| Persona | Who | Wants | Fears |
|---|---|---|---|
| **Worker (owner)** | Marisol, 47, Bogotá. Caregiver for elderly people in 3 households, paid per shift. Low-end Android; uses WhatsApp and Nequi. Does not use email daily. Prefers Spanish. | Prove months of steady income without depending on someone "writing her a letter" | Upsetting the families who pay her; exposing how much she earns to anyone |
| **Witness (payer)** | Mrs. Patricia, daughter of the man Marisol looks after on Tuesdays; she pays each shift. In other trades, the regular client. | Help without signing a contract. **Have proof that she paid** | Leaving a trace of an employment relationship without social security contributions (in Colombia, households that hire by the day must contribute for those days; Decreto 2616 de 2013) |
| **Verifier (landlord)** | Mr. Ramírez rents out an apartment in Kennedy and asks for proof of income. | Know in 1 minute whether income is steady and who backs it | A forged document; wasting time |

**Pilot user (to be confirmed).** The first real user is a caregiver in Colombia with several
client households. Her details are not recorded in this repo. The protocol is the same for any
trade with recurring clients.

Rights: the worker **owns** the history. The witness only confirms what concerns them. The
verifier only sees what she chooses to share, for as long as she chooses.

## 4. Value proposition

- **Worker:** turns invisible payments into a certificate shared by link or QR, without asking
  anyone for a contract or a letter.
- **Witness:** two taps per payment, and they get their own proof that they paid (the hook is
  "this protects you", not "do me a favour").
- **Verifier:** a page understood in under 1 minute: how many months, how many payments confirmed
  by both parties, by how many distinct witnesses, and what it does **not** guarantee.

### Differentiation from Unforged (Builder Center, 02/10/2026)

Unforged already showed judges the "evidence → verifiable receipt → chained ledger" pattern, with
the bank's DKIM signature and KMS-signed receipts. **We do not present the hash chain as new**, and
the article cites Unforged explicitly.

| | Unforged | Constancia |
|---|---|---|
| What it proves | That **one** deposit existed (the bank's email says so) | That **two people** acknowledge the same payment, month after month |
| Parties | Unilateral (seller) | Bilateral: two accounts confirm each payment |
| Cash | No (needs the bank email) | Yes: designed for payments with no bank trail |
| Corrections and disagreement | None | Immutable versions: a correction creates a new version that needs both confirmations again; disagreement stays visible |
| Output | One receipt per payment | A **longitudinal history** turned into a certificate with **selective disclosure** and expiry |
| Data owner | The seller | The worker; the witness only sees their own payments |

## 5. Success metrics

### Real pilot (14 Dec 2026 – 10 Jan 2027)

Participants: the pilot user (to be confirmed), at least 2 client households as witnesses and
1 landlord (or someone who decides rentals). All real, with written authorization to process their
data (Ley 1581 de 2012) and to appear in the video and article.

| Id | Metric | Target | How measured |
|---|---|---|---|
| M1 | Real payments recorded | ≥ 8 | Count in the database |
| M2 | Payments confirmed by the witness within 48 h | ≥ 80 % | `declarado_en` vs. time of the witness's confirmation |
| M3 | Witness time to confirm a payment (from opening the link) | Median ≤ 30 s | UI events |
| M4 | The worker records a payment alone, unassisted | Yes, from the 2nd payment | Observation + short interview |
| M5 | The landlord understands the certificate | Answers 3 of 3 questions right (months, no. of confirmed payments, what it doesn't guarantee) in ≤ 60 s | Guided test, recorded |
| M6 | **The landlord would accept it as supporting evidence** | Yes/no + reason, quoted verbatim | Interview. **This is the product test**: if the answer is no, we report it anyway |
| M7 | Corrections that keep earlier confirmations | 0 | Integrity tests (spec 004) |
| M8 | Pilot participants who complete their flow in Spanish without an untranslated string | 100 % | Observation + i18n completeness test |

### Hackathon delivery
- The app answers at the public URL throughout judging (daily heartbeat and human on-call,
  ADR-002 §9).
- Operating cost stated in the article: USD 0 on Amplify Basic plus capped Bedrock
  (≈ USD 0.07/month, worst case < USD 1 for the letter; screenshot reading adds a cost still to be
  confirmed).

## 6. MVP scope

| Spec | Feature | Priority |
|---|---|---|
| 001 | Passwordless accounts (6-digit email code) and worker–witness link by invitation | Must |
| 002 | Payment recorded as an immutable version (COP default, time zone in profile) | Must |
| 003 | Confirmation, rejection and correction by the witness | Must |
| 004 | Integrity: append-only history and verifiable chain (native SHA-256, RFC 8785 canonical JSON) | Must |
| 005 | Shareable certificate: period, witnesses, expiry, revocation and digest; `/v#t=<token>` link | Must |
| 006 | Verifier view: static, reduced public page | Must |
| 008 | **AI reference letter** generated from an issued certificate (Bedrock) | Must (core). **Spec still to be written**; design in `docs/architecture.md` §6.1 |
| 007 | AI-assisted reading of a payment screenshot (Bedrock) | Should: built only after the core (001–006 + 008) is green |

**Cross-cutting requirement: bilingual app.** Every user-facing string exists in English
(default) and Spanish (es-CO), with no fallback gaps. The language is chosen per user and can be
switched at any time. Amounts and dates are formatted for the active locale. Certificate content
and its digest are language-independent (only labels are translated). The AI letter is generated
in the language the worker chooses.

**AI decision (D4, ADR-002): resolved by Pablo — both.** The reference letter is core MVP; screenshot
reading (spec 007) comes after the core. Both share the same controls: one pinned model,
per-user and global daily quotas in Postgres, an `AI_ENABLED` switch, a deterministic fallback and
an AWS Budget. The letter's guardrail: the model writes text with placeholders and code inserts
every figure; any digit in model output is rejected, so the letter cannot claim more than the
certificate says.

## 7. Out of scope (not built, even if asked)

- Anything about managing care: patients, schedules, medication, care plans, family coordination.
- Moving money, charging, or integrating with Nequi, Daviplata, Bancolombia or other banks.
- Legal identity verification (cédula, biometrics) or legal validity of the certificate.
- Credit scores, "scores" or averages that look like a financial report.
- A payment model for verifiers (described in the article as a hypothesis, not built).
- Push, SMS or automatic WhatsApp notifications: the worker shares links from her own WhatsApp.
- Real time: the Basic plan has no subscriptions. Views refresh on reload or with short polling.
- External root of trust (bank DKIM emails, like Unforged), a daily public anchor of the chain,
  and Ed25519 signing of the certificate (D3 of ADR-002): good later ideas, not in this timeline.
- Languages other than English and Spanish (es-CO); native app.

## 8. Video story (3 min)

The video is narrated in English; Marisol, Mrs. Patricia and the landlord speak Spanish with
English subtitles, and the app is shown in Spanish (es-CO) with a brief switch to English.

| Time | Scene | What it shows |
|---|---|---|
| 0:00–0:20 | Marisol (or the pilot user, or her voice) in front of the landlord: "Six years caring for people and not a single pay slip." DANE figure on screen: 54.5 % informality. | Problem and a nameable user |
| 0:20–0:50 | Marisol's phone: records "$110,000, Tuesday 16 Dec, cash". Mrs. Patricia's phone: opens the WhatsApp link, signs in with the 6-digit code, sees the payment and taps "Confirm". The payment becomes "confirmed by both". | The bilateral protocol |
| 0:50–1:25 | **Disagreement on two phones:** Marisol records $120,000; Mrs. Patricia taps "Doesn't match, it was $110,000". Version 2 is created; Marisol confirms it. Version 1 is still visible and no longer counts. | Immutable versions (the key moment per Codex) |
| 1:25–1:50 | Marisol picks "last 3 months, 2 witnesses, valid 30 days", shares the QR by WhatsApp and generates the reference letter. | Selective disclosure, expiry and the AI letter |
| 1:50–2:20 | The landlord scans: "13 weeks, 24 payments confirmed by both parties, 2 distinct witnesses". "What this means / what it doesn't" box. The code on paper matches the screen. | Reduced view and checkable integrity |
| 2:20–2:45 | Diagram: new Amplify → Postgres with RLS, functions and append-only tables, passwordless Better Auth, Data API; static verifier on the CDN; Bedrock writes words, never numbers. Cost ≈ USD 0. Honest mention: "Unforged proves a payment existed; we prove two people acknowledge it." | Technical execution and originality |
| 2:45–3:00 | Pilot result: the landlord's verbatim quote (M6) and figures M1–M2. Close. | Impact measured, not promised |

Rule: **we do not tamper with the database on camera** (Codex: it distracts and raises "what
about the operator?").

## 9. Category recommendation: **#social-good**

1. **The impact we can measure is social, not commercial.** The pilot measures whether a person
   with an informal trade gets evidence a landlord would accept (M6). #commercial-potential would
   need evidence that someone pays (a verifier or lender), which we won't have in 4 weeks.
2. **The impact criterion (25 %) rewards a concrete, large population.** More than half of
   Colombia's workers are informal (54.5 %, DANE) and 86.8 % of domestic work is verbal
   (UGPP/GEIH): an inclusion figure with a real country and user.
3. **The risk of #social-good is saturation** (elderly people, scams, letters, sign language; see
   the blacklist). Our user is a caregiver, which sits next to the saturated elderly-care theme:
   we neutralise it by never touching care management and by framing every scene around her
   income proof. The adjacent theme (verifiable payments: Unforged, PayProof AI, KabadiWala) is
   handled by the table in section 4.
4. **When to switch to #commercial-potential:** if before 10 Jan a fintech, cooperative or
   real-estate agency states in writing that it would pay for verification. Pablo decides.

## 10. Product risks

| Risk | Mitigation |
|---|---|
| The payer doesn't want to leave a trace | "This protects you" hook; the witness only sees their own payments; explicitly accepts the name shown for them; can leave the link (past confirmations are kept) |
| Collusion: two accounts confirm a fake payment | Not promised. The certificate shows how many distinct witnesses there are and how old each account is |
| The operator rewrites history | Append-only tables at database level (spec 004) and the printed digest on an exported certificate (spec 005): the paper in the landlord's hands is a copy we don't control |
| No real pilot, or it slips | The video says "simulation with actors" and M6 stays an open question. Impact drops: the biggest delivery risk |
| Reads as "another elderly-care app" | Section 1 and 7 boundaries; video and article lead with income proof and the landlord, never with the patient |
| The AI letter overstates the evidence | No digits from the model; figures inserted by code from the frozen certificate; fallback template; letter states the same "what it doesn't mean" |
| Backend pauses during judging | Daily heartbeat, static verifier that loads without the backend, human on-call (ADR-002 §9) |
| Personal and income data (Ley 1581 de 2012) | Prior, express and informed authorization from each data subject (worker and witness) at sign-up and when accepting a link, with a privacy notice and purpose; RLS per relationship; the verifier sees aggregates, never single payments; certificates expire and can be revoked |
| Right to deletion (Ley 1581) vs. an append-only history | **Open, question for Pablo.** Payment versions are never deleted by design; we must decide what happens if a data subject asks for deletion (e.g., anonymise the profile and revoke her certificates) |
| Incomplete Spanish translation in the pilot | i18n completeness test in CI (spec 001 AC-14); pilot runs in es-CO |
