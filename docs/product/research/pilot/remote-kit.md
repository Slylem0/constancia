# Remote pilot kit: 10 minutes on WhatsApp, demo data only

> **For Pablo.** This kit lets you test with real people without accounts, real payments or
> personal data. Everyone uses only the public guided demo (`https://constancia.amplify.app/demo`)
> and the sample certificate (link in `README.md`, "Try the rule in one minute"). Both use made-up
> people. This follows `docs/legal/legal-opinion.md`: the pilot uses demo data only.
>
> Target from the December 22 mock judging (rank 9): **5 workers or caregivers, 2 people who pay a
> worker, 3 rental reviewers** (landlord or rental agency). Report every result as "x of n", including
> zeros, refusals and people who never replied.
>
> Prompts for participants are in Spanish, with an English gloss for the repo. You send the
> invitations and run the calls. No agent contacts anyone.

## 0. Rules for this kit

- **Adults only (18+).** Use the remote consent line in section 2. Do not record audio, video or the
  screen, and do not take screenshots. A shared screen can show notifications with names.
- **What goes in the repo:** participant code, role, relationship, mode, city (optional, large city
  or department only), task outcomes, coded answers, quotes they allowed. Keep **first names only on
  your phone**, never in the repo. No phone numbers, employers or real amounts. The demo amounts
  (COP 100,000, 90,000, 2,000,000) are synthetic and can be written down.
- **Codes:** `RW1–RW5` remote worker, `RP1–RP2` remote payer, `RL1–RL3` remote rental reviewer.
  They do not collide with the in-person codes in `usability-test.md`.
- **Nobody from this kit appears in the video.** Anyone you want to film goes through the full
  `consent.md`, and you decide.
- **Do not name buttons.** Read the scenario, then be quiet. Assist only after 30 s of being stuck or
  if they ask, using the levels in `usability-test.md`: 0 none, 1 "¿Qué intentarías?", 2 point to an
  area ("mira abajo en la pantalla"), 3 tell them what to tap. **Level 0–1 = unaided, 2 = assisted,
  3 = fail.** Severity S1–S4 uses the same scale.
- **Before each send:** open the sample certificate link yourself that day. If it shows an error or
  says it has expired, do not send it, and tell the orchestrator.
- **Note the app date.** If the demo text changes during the round (for example the planned fix
  for the history copy shown while version 2 is pending), split the counts before and after the
  change.

### Call modes (record one per person)

| Mode | How | Counts for "unaided"? |
|---|---|---|
| **S** shared screen | WhatsApp video call → "Compartir pantalla". Ask them to turn on Do Not Disturb first. | Yes |
| **N** narrated | They can't share within 30 s: keep the call on speaker and ask "cuéntame qué ves y qué tocas" | Yes, flag as N |
| **A** async | No call possible: they open the link alone and answer by voice note | **No.** Report separately as self-reported |

Caution: the link is in the invitation. If they opened it before the call, mark **Pre = Y**. Still run the
session and report those people separately.

---

## 1. WhatsApp invitations (each ≤ 70 words, link included)

Replace `[nombre]`. Send one reminder at most. If there's no answer after that, count them as "no reply".

**Worker or caregiver** (68 words)

> Hola [nombre], ¿cómo vas? Soy estudiante y estoy haciendo una app para un concurso de tecnología.
> Sirve para que quien trabaja por días y le pagan en efectivo o por Nequi tenga un registro de sus
> pagos. ¿Me regalas 10 minutos por videollamada para probarla? Usa personas y pagos inventados; no
> te pido datos tuyos. Es voluntario y no hay pago. Ábrela cuando estemos en la llamada:
> https://constancia.amplify.app/demo

**Person who pays a worker** (67 words)

> Hola [nombre], ¿cómo está? Soy estudiante y estoy haciendo una app para un concurso de tecnología.
> Sirve para que quien trabaja por días tenga un registro de los pagos que usted mismo le confirma.
> ¿Me regala 10 minutos por videollamada para probarla? Todo es con personas y pagos inventados; no
> le pido datos suyos. Es voluntario y no hay pago. Ábrala cuando estemos en la llamada:
> https://constancia.amplify.app/demo

**Landlord or rental agency** (65 words; for an agency, swap "como arrendador" for "en la inmobiliaria")

> Buenas, [nombre]. Soy estudiante y estoy haciendo una app para un concurso de tecnología. Ayuda a
> quien trabaja sin colilla de pago a mostrar un historial de pagos confirmado por quien le paga.
> Quisiera su opinión como arrendador: ¿me regala 10 minutos por videollamada para mirar un
> certificado de ejemplo? Datos inventados, no le pido datos suyos, voluntario y sin pago. Lo abrimos
> juntos: [sample certificate link from README]

