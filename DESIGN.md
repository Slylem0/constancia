# DESIGN.md: Constancia

Base design system. Executable tokens: `design/prototypes/tokens.css`.
Reference prototypes (open them straight from disk):
- `design/prototypes/verifier.html` with states `#match`, `#weak` and `#mismatch`
- `design/prototypes/certificate.html`
- add `?lang=es-CO` to either page, or use the language switch

User flows: `docs/product/flows.md`.

---

## 1. Concept: the carbon-copy receipt book

Across Latin America, a real receipt is written in a *talonario* with carbon paper: the original
goes to the person who pays, the blue carbon copy stays with the person who gets paid. **Two
sheets, two parties, one payment.** Constancia does the same thing with one tap on a phone.

That image organizes the whole system:

- **Confirmed by both parties** = a sheet with its carbon copy behind it (offset down and to
  the right, in `--carbon-copy`).
- **Declared by one party** = a single sheet with a dashed edge. It isn't "bad"; it is weaker
  evidence, and it looks weaker.
- **Mismatch** = a torn sheet (zigzag edge). The only red in the system.

The carbon copy is the memorable element. It is never decoration: it appears only where there
really are two confirmations. If a component doesn't represent something both parties
confirmed, it has no copy.

### Who it is for
The first real user is **a caregiver in Colombia** (*cuidadora de personas*) who works for
several clients, usually families who hire her to look after a relative. She is paid in cash,
Nequi or Daviplata, and has no payslips. Constancia is **proof of her income**: a record of
payments she owns, co-signed by the people who paid her.

**Out of scope, by design:** Constancia does not manage care. No shifts, tasks, medication,
notes about the person cared for, or health data. The only facts are: who paid, how much, when,
and how. This keeps the product focused and keeps sensitive third-party data out of the record.

### Name
We keep **Constancia**. In Spanish, a *constancia* is a document that attests to something
(*constancia de trabajo*), it also means perseverance, and it echoes *constar*: "to be on
record". All three fit. It works as a proper name in English, so it is not translated. The
wordmark is lowercase, **constancia**: an everyday word, not an institution.

### What we are not
- Not a government or bank seal: no coats of arms, no round stamps with stars, no banknote
  guilloches, no gold. The document says so in its footer.
- Not "fintech": no gradients, no floating credit cards, no neon green.
- Not an app "for poor people": no childish illustrations, no charity tone. It is a serious
  document its owner is proud of.

---

## 2. Languages

Fictional screens use USD in English and COP in Spanish (spec 025). The public database certificate and real payments keep their original currencies.

The app is bilingual from day one:

| Locale | Role |
|---|---|
| `en` | **Default locale.** What judges, the video and the README see. |
| `es-CO` | **Full translation** for the real pilot users in Colombia. Not a partial or machine translation: every screen, email, SMS, PDF and error. |

Rules:
- Every string lives in a message catalog keyed by id. No user-facing text in code.
- The language switch is real UI on every screen: a text link showing the *other* language in
  its own name ("Español" / "English"). The choice is remembered per browser.
- The **verifier page follows the viewer's language**, not the worker's: a landlord in Bogotá
  reads Spanish even if the worker's app is in English.
