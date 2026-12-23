# Build log

Source material for the article, including "aha" moments, mistakes, lessons, and actual numbers.

## 2026-12-07

- We started by setting up the agent team (PM, researcher, design, AWS architect, Codex
  engineers, QA, and content) and its engineering harness (specs with acceptance criteria,
  TDD, and versioned briefs). The team's first assignment was to choose the idea.
- Four agents worked in parallel (Codex, Hermes, PM, and designer) and generated 32 ideas. The
  originality check ruled out most of them. The judges had already seen elder care, scam
  prevention, and official-letter projects. **Aha moment** — the ideas that held up were
  trust protocols between people, enforced by the architecture. Constancia won.
- Hermes found that the hackathon calls for the *new* Amplify (Gen 3, announced November 30).
  We would have built on Gen 2 otherwise.

## 2026-12-22

- **What changed live.** The landing hero now states the correction rule ("If anyone changes the
  amount, both of you confirm again. Until then, it doesn't count.", spec 011 rev. 7). The guided
  demo gained a "Doesn't match" path (spec 012 AC-12): Doña Luz sends COP 90,000, December counts
  zero while version 2 waits, and the payment counts once after Marisol confirms. The verifier shows
  confirmed totals by currency (spec 006 AC-18) and a recovery action on every error (rev. 7).
  Security headers, a branded 404 and robots/sitemap shipped under ADR-005, and the repo is MIT.
- **Mock judging: 7.0 → 7.5.** Communication gained the most (+1.0), because a judge can now make
  the correction instead of reading about it. Impact stayed at 6.0: no real pilot users yet.
- **The costliest confusion it found.** The article told judges about a June correction, while the
  interactive choice changed December and the certificate covered June–November only. The README,
  article and video script now open with one linked instruction for December, label June 15 as saved
  history and state the six-month cutoff.
- **Orchestration.** The orchestrator turned the mock judging's ranked list into briefs the same day:
  implementation agents built the demo, verifier and platform changes against approved spec revisions,
  each through QA before merge, while this content pass and a demo-polish pass ran in parallel on
  separate files.

## 2026-12-23 — A copy change broke a test nobody listed

A Codex agent made the generic worker copy gender-neutral ("make to her" became "make to them"). It ran the five e2e suites its brief named, all green, and the merge passed `npm run check`. CI's full run then failed: `tests/e2e/core.spec.ts` asserted the old invitation heading. Production was fine; the test was stale. Fix: the brief template now requires grepping `tests/` for every changed catalog string and running the full Playwright suite whenever existing strings change.
