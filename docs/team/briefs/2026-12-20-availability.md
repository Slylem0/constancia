# Brief: availability — devops/SRE (Codex)

Preamble: read and adopt `docs/team/roles/devops-sre.md`.

## Goal

`docs/ops/evidence/availability.md` gives judges dated, verifiable evidence that the live app stays up through judging (mock judging 2026-12-20, change #10), and README links to it.

## Context

- Keep-alive: `.github/workflows/keep-alive.yml` (daily, external GitHub Actions). Read its recent runs anonymously with `gh run list --workflow keep-alive.yml --limit 14 --json ...` (read only; do not trigger, re-run or edit workflows).
- Gen 3 evidence: `docs/ops/evidence/2026-12-10-gen3.md`; demo runbook `docs/ops/demo.md`; ADR-002 D9.
- Do a fresh anonymous check now: curl `/` and `/v` (status, time), and a headless Chromium render of the README demo certificate link, confirming the visible totals (not just HTTP 200). Read only, never sign in.

## Content of availability.md

1. Table of the last 7–14 keep-alive runs: date, conclusion, duration, link. Report gaps or failures plainly.
2. Today's anonymous check (date/time UTC, status codes, latency, rendered totals seen).
3. What is and isn't proven: HTTP shell vs. backend data; the Basic plan pause behaviour stays "not tested" unless you find evidence.
4. Recovery steps if the demo certificate stops rendering (link `docs/ops/demo.md`, don't duplicate it).

Add one line in README.md "Status" (or "Operating cost") linking to it. Do not link to `docs/team/judging/*` anywhere.

## Files you may edit

`docs/ops/evidence/availability.md` (new), `README.md` (one line), `docs/ops/demo.md` (only if recovery steps are missing).

## Delivery

"Delivery" block from AGENTS.md with `npm run check` output. You cannot commit; leave changes uncommitted.
