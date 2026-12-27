---
id: 023
title: One story from landing to every trial
status: approved
author: product
date: 2026-12-27
---

# One story from landing to every trial

## Problem
`/live`, `/say`, `/ask`, `/check` and `/format` work, but no page leads to them. A visitor who reads the
landing leaves without seeing Postgres refuse an old amount on a second phone.

## User and context
A judge or a worker arriving with no context, on a phone or a laptop, in English or Spanish.

## Scope
**In:** one landing section after the story, links between the trials, the end of the demo, one explanation
in the certificates screen, four Help answers, the sitemap, and the README, article and video script.
**Out:** the hero, the story scenes and their motion, `/changes`, new product behavior, the database.

## Acceptance criteria
- **AC-1** — Given the landing, when a visitor passes the story, then one section follows a single payment
  in this order: `/say`, `/live`, `/ask`, `/check`. The two-phone picture is its largest element. `/demo` is
  still the first action of the page.
- **AC-2** — Given that section, when it is read, then it says the people and amounts are invented and that
  only samples are signed today.
- **AC-3** — Given the sentence shown for `/say`, when it is typed there, then all four details are read and
  the amount is the one the two phones start from.
- **AC-4** — Given the last step of `/demo`, when it appears, then a link leads to `/live`. Where the
  certificate letter is shown, a link leads to `/check`. The existing last action does not change.
- **AC-5** — Given `/live`, `/say`, `/ask`, `/check` or `/format`, when a visitor looks for a way on, then the
  page offers the next step (say, live, ask, check, demo) and a way home. `/format` is reached from `/check`
  and the README only.
- **AC-6** — Given a chosen language, when a visitor follows these links, then the next page uses it.
- **AC-7** — Given the certificates screen, when a worker reads it, then it explains that a landlord can send
  a request from `/ask`, with a link.
- **AC-8** — Given Help without scripts, when it opens, then it has twelve answers (this replaces the count in
  spec 022 AC-1). The new ones cover saved drafts, listening, a landlord's request and checking a
  certificate offline. Every quoted button exists with that exact name in the same language.
- **AC-9** — Given the sitemap, when it is read, then it lists the five pages.
- **AC-10** — Given the changed pages in both languages, when checked at 360 px, then axe finds nothing and
  nothing scrolls sideways. Every new link works by keyboard, and the section has no motion.
- **AC-11** — Given the README, article and script, when compared, then all three show the refused amount on
  two phones and the offline check, and none claims that real certificates are signed. The article has at
  least 500 words, and the video ends before 2:50.

## Design and technical notes
The section is static HTML. It reuses the amounts that `/live` offers, USD 45 and USD 50 in English or COP 45,000 and COP 50,000 in Spanish. The confirmed
carbon copy never appears in it, because at the moment of the refusal nobody has confirmed. Red marks only
the refusal and the changed certificate figure. Links are quiet, except the one to `/live`. Existing tests
allow one link inside `/share` results and one `/demo` link in `/live`, so those keep their own exits.

## Demo
Scroll past the story, open `/live`, play both roles, and follow the next step until you are home again.