---

## 2. Remote consent line (read at the start, every time)

This is a short oral version of `consent.md` for demo-only sessions. The pilot is still voluntary, you
take notes under a code, they can skip any question or stop, and they can withdraw within 15 days.
What's different here: they type nothing real and nothing is recorded, so there is no form to sign.

> Antes de empezar: esto es voluntario. Es una app de prueba para un concurso de Amazon Web Services.
> Todo lo que vas a ver son personas y pagos inventados, y la app no guarda nada. No voy a grabar
> audio, video ni pantalla; solo tomo notas con un código en vez de tu nombre. Puedes saltarte
> cualquier pregunta o parar cuando quieras, sin explicar nada. Si algo es difícil, el problema es la
> app, no tú. Los conteos, como "3 de 5 personas", pueden salir sin tu nombre en un artículo y un
> video del concurso. ¿Estás de acuerdo?
>
> (Si dice sí:) Si dices algo que me sirva, ¿lo puedo citar por escrito, sin tu nombre? Sí o no está
> bien. Y si después quieres que borre mis notas, me escribes por aquí y las borro en 15 días.

*EN: Voluntary; a test app for an AWS contest; made-up people and payments, the app saves nothing; no
audio, video or screen recording, only notes under a code; skip or stop anytime; difficulty is the
app's fault; counts may be published without your name. Agree? Separately: may I quote you in
writing without your name? Notes deleted within 15 days on request.*

Log: `Consent: oral yes, YYYY-MM-DD · Quote: yes/no`. If they say no, thank them, stop, and count it
as a refusal at the consent stage.

---

## 3. Session scripts (10 minutes)

Timing: consent 1 min · closed questions before the tasks 2 min · tasks 5 min · closing 2 min.
Ask the closed "before" questions **before** they open the link, so the app doesn't influence the answers.

### 3.1 Worker or caregiver (RW) and person who pays (RP): the demo

Both roles do the same tasks, because the demo makes everyone play both phones. The questions differ (section 4).

