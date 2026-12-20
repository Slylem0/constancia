# Brief: judge-demo-spec — product manager (Codex)

Preamble: read and adopt `.claude/agents/product-manager.md` (role), then `AGENTS.md`.

## Goal

`docs/specs/012-judge-demo.md` exists as a **draft** (status: draft) with verifiable acceptance criteria, ready for Pablo to approve. No code.

## Problem (from the orchestrator's live walkthrough, 2026-12-20)

A judge can see the landing and a sample certificate without an account, but cannot experience the two strongest parts without creating one: (1) the two-party confirmation flow and (2) the AI reference letter (Bedrock Nova Lite, spec 008). The sample certificate is also thin: "Demo Worker", 5 payments over 2 months, both clients flagged "new account".

## What the spec must decide (offer options + a recommendation for each)

1. **One-click demo.** A "Try the demo" button on the landing that opens the signed-in app as a demo worker without email/password. Options: (a) shared read-only demo session; (b) a fresh throwaway demo workspace per visitor that resets (e.g. 24 h TTL); (c) a scripted guided tour over static fixtures with no backend writes. Weigh security (RLS, abuse, Bedrock cost cap: 100 calls/day global, spec 008), the Basic plan, data-protection (no personal data; Law 1581), and the honesty rules in `docs/legal/risks.md` §2. Must also let the judge switch to the client role to confirm a payment.
2. **Richer synthetic demo history** for the public sample certificate: ~6 months, ~20 payments, two clients (one older account so not every client shows the "new account" flag), one dispute that was corrected and re-confirmed, believable synthetic names clearly marked demo (reuse "Marisol"/"Doña Luz" from the landing story). Production re-seeding needs Pablo's explicit go; say so in the spec.
3. **AI letter visible to judges** without spending Bedrock per visitor: e.g. show a pre-generated letter on the demo, generated once and stored, with the "AI wrote the words, code inserted every number" explanation.

Read: `docs/specs/001…011` (esp. 001, 003, 005, 006, 008, 010, 011), `docs/decisions/` (ADR-001/002/003), `docs/ops/demo.md`, `docs/legal/risks.md`, `docs/team/judging/2026-12-20.md`, `docs/hackathon/requirements.md`.

## Files you may edit

`docs/specs/012-judge-demo.md` (new) and one row appended to `docs/team/pending-decisions.md` (date 2026-12-20, who PM, question "Approve spec 012", recommendation, status Pending).

## Delivery

"Delivery" block from AGENTS.md. Include a short "Effort and risk" table per option. You cannot commit; leave changes uncommitted.
