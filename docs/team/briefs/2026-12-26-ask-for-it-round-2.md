# Brief: ask-for-it, round 2 (Codex)

Spec: `docs/specs/018-ask-for-it.md` on the `ask-for-it` branch. First brief: `2026-12-25-ask-for-it.md`.
State and rules: `docs/team/handoff.md`.

Round 2. The logic is right: nothing stored, exact consent, old previews discarded. I reran everything (195 unit, 16 e2e), added five minutes of clock tolerance and committed cc8406b. What is missing is design: today it reads as a settings form. Same files, same rules, work alone until done, do not merge or deploy.

0. PRODUCT OWNER DECISION, do this first. The period asked for is fixed, not relative. The link carries an exact start and end date, so it means the same whichever day it is opened. "The last 6 months" disappears everywhere, including titles.
   - /ask offers two date fields, From and To, prefilled with the last complete six calendar months. Shortcuts for 3, 6 and 12 complete months only fill in the dates. Always show the written dates, for example "June 1 to November 30, 2026".
   - New fragment version, #v2.YYYYMMDD.YYYYMMDD.days.unixSeconds. Reject impossible dates, start after end, an end in the future, and periods longer than the certificate functions already accept (read the migrations and reuse that limit). Work out "today" in the project's Bogota zone. Nothing was published with v1, so remove it, and give v1 links the normal invalid message.
   - The worker sees the exact dates in the question. They can only narrow the period inside the requested dates, never widen it, and the sheet and issued certificate use exactly the dates shown. Totals must count only payments inside those dates, including partial first and last months.
   - The deadline to answer also shows as a fixed date and stays separate from the period, so the two cannot be confused.
   - Update AC-1, AC-2, AC-4, AC-5 and the technical notes in spec 018. Tests: the same link opened on two different days in two different months gives the same period; month ends; a leap day; a time zone where it is already tomorrow; partial months.
1. /ask is a conversation, not a form. Replace both selects with one sentence whose choices are visible (paper tabs: 1, 3 or 7 days to answer; the period as described in point 0), with a live preview beside it of the exact note the worker will receive.
2. On /share the arriving question must look like a note placed on top of the worker's own sheet. Without an account, lead with one clear primary action. A failed or missing connection must not put a red error between the visitor and the fictional trial.
3. Trimming is the memorable moment. When a month or a person is removed, the paper visibly gets shorter along a tear line and the total changes once, under 400 ms, with an instant reduced-motion version. Whole months removed must be tappable on the sheet itself, with the labelled controls kept for keyboard and screen readers.
4. State what the reader will NOT see (people and months left out), only on the worker's screen, never on the result.
5. The sample result must open as a finished sheet marked fictional, with a way back to ask again. Its heading is now an apology ("Fictional example only"). Lead with what was shared, then the label.
6. Link text wraps mid-word on phones. Show a short readable link and keep the full address on the copy button and href.
7. Shorter dates: day, month and hour, no seconds.

Keep both languages, 360 px, keyboard, axe clean and existing tests intact, except those that assert the relative period, which must now assert the fixed one. Update spec 018 first, write failing tests for the new behaviour, run npm run check and tests/e2e/ask.spec.ts, attach screenshots at 390 and 1280, and list the three weakest points.
