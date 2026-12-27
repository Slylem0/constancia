---
id: 024
title: Dark mode
status: approved
author: ux-designer
date: 2026-12-27
---

# Dark mode

## Problem
Constancia is always light. A worker who writes down a payment at night, or whose phone is set to dark, gets
a white page. DESIGN.md left dark mode out of the MVP; Pablo has now asked for it, "respecting the lighting
and the page, without breaking anything".

## User and context
A worker or a payer on a phone, often in the evening, and a judge whose laptop is set to dark.

## Scope
**In:** a theme choice next to the language choice, dark values for the color tokens, the drawings of the
landing, the demo, every public page and the signed-in app, and the browser's own surfaces.
**Out:** light mode (unchanged), printed and exported documents (always light), copy, layout and motion,
the install icon and splash screen, a theme saved in the account.

## Acceptance criteria
- **AC-1** — Given any page with a language control, when the theme control beside it is opened, then it offers
  System, Light and Dark in the page's language. It works with the keyboard, says its current value to a
  screen reader, and every target is at least 48 px. This holds in the signed-in app, on phones too.
- **AC-2** — Given no choice, then the page follows the device, also when the device changes while the page
  is open. Given a choice, when any page of the site is opened later in that browser, then it is kept. Given
  blocked storage or an unknown stored value, then the page works and uses System. Nothing is stored until
  the person chooses.
- **AC-3** — Given a stored choice, when a page loads, then its first paint already has that theme and React
  reports no hydration error. Given no JavaScript, then the device preference applies.
- **AC-4** — Given dark, then text, controls, focus rings and the four truth states meet WCAG AA, measured on
  the tokens in a unit test and by axe on every public page and the main signed-in screens.
- **AC-5** — Given dark, then the hero, every scene of the scroll story (wide and phone) and the demo are
  legible, with the light still coming from the top left. Motion timing and layout do not change.
- **AC-6** — Given dark, then every QR code is dark on light with its quiet zone. Printed pages, exported
  certificates and the letter are light.
- **AC-7** — Given light, then every page looks as it did before this spec, apart from the new control.
- **AC-8** — Given either theme, then native controls and scrollbars (`color-scheme`) and the browser bar
  (`theme-color`) match it.

## Design and technical notes
- **Concept.** The table goes dark and the paper on it stays the lightest surface: page < sheet < raised. The
  carbon copy stays a blue sheet behind what both parties confirmed. Sheets catch a thin light on their top
  and left edges, because a dark shadow alone cannot separate paper from a dark table.
- **Tokens.** Dark is only a second set of values in `src/app/tokens.css`. Colors that used to be written in
  components (phone, camera scene, Google button, panels, symbol) became tokens whose light value is the old
  color. A dark drawing never needs its own rule.
- **Selection.** `<html data-theme="light|dark">` exists only after an explicit choice; without it CSS follows
  `prefers-color-scheme`. So the live change and the page without JavaScript need no code. The dark values
  appear twice (media query and attribute) and a unit test keeps the copies equal. `light-dark()` was
  rejected: iPhones that stay on iOS 16 would lose every color.
- **Print.** Both dark blocks apply to `screen` only, so paper is light without a print rule.
- **First paint.** A short inline script in `<head>` sets the attribute. The content security policy already
  allows inline scripts and does not change.
- **Storage.** `localStorage['constancia.theme']` holds `light` or `dark`. System removes the key.

## Demo
Open the public URL, choose Dark beside the language, and scroll the story. Print a certificate: it is light.