**Send:** "Abre el link que te mandé. Si sale en inglés, toca «Español»." *(EN: Open the link; if it's in English, tap «Español».)*

| Task | Say (es-CO) · *EN gloss* | Success | Record |
|---|---|---|---|
| **T1 Record and ask** | "Imagina que eres Marisol. Doña Luz te pagó hoy. Déjalo anotado y pídele que te lo confirme." · *You're Marisol; Doña Luz paid you today; record it and ask her to confirm.* | Reaches the step where the demo hands over to Doña Luz's phone | Assist level 0–3, refused |
| **T2 Doesn't match** | "Ahora eres Doña Luz. Marisol anotó 100.000, pero tú en verdad le pagaste 90.000. Haz lo que harías en la vida real." · *Now you're Doña Luz. Marisol wrote 100,000 but you actually paid 90,000. Do what you'd do in real life.* | Taps **«Probar una corrección»** (the «No coincide» path) and sends 90,000. **Tapping «Confirmar pago» is an error (S2): write it down, then let the demo continue.** | Assist level; wrong confirm Y/N |
| **Q-pending** (ask right after T2, before going back) | "En este momento, ¿el pago de diciembre cuenta o no cuenta? ¿Por qué?" · *Right now, does the December payment count? Why?* | **C** "no / todavía no, falta que Marisol confirme" · **P** "no" with no reason or a wrong one · **W** "sí cuenta" or doesn't know | C/P/W + their words |
| **T3 Confirm version 2** | "Vuelve a ser Marisol. Doña Luz tiene razón, fueron 90.000. Déjalo listo para que cuente." · *Back to Marisol. Doña Luz is right. Make it count.* | Confirms version 2 | Assist level |
| **Q-once** | "¿Cuántas veces cuenta el pago de diciembre, y por cuánto?" · *How many times does December count, and for how much?* | **C** once, 90,000 · **P** one of the two · **W** neither | C/P/W |
| **T4 Certificate** | Send the sample certificate link (or let them reach it at the end of the tour). "Esto es lo que vería un arrendador. ¿Qué pagos cuentan aquí?" · *This is what a landlord would see. Which payments count here?* | **C** only payments confirmed by both / by whoever paid (20 payments, June–November) · **P** reads the period or the total but doesn't mention confirmation · **W** "all recorded payments", or doesn't know | C/P/W |
| **Q-December** | "El pago de diciembre que acabas de confirmar, ¿aparece aquí? ¿Por qué?" · *Does the December payment you just confirmed appear here? Why?* | **C** no, because the certificate covers June–November (it was made for those months) · **P** "no" with a vague reason ("no lo han actualizado") · **W** "porque no está confirmado", "es un error", or doesn't know. **Record "not confirmed" answers as their own misconception.** | C/P/W + their words |

If time runs out, drop T1 first. T2, Q-pending, T4 and Q-December are the core measures.

### 3.2 Rental reviewer (RL): the sample certificate only

**Send:** the sample certificate link. "Ábralo. Imagine que una persona que quiere arrendarle le manda esto." *(EN: Open it. Imagine a prospective tenant sent you this.)*

| Task | Say (es-CO) · *EN gloss* | Success | Record |
|---|---|---|---|
| **L1 First read** | "Con sus palabras, ¿qué es esto y qué le dice?" · *In your words, what is this and what does it tell you?* | Calls it a payment history that the payers confirmed | Y/N + their words |
| **L2 What counts** | "¿Cuántos pagos cuentan, de qué meses y por cuánto en total?" · *How many payments count, which months, what total?* | 20, June–November 2026, COP 2,000,000 | C (all 3) / P / W |
| **L3 December** | "¿Por qué no hay pagos de diciembre?" · *Why are there no December payments?* | Outside the June–November period | C/P/W (same rubric as Q-December) |
| **L4 Limits** | "¿Esto prueba cuánto gana esta persona?" · *Does this prove how much this person earns?* | **C** no: these are only the confirmed payments, a supporting document · **W** "yes, that's her income" | C/W |
| **L5 Use** | Ask L-Q4 to L-Q6 (section 4) | n/a | codes |

---

## 4. Questions (closed answers are codes that paste straight into the table)

Read the question and **don't read the options aloud**. Code what they say, and use "Otro" when it doesn't fit.
Questions about the future ("¿lo haría?") are stated intent. Report them as "would consider", never as "would use" or "would accept".

### Worker or caregiver (RW)

| # | Before the demo · *EN* | Codes |
|---|---|---|
| W1 | "¿Alguna vez te han pedido mostrar cuánto ganas, para arrendar o pedir un crédito?" · *Ever asked to show what you earn?* | Y / N / NR (doesn't remember) |
| W2 | "La última vez, ¿qué mostraste?" · *Last time, what did you show?* | NADA / EXTRACTO (bank, Nequi, Daviplata) / CARTA (letter from someone who pays) / CODEUDOR / OTRO / NA |
| W3 | "¿Cómo te pagan la mayoría de las veces?" · *How are you usually paid?* | EF cash / NQ Nequi-Daviplata / TR transfer / MIX |
| W4 | "¿Cuántas personas o casas te pagan hoy?" · *How many people or households pay you now?* | 1 / 2-3 / 4+ / ND (prefers not to say) |

| # | After the demo | Codes |
|---|---|---|
| W5 | "¿Qué tan fácil fue arreglar el valor que no coincidía?" · *How easy was fixing the wrong amount?* | F easy / M so-so / D hard |
| W6 | "¿Hay alguien que te paga a quien le pedirías confirmar tus pagos así?" · *Is there someone who pays you that you'd ask to confirm like this?* | Y / MAYBE / N |
| W7 | "¿Te preocupa algo de pedirle eso?" · *Anything worrying about asking?* | N / Y → code the reason they give: RELACION (relationship), MOLESTIA (bothering them), PRIVACIDAD, OTRO |

### Person who pays (RP)

| # | Before the demo | Codes |
|---|---|---|
| P1 | "¿Hoy le paga a alguien por días u horas, por ejemplo aseo, cuidado u obra?" · *Do you currently pay someone by the day or hour?* | Y / N / ANTES (used to) |
| P2 | "¿Cómo le paga casi siempre?" · *How do you usually pay?* | EF / NQ / TR / MIX |
| P3 | "La última vez que le pagó, ¿quedó algún registro?" · *Last time you paid, was there any record?* | NADA / CHAT (WhatsApp) / COMPROBANTE (app receipt) / RECIBO (signed receipt) / OTRO |
| P4 | "¿Alguna vez esa persona le pidió una carta o constancia de lo que le paga?" · *Has that person ever asked you for a letter?* | Y / N / NA |

| # | After the demo | Codes |
|---|---|---|
| P5 | "¿Qué tan fácil fue decir que el valor no coincidía?" · *How easy was saying the amount didn't match?* | F / M / D |
| P6 | "Si esa persona le pidiera confirmar cada pago así, ¿lo haría?" · *If she asked you to confirm each payment like this, would you?* | Y / MAYBE / N |
| P7 | "¿Qué le preocuparía?" · *What would worry you?* | NADA / TIEMPO (time) / PRIVACIDAD / LEGAL (only if they raise labour, contributions or taxes **themselves**: code it and don't probe, as `consent.md` promises) / OTRO |

### Rental reviewer (RL)

| # | Question | Codes |
|---|---|---|
| L-Q1 | "¿Arrienda como persona o desde una inmobiliaria?" · *Individual or agency?* | PER / INM |
| L-Q2 | "En el último año, ¿le llegó alguien sin colilla de pago ni certificado laboral?" · *In the last year, did an applicant come without pay slips or an employment letter?* | Y / N / NR |
| L-Q3 | "¿Qué hizo esa vez?" · *What did you do?* | CODEUDOR (co-signer) / POLIZA (insurer or guarantor company) / NO-ARRENDO (didn't rent) / OTRO / NA |
| L-Q4 | "¿Consideraría este certificado como un soporte más, junto con otros documentos?" · *Would you consider it as supporting evidence alongside other documents?* | Y / MAYBE / N |
| L-Q5 | "¿Reemplazaría algún documento que pide hoy?" · *Would it replace a document you ask for now?* | NO-ADICIONAL (no, it would be additional) / SI:[which] / NS (doesn't know) |
| L-Q6 | "¿Su aseguradora o afianzadora lo tendría en cuenta?" · *Would your rental insurer or guarantor consider it?* | Y / N / NS / NO-USA (doesn't use one) |

### Open questions (two per role, at the end)

- **RW / RP:** "¿Qué fue lo más confuso?" *(What was most confusing?)* · "¿Qué le cambiarías para que lo usaras con alguien de verdad?" *(What would you change to use it with a real person?)*
- **RL:** "¿Qué le falta a este certificado para que le sirva?" *(What's missing for it to be useful to you?)* · "¿Qué le haría desconfiar de él?" *(What would make you distrust it?)*

Write a short paraphrase in English. Copy their exact words in es-CO only if they agreed to be quoted, and
leave out any name, place or amount they mention.

---

## 5. Findings format

Copy into `findings-YYYY-MM-DD.md` (from `findings-template.md`). Put the funnel in **§1 Metrics**, the
table below as a new **§2b Remote kit results** under §2, and allowed quotes in **§4**. Problems go in
§5 with severity and spec (demo: spec 012 AC-12; certificate: spec 006 AC-18).

### Funnel (one row per role, all counts)

| Role | Target | Invited | No reply | Declined | Consent refused | Started | Stopped early | Completed |
|---|---|---|---|---|---|---|---|---|
| RW | 5 | | | | | | | |
| RP | 2 | | | | | | | |
| RL | 3 | | | | | | | |

### One row per participant

`Rel`: FAM family · AMI friend or acquaintance · REF referred by someone, not known to Pablo. `T` columns: assist level 0–3, `R` refused the task, `–` not reached. `Q` columns: C/P/W.

| Code | Role | Rel | Mode | Pre | T1 | T2 (wrong confirm?) | Q-pend | T3 | Q-once | T4 / L2 | Q-Dec / L3 | L1 / L4 | Closed answers | Open (paraphrase, EN) | Quote es-CO (if allowed) | Worst sev |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| RW1 | worker | AMI | S | N | 0 | 1 (N) | W | 0 | C | P | W ("no está confirmado") | – | W1 Y, W2 EXTRACTO, W3 MIX, W4 2-3, W5 F, W6 MAYBE, W7 N | Didn't know what "versión 2" means | "…" | S3 |

*(The RW1 row shows the format only. It is not a result.)*

### Reporting rules: denominators and refusals

1. **Every claim is "x of n" and names n.** n is the number of people who reached that task, not the
   target. Example: "Unaided Doesn't match: 3 of 4 workers who reached T2 (target 5; 1 stopped before T2)."
2. **Zero is a result.** Write "0 of 3 rental reviewers would consider it", not "no data".
3. **Report separately:** unaided (levels 0–1), assisted (2), fail (3), task refused (R). Never add
   assisted to unaided.
4. **Report these four headline numbers by name**, as the mock judging asks:
   - **unaided corrections:** T2 at level 0–1;
   - **refusals:** the funnel (declined, consent refused, stopped early) plus task-level R;
   - **correct exclusion answers:** Q-December or L3 = C. Also say how many answered "not confirmed";
   - **willingness to consider:** L-Q4 = Y and MAYBE as separate counts, plus P6 and W6, labelled stated intent.
5. **Keep subgroups apart:** async (A) and pre-exposed (Pre = Y) participants go in their own line,
   outside the observed denominators.
6. **Give fractions only.** With n under 10, don't write percentages.
7. **State relationship bias.** Say how many participants were family or friends. People who know
   Pablo tend to be kind, so treat their "Y" answers as an upper bound.
8. **Keep quote, behaviour and interpretation apart** (as in `findings-template.md`). One person
   saying something is an observation, not a pattern.
9. **The article and video use these numbers as written**, including any that look bad.