- The **certificate is issued in one language**, chosen when it is created (default: the
  worker's current language). Its verification page can still be read in either language.
- Money, dates and numbers always come from `Intl` with the active locale. **The currency
  belongs to the record (COP), not to the language:**
  - `en`: `COP 1,850,000`, `January 2, 2027`
  - `es-CO`: `$ 1.850.000`, `2 de enero de 2027`
  - No decimals for COP.
- Design with 30 % length headroom. Spanish runs longer than English. No fixed-width buttons.
- See `design/prototypes/i18n.js` for the prototype helper. The real app should use a proper
  catalog library; that choice belongs to the architect.

---

## 3. Voice and tone

We write like a trusted person who knows paperwork: clear, respectful, no jargon.

| Rule | Do | Don't |
|---|---|---|
| Concrete verbs, short sentences | "Confirm you paid USD 450 on October 14" | "Validate the pending transaction" |
| Say what is verified and what isn't | "Confirmed by both parties" | "Verified income", "official certificate" |
| Name things the way people do | "document fingerprint" | "hash", "digest", "chain" |
| Errors say what happened and what to do | "No connection. Your payment is saved on this phone and will be sent automatically." | "Network error" |
| No blame in a mismatch | "This document doesn't match the record" | "Forged document", "fraud" |
| An action keeps its name through the flow | button "Confirm payment" → message "Payment confirmed" | "Submit" → "Done" |

**Spanish (es-CO) register:** *tú*, consistent with Nequi and Daviplata, which our users already
use. To validate with the pilot user: some older clients may expect *usted*. If so, switch the
whole es-CO catalog, never mix.

### Reserved words
Each has one meaning across the product and is translated once, never paraphrased:

| Concept | en | es-CO |
|---|---|---|
| Recorded by one party and approved by the other, each from their own account | **confirmed** (by both parties) | **confirmado** (por las dos partes) |
| Recorded by one party; the other hasn't confirmed yet | **declared** | **declarado** |
| The other party said it isn't right, with a reason | **disputed** | **en desacuerdo** |
| A new version exists, confirmed again by both; the old one stays visible | **corrected** | **corregido** |
| A shared document differs from the record | **doesn't match** | **no coincide** |
| The person who paid the worker | **client** | **cliente** |
| The verification code printed on the certificate | **document fingerprint** | **huella del documento** |

We never promise "verified income". We say "payments confirmed by both parties" (see the round 3
critique, `docs/product/ideation/r3-codex.md`). We never say "false" or "fraud".

---

## 4. Tokens

### Color

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--paper` | `#FBFBF8` | page background | — |
| `--sheet` | `#FFFFFF` | surfaces: receipt, document | — |
| `--ink` | `#1B2140` | primary text, symbol | 15.1:1 on paper |
| `--ink-2` | `#4A5070` | secondary text | 7.6:1 |
| `--ink-3` | `#6B7090` | non-essential text, 16px and up only | 4.7:1 |
| `--rule` / `--rule-strong` | `#D9DBE5` / `#B4B8CC` | ruled lines, borders | — |
| `--carbon` | `#3634A8` | brand and primary action (the blue of carbon paper) | 9.5:1 on white |
| `--carbon-copy` | `#C9CBF2` | the copy behind confirmed things. **Only** there | decorative |
| `--carbon-tint` | `#EEEEFB` | pill backgrounds, secondary button hover | — |
| `--confirmed` / `-bg` | `#1E7047` / `#E4F3EA` | both parties confirmed | 6.1:1, 5.3:1 on its bg |
| `--declared` / `-bg` | `#8A5300` / `#FDF1DC` | one party only | 6.3:1, 5.7:1 |
| `--disputed` / `-bg` | `#8F3B12` / `#FBE8DC` | the other party disagrees | 6.3:1 on its bg |
| `--mismatch` / `-bg` | `#B3261E` / `#FBE4E2` | document doesn't match the record | 6.5:1, 5.4:1 |

Contrast ratios were computed (WCAG 2.x formula), not estimated.

Rules:
1. **Color never works alone.** Every truth state has its icon (two sheets, dashed sheet, torn
   sheet) and its word. It must read in grayscale and with color blindness.
2. `--mismatch` red is for broken integrity only. Form errors use it as small text next to the
   field, never as a big red banner.
3. Green is not the brand. The brand is carbon blue; green means one thing only.
4. Dark mode (spec 024) follows the device unless the person chooses in the header. It is the same
   paper on a dark table, not an inversion: page < sheet < raised, never pure black, and the carbon
   copy stays visible behind confirmed things. The light still falls from the top left; sheets catch it
   on their upper and left edges. Dark is only a second set of token values in `src/app/tokens.css`:
   a new color is a token with both values, never a rule for one theme. QR codes stay dark on white,
   and anything printed or exported is light.

| Token | Dark value | Token | Dark value |
|---|---|---|---|
| `--paper` / `--sheet` / `--raised` | `#14172A` / `#242944` / `#30365A` | `--confirmed` / `-bg` | `#86D3A8` / `#1D3B30` |
| `--ink` / `-2` / `-3` | `#ECEBE4` / `#BCC0D6` / `#A3A8C4` | `--declared` / `-bg` | `#EFBD6A` / `#40321A` |
| `--rule` / `--rule-strong` | `#3A4060` / `#7A81A6` | `--disputed` / `-bg` | `#F2AB88` / `#47291D` |
| `--carbon` / `-copy` / `-tint` | `#B3B6F7` / `#5654B4` / `#2A2D55` | `--mismatch` / `-bg` | `#FFA299` / `#4B2226` |

`tests/unit/theme.test.ts` checks their contrast (4.5:1 text, 3:1 control borders and focus).

### Type

| Role | Family | Why |
|---|---|---|
| Headings, the owner's name, large figures | **Zilla Slab** 600 | A sober slab, like forms and typewriters: documentary weight without looking like a bank or a ministry. |
| Interface and body | **Atkinson Hyperlegible Next** 400/700 | Designed for low vision: it tells 0/O and 1/l/I apart. She reads amounts on a small screen in the sun. |
| Fingerprint and document code | system monospace | Only for the fingerprint, which is compared character by character. |

Scale (rem, base 16): `--text-xs` 14, `--text-s` 16, `--text-m` 18 (mobile body), `--text-l` 22,
`--text-xl` 28, `--text-2xl` 36, `--text-3xl` 48.
- Body is at least 18px on mobile. 14px is for metadata only, never actions or amounts.
- Amounts and counts use `font-variant-numeric: tabular-nums`.
- Sentence case everywhere. No all-caps labels.
- 3G performance: self-host both families as WOFF2 with a Latin subset (about 45 KB, 3 files),
  `font-display: swap`, preload only Atkinson 400. The UI must look right with the fallbacks
  (`system-ui`, `Georgia`).

### Spacing, radii, shadows
- Spacing on a 4px base: `4, 8, 12, 16, 24, 32, 48, 64` (`--space-1` to `--space-8`). Mobile
  side margin: 16.
- Radii: paper is barely rounded (`--radius-paper` 3px), controls a little (`--radius-control`
  10px), only pills are round. The radius hierarchy separates "document" from "button".
- One shadow, `--shadow-paper` (paper resting on a table). The carbon copy **is not a shadow**:
  it is a second solid sheet offset 5px (`--copy-offset`), with no blur.
- Minimum tap target: 48 × 48px (`--tap-min`).

### Motion
One moment of motion: when a client confirms a payment, the carbon copy slides out from behind
the sheet (200 ms, ease-out). That is the product's "click". The verifier seal fades in over
450 ms. Nothing else in the app animates. `prefers-reduced-motion` is respected.

The public landing and `/demo` may go further (spec 011 AC-10, AC-24 to AC-27), always with the same
material: paper, its carbon copy, ink. Motion there shows a payment changing state. No glows, gradients,
parallax decoration, bounce, or generic fade-and-rise on every section.

Drawn objects on the landing (the phone, sheets, banknotes) may be shaded as materials: a metal rail, a
soft cast shadow from one light at the top left (spec 011 AC-28 to AC-30). This is for drawings only.
Interface surfaces, buttons and backgrounds stay flat, and `--shadow-paper` remains the app's one shadow.

---

## 5. Brand

Files in `design/brand/`:

| File | Use |
|---|---|
| `constancia-symbol.svg` | color symbol: the C in ink and its carbon copy |
| `constancia-symbol-mono.svg` | one color: the copy is a diagonal hatch (a carbon tracing) |
| `constancia-logo.svg` | horizontal lockup: symbol and wordmark |
| `constancia-favicon.svg` | 16–64px: heavier stroke, larger copy offset |

- **Idea in one sentence:** a C and its carbon copy. The open arc is time (months of work) and
  the two Cs are the two parties.
- A paper-colored gap separates the C from its copy, so they read as two sheets and not as a
  drop shadow.
- Wordmark: Zilla Slab 600, lowercase, letter-spacing −0.01em. **Before production:** convert
  the SVG text to outlines (inside `<img>`, an SVG cannot load web fonts). Until then, HTML
  composes the signature with `.wordmark` (symbol plus live text), see `tokens.css`.
- Clear space: the height of the lowercase "c". Minimum symbol size: 16px.
- Don't rotate it, recolor the copy, move the copy to the top left, or put it inside a circle
  or shield.

---

## 6. Base components

### Button
| Variant | Look | Use |
|---|---|---|
| Primary | `--carbon` fill, white 18/700 text, 48–56 tall, radius 10 | one per screen: "Record payment", "Yes, I paid this", "Share" |
| Secondary | 2px `--carbon` border, sheet fill | "Download PDF", "That's not right" |
| Text | `--carbon` text, underlined | "See previous version", language switch |

States: hover (darker), focus (3px `--focus` ring with 2px offset), pressed, disabled (40 %
opacity and the reason written below; never a dead button without an explanation), loading
(spinner on the left, label turns into a progressive verb, "Confirming…", width doesn't jump).
Full width on mobile. No `→` arrows in buttons.

### Field
- Label always visible above (never a placeholder as label), 16/700.
- 56px tall box, 2px `--rule-strong` border, radius 10, 20px text.
- **Amount:** numeric keypad (`inputmode="numeric"`, COP has no decimals), currency fixed inside
  the box (`$` in es-CO, `COP` in en), live thousands separators, figure in Zilla Slab 28.
- **Date:** "Today" preselected, with chips "Yesterday" and "Another date". Nobody should open a
  calendar for the common case.
- **Who paid:** the clients she already invited, as large buttons with their names.
- **How:** Cash, Nequi, Daviplata, Bank transfer. Optional.
- Error: border and message in `--mismatch`, below the field, with an icon and what to do:
  "Enter the amount. For example, USD 450".
- Help text below, `--ink-2`, 16px.

### Payment card (the receipt)
A white sheet, radius 3. Top: amount (Zilla Slab 28) and date. Bottom: who paid and the state.

| State | Sheet | Label (en) | Visible action |
|---|---|---|---|
| **Offline draft** | dashed `--rule-strong` edge | "Saved on this phone. It will be sent when you're online." | — |
| **Declared, waiting** | dashed `--declared` edge | dashed-sheet icon + "Waiting for Margaret to confirm" | "Remind her" (shares the link again) |
| **Confirmed** | sheet with the carbon copy behind | two-sheets icon + "Confirmed by you and Margaret" + confirmation date | — |
| **Disputed** | solid `--disputed` edge, no copy | "Margaret says it isn't right: «It was USD 400»" | "Accept her amount" / "Keep mine" |
| **Corrected** | sheet with copy + "v2" mark | "Corrected Oct 16. Before: USD 650" (struck through, links to the old version) | "See versions" |

Lists group payments by month with a confirmed subtotal per month. Declared payments never add
to the confirmed total; they get their own dashed subtotal.

### Verification seal
Not a round official stamp. It is a **full-width band** with an 8px left border in the state
color, a 48px icon, a Zilla Slab 28–36 headline and one sentence. Always the first thing on the
verifier page.

| State | Icon | Headline (en) |
|---|---|---|
| Matches | two sheets + ✓ | "This document matches the record" |
| Matches, mostly declared (< 50 % confirmed) | dashed sheet + ! | "It matches, but she declared most of it herself" |
| Doesn't match | torn sheet + ✕ | "This document doesn't match the record" |
| Withdrawn by its owner | sheet with folded corner | "Emily withdrew this document" |
| Not found | — | "We couldn't find this document. Check the code: 8 letters and numbers." |

Below the seal, always: **"What this page checks, and what it doesn't"** with two ✓ and two ⊖.
It is the core of visual honesty and cannot be removed.

### Certificate
- A sheet with its carbon copy behind it on screen. In print and PDF the copy disappears and a
  clean page remains.
- Reading order: wordmark + document number and version → "Record of payments received" →
  **the owner's name** (largest) → one-sentence summary → ledger by month (confirmed, declared
  only, confirmed total) → QR + short URL + fingerprint → disclaimer.
- The version is always printed ("Version 3"): documents are immutable and a correction issues
  a new version.
- Selective disclosure: no client names, no individual payments, nothing about the people she
  cares for. The owner chooses what is shared.
- Colombian disclaimer (es-CO): not issued by the State, a bank or the DIAN, and not a
  *certificado laboral*.

---

## 7. Cross-cutting states

| State | Design | Example copy (en) |
|---|---|---|
| **Empty (first use)** | one empty dashed sheet and a primary button | "Your payments go here. Record the first one: you only need the amount and who paid you." |
| **Empty (no clients yet)** | text + button, no illustration | "Invite the people who pay you so they can confirm your payments. They get a link and don't need to install anything." |
| **Loading** | skeletons shaped like the real sheets (gray `--rule`), no full-screen spinners; after 3 s, add text | "Loading your payments…" |
| **Error** | inline, next to what failed, with an action | "We couldn't send the confirmation. Try again." [Try again] |
| **Offline** | fixed strip at the top in `--ink` with white text; new payments become dashed drafts | "You're offline. You can keep recording; we'll send it when you're back online." |
| **Expired link (client)** | simple page | "This link was already used or has expired. Ask Emily for a new one." |

Rules: no blank screens, no error without an action, no action without a visible response in
under 100 ms.

---

## 8. Accessibility and performance (minimums)

- WCAG 2.2 AA: the contrasts in the color table, visible focus always, 48px targets, 200 % zoom
  without horizontal scroll, correct `lang` on the document (switches with the locale).
- States are announced: the verifier seal is `aria-live` ("polite"; "assertive" on mismatch).
  Bars and charts have a text equivalent (`aria-label` with the numbers, or a table).
- Plain language in both locales: sentences under 20 words, one idea each, no acronyms.
- Verifier page: under 100 KB without fonts, usable before they load. No chart libraries: bars
  are `div`s with `flex`.
- Mobile first: design at 360px and check at 320px.

---

## 9. Design pass decisions (December 2026)

A critique pass looked for patterns that make the app read as generic, template-made UI. What
changed, and the rule each change sets:

- **The brand faces actually load.** Zilla Slab 600 and Atkinson Hyperlegible Next (variable,
  400–700) are self-hosted from `public/` as Latin-subset WOFF2 (about 60 KB together, OFL
  licenses next to them), `font-display: swap`, declared in `src/app/tokens.css`. Before this,
  every screen fell back to Georgia and the system sans. Figures are lining everywhere
  (`lining-nums`): Zilla's default old-style figures made amounts look uneven.
- **No eyebrow over headlines.** The audience line ("For work paid without a payslip") sits
  next to the wordmark in the landing header, like the line under a shop sign.
- **No step numbers.** "How it works" is an ordered list; its order is already its meaning.
  Each step shows the same example receipt at that moment (declared, confirmed, on a
  certificate) with real text, resting on one ruled line. No gray placeholder bars.
- **Status labels are stamps, not pills.** Icon + word, state color on its tint, a 1px border
  in the same color, `--radius-paper`. They size to their content.
- **No colored side stripes on messages.** `.notice` is a tinted sheet with a hairline border.
  The landing's limits line is fine print at the foot of the section. The verifier seal keeps
  its left border (section 6): it is the one band the system defines that way.
- **No card around cards.** Signed-in screens sit on the page, aligned with the header; the
  receipts and the certificate are the only sheets. The landing's sign-in section keeps its
  sheet and aligns with the page's left edge instead of floating in the center.
- **The certificate shows its carbon copy on screen** (`.certificate-sheet`, `.print-area`)
  and loses it in print, as section 6 describes.
- **Monospace is for the fingerprint only.** The example receipt number uses tabular figures in
  the text face.
- **Browser surfaces use the palette:** text selection in `--carbon-copy`, caret in `--carbon`,
  offset link underlines. Headings focused by a screen change show no ring; they are not
  controls.
