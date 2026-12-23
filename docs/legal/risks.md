# Legal and privacy risks: Constancia (Colombia pilot)

- Status: **DRAFT. Not reviewed by a lawyer.** Written by the legal/privacy analyst agent, who is
  not a lawyer. Everything marked **[ASK A LAWYER]** must be answered by a Colombian lawyer
  (labor + data protection) before a launch beyond the hackathon pilot.
- Date: 2026-12-07 · Scope: Colombia only (pilot country). Other countries are out of scope here.
- Inputs: `docs/product/prd.md` (rev. 3), `docs/specs/001`–`007`, `docs/architecture.md`.

## How to read this document

Every legal statement carries one of three labels:

- **[LAW]**: what a primary source says (law, decree, regulator). Source in §6.
- **[OUR READING]**: our interpretation. Reasonable, but not legal advice.
- **[ASK A LAWYER]**: an open question we cannot close ourselves.

Likelihood and impact: **L** low, **M** medium, **H** high. Impact is measured on the people who
use Constancia first (worker, witness, verifier) and on the project second.

---

## 1. Risk matrix

| ID | Risk | Likelihood | Impact | Design mitigation (concrete) | Open question for a lawyer |
|---|---|---|---|---|---|
| **R1** | **Labor and social-security exposure of the client household.** Recurring confirmed payments for personal work are evidence of two of the three elements of an employment contract (personal activity and pay; CST art. 23), and CST art. 24 presumes that any personal work relationship is an employment contract. A household that pays a caregiver by the day without contributing for those days (Decreto 2616 de 2013, compiled in Decreto 1072 de 2015) creates a written trail that the worker, a judge or the UGPP (Ley 1607 de 2012, arts. 178–179) could use. | M | **H** | (a) Never call the witness "employer", the money "salary/wage" or the work "employment" in UI, certificate, letter, article or video. (b) Never record hours, schedules, tasks or who receives the care (already excluded in spec 002; keep it that way: hours are evidence of subordination). (c) Replace "This is not a contract." in spec 001 AC-8 with an honest notice (§4.1). (d) Witness can leave the link at any time (spec 001 AC-10); past confirmations stay (see §3 of the deletion design). (e) Do not sell the witness hook as "no trace": use "keep your own record of what you paid". | Does a Constancia confirmation materially change the household's exposure compared with Nequi transfer records that already exist? Is the person who pays (e.g. the daughter) or the person cared for (the father) the presumed employer? Is the "not a contract" notice adequate, or does any wording create liability for us (e.g. for not warning enough)? |
| **R2** | **Over-claiming.** Any wording that suggests "verified income", an official document, a labor certificate (the employer's duty in CST art. 57 num. 7) or an income certification of the kind signed by a public accountant (contador público, Ley 43 de 1990) misleads landlords and could be misleading advertising (Ley 1480 de 2011, arts. 29–30). | M | H | Fixed vocabulary list (§4). Spec 006 AC-2 box gains one sentence: "It is not an employment certificate, an income certification or an official document." The AI letter (spec 008) must never use "certify", "verified", "employer", "salary" and must carry the same box. es-CO: use "Constancia de pagos confirmados", never "Certificado de ingresos" or "Certificación laboral". | Is the box enough to avoid liability toward a landlord who relied on a colluded certificate? Does the brand name "Constancia" itself raise any issue? |
| **R3** | **Right to deletion (supresión) vs. append-only history.** Ley 1581 art. 8(e) and Decreto 1377 art. 9 let a data subject ask for deletion and revoke authorization at any time, unless they have a legal or contractual duty to stay in the database. Our tables forbid DELETE (spec 004). | M | H | Deletion design in §3 (self-service "Delete my account"; identity, free text, certificate content and AI letters deleted; a pseudonymous payment ledger kept only while the other party still has an account). Requires spec changes in 004 (free text outside the hash) and a new spec 009. | Is the Terms clause that makes confirmations a lasting part of the other party's record a valid "contractual duty to remain" (Decreto 1377 art. 9)? Is the retained ledger "anonymous" enough given that the other party knows who the person is? |
| **R4** | **Third-party data entered by the worker before the witness consents.** The worker types the witness's display name (`vinculo.nombre_visible`) before the witness has an account or has authorized anything (Ley 1581 art. 9: prior authorization). | H | L | Display name hint: "Use a short name you both recognise, like 'Mrs. Patricia'. No surnames, phone numbers or ID numbers." Invitations not accepted within 7 days expire (spec 001 AC-4); **purge the display name of unaccepted links 30 days after expiry** (new AC). The witness sees and accepts the exact name before anything else (spec 001 AC-8). | Is a first name + honorific typed by the worker, held for ≤ 37 days, acceptable without the witness's authorization? |
| **R5** | **Sensitive data of a person who is not a user** (the elderly person cared for) or health data in free text: e.g. note "night shift, dad's dementia got worse". Health data is sensitive (Ley 1581 art. 5) and needs explicit authorization (art. 6), which that person never gave. | M | H | Note field (spec 002) and reason field (spec 003): placeholder and helper text "Don't write health details or names here. Example: '2 shifts'". Max 140 chars (already). Free text stored outside the hash so it can be deleted (§3). Consider **removing the note for the MVP** (strongest minimization; the product works without it). | None if the note is removed. Otherwise: is a helper text enough, or must we filter? |
| **R6** | **International transmission to AWS us-east-1 (USA).** Ley 1581 art. 26 forbids transfers to countries without an adequate level of protection, with exceptions. | L | M | (a) The SIC's Circular Externa 005 de 2017 lists the United States among adequate countries. (b) AWS acts as our processor (encargado): that is a *transmission*, which needs no notice or consent if a transmission contract exists (Decreto 1377 arts. 24–25). (c) Belt and braces: the authorization text names the USA and AWS explicitly, which also satisfies art. 26(a). (d) Data minimization: no cédula, no phone, no address, no images stored. | Does the AWS Data Processing Addendum (incorporated in the AWS Service Terms) meet the content required by Decreto 1377 art. 25 for a transmission contract? Is the 2017 list still current in the SIC's Circular Única? |
| **R7** | **Collusion and fake certificates.** Two people (or one person with two email addresses) confirm payments that never happened, and a landlord relies on it. Using a fabricated document to obtain a lease may be a crime for the user (falsedad en documento privado, Código Penal art. 289; estafa, art. 246). | H | M | Already in PRD/spec 006: the "What it doesn't mean" box, witness display names and account sign-up dates on the certificate. When the worker shares digital payment references (spec 013), a landlord can look for each referenced payment in her own app or statement. The last 4 characters alone cannot prove a transfer occurred. Add: (a) a flag on the certificate when a witness's account was created less than 30 days before its first confirmed payment ("new witness account"); (b) Terms prohibit fake payments and fake witness accounts and say it may be a crime; (c) the operator never vouches for any person. | Can the operator be liable to a landlord who relied on a colluded certificate despite the box? |
| **R8** | **Impersonation / account takeover.** A shared family email, or a worker who controls a relative's email, acts as witness. Email OTP proves control of an inbox, not identity. | M | M | Spec 001 AC-6 blocks same account/same email. Certificate shows what we know (display name + sign-up date) and says we don't verify identities. No identity verification is built (PRD §7), so never claim it. | None for the MVP. |
| **R9** | **Requests from authorities (UGPP, DIAN, courts).** Ley 1581 art. 10(a) and art. 13(b) allow giving data without authorization to public entities acting within their legal functions or by court order. The history could end up in a labor-contribution audit (UGPP) or a tax review (DIAN). | L | H | Minimization is the real protection: we hold no cédula, phone, address, hours or tasks; only email, chosen names, amounts and dates. Privacy notice says plainly that authorities can require data. Internal rule: answer only written requests from a competent authority, check the legal basis, hand over the minimum, and tell the affected users unless forbidden. | What is the right procedure and who signs answers to such requests? Are we obliged to keep data for any period because of a pending request? |
| **R10** | **Tax (DIAN) consequences for the worker.** A person must file an income tax return if, among other tests, gross income or bank deposits in the year reach 1,400 UVT (Estatuto Tributario arts. 592, 593, 594-3). UVT 2026 = COP 52,374 (Resolución DIAN 000238 de 2025), so the threshold is COP 73,323,600 for tax year 2026. The PRD persona (COP 110,000 × ~5 shifts/week) is around COP 28–29 M/year, well below. | L | M | Constancia does not report to DIAN and says so. It gives no tax advice. The certificate shows only the period the worker selects. Helper text in "About": "Constancia is not a tax document. If you are unsure whether you must file a tax return, ask DIAN or a contador." | Could the existence of a co-confirmed income history change a worker's tax situation (e.g. if she also has other income) or affect benefits such as Sisbén classification? |
| **R11** | **AI screenshot reading (spec 007) processes third-party data.** A Nequi/Daviplata screenshot shows the payer's name, phone number and sometimes account digits: data of the witness, sent to Amazon Bedrock. | M | M | Image never stored (spec 007 AC-3). Bedrock does not store or use prompts to train models (AWS Bedrock data protection docs). The prompt and zod schema extract **only** amount, currency, date and method; any name or phone in the output is discarded. Under spec 013 decision D5, AI never proposes a payment reference. The worker enters the last 4 characters manually so the model cannot mistake phone or account digits for a reference. UI tip: "Crop out names and phone numbers if you can." Privacy notice names this processing. | Does the worker need the witness's authorization before uploading a screenshot that shows the witness's data? |
| **R12** | **AI reference letter over-states the evidence** (spec 008). | M | M | Already designed: no digits from the model, figures inserted by code, deterministic fallback. Add: banned-word check (certify, verified, employer, employee, salary, wage, official, guarantee, legal; es-CO equivalents) with the same retry/fallback, and the "What it doesn't mean" box appended verbatim by code. | None. |
| **R13** | **Pilot participants: consent for video, article and research.** The PRD plans real people on video with their income on screen. Image and voice are personal data; the person cared for could appear. | M | H | Separate written authorization for (a) using the app, (b) research measurements (UI events, interviews), (c) image/voice in the video and article. (b) and (c) optional and revocable before publication. Use a pseudonym ("Marisol") and blur or round amounts if she prefers. **The person cared for never appears** on camera, by name or by home. Pilot data is real data: same rights as everyone. | Do we need anything beyond Ley 1581 authorization for image and voice (Ley 23 de 1982 on image rights in audiovisual works)? |
| **R14** | **Certificate link forwarded beyond the intended landlord.** Anyone with the link sees the aggregates and names until expiry. | M | M | Already: token in fragment, aggregates only, expiry 7/30/90 days, revocation. Add to issue screen: "Anyone with this link or QR can see this certificate until {date}. Share it only with the person who needs it." Prefer 30 days as the default. | None. |
| **R15** | **Who is the data controller (Responsable)?** The privacy notice must name the controller with contact details (Decreto 1377 arts. 13 and 15). The operator is not yet identified, and may not be established in Colombia (Ley 1581 art. 2 territorial scope). | H | M | Fill the placeholders in `privacy.md` before the pilot starts. Provide a working email for rights requests and answer within the legal deadlines (10 business days for queries, 15 for claims; Ley 1581 arts. 14–15). | Which law applies if the operator is outside Colombia but collects data from people in Colombia? Does the operator need to be a legal entity before the pilot? |
| **R16** | **Registration in the RNBD** (Registro Nacional de Bases de Datos, Ley 1581 art. 25). | L | L | Since Decreto 090 de 2018, only companies and non-profits with total assets above 100,000 UVT, and public entities, must register. A natural person or a small project is not obliged. Re-check if a company is set up and grows. | Confirm the operator's status at the time of launch. |
| **R17** | **Retention without limit.** Decreto 1377 art. 11: keep data only as long as reasonable and necessary for the purpose. | M | M | Retention schedule in `privacy.md` §8: pilot accounts reviewed at the end of judging (28 Feb 2027); inactive accounts deleted after 24 months with prior email; logs 14 days; consent and deletion records kept as proof (Ley 1581 art. 17(b)). | Is 24 months of inactivity reasonable? How long must proof of authorization and of deletion requests be kept? |
| **R18** | **Accuracy principle vs. replaced versions.** A replaced version (e.g. COP 120,000 later corrected to 110,000) stays visible to both parties. Ley 1581 art. 4(d) requires data to be truthful and accurate. | L | L | Replaced versions are always labeled "Replaced; does not count", are never on certificates, and are visible only to the two parties. [OUR READING] They are an accurate record of what was declared and when. | Is a labeled replaced version compatible with the accuracy principle? |
| **R19** | **Pivot to lenders.** If verifiers become lenders and certificates feed credit decisions, the product could fall under Ley 1266 de 2008 (financial habeas data). | L (now) | H (later) | Out of scope for the MVP (PRD §7: no scores). Any lender pilot needs a new legal review first. | When would Constancia become a "fuente" or "operador" of financial information? |
| **R20** | **Session metadata and logs.** Auth sessions may store IP address and browser (Better Auth default session fields [NOT CONFIRMED for the managed Amplify version]); access logs keep IPs for 14 days. | L | L | Declared in the privacy notice; 14-day log retention (architecture §7.2.7); certificate token never reaches logs (fragment). | None. |

### Escalation to Pablo

- **R1 (labor exposure of client households) is a high-impact risk that design can reduce but not
  remove.** The product's core output is a co-confirmed record of recurring paid personal work.
  The honest mitigation is disclosure, not concealment. It may lower the witness confirmation
  rate (PRD metric M2). It is not a reason to stop: the obligation to contribute exists with or
  without Constancia, and the worker benefits from the record. But Pablo should decide knowingly,
  and a labor lawyer should read §4.1 before the pilot.

---

## 2. Claims the product must never make

Applies to UI (both locales), the certificate, the AI letter, README, article, video and pitch.

| Never say (EN) | Never say (es-CO) | Say instead |
|---|---|---|
| verified income, income proof, proof of income | ingresos verificados, certificado de ingresos, certificación de ingresos | payments confirmed by both parties · pagos confirmados por ambas partes |
| official, legal document, valid before authorities/banks | documento oficial, válido ante entidades, con validez legal | a record you can share · una constancia que puedes compartir |
| employment certificate, employer, employee, salary, wage | certificado/certificación laboral, empleador, patrón, salario, sueldo | client, person who paid, witness · cliente, quien paga, testigo |
| certified, guaranteed, bank-verified, identity verified | certificado por, garantizado, verificado por el banco, identidad verificada | confirmed from two different accounts · confirmado desde dos cuentas distintas |
| immutable (unqualified), tamper-proof | inmodificable, imposible de alterar | tamper-evident against copies already shared · cualquier cambio se nota frente a copias ya entregadas |
| "leaves no trace", "this has no legal effect for you" (to witnesses) | "no deja rastro", "no tiene ningún efecto legal para usted" | "Confirming is not signing a contract. It does create a record that you paid." |
| hours worked, shifts schedule, patient | horas trabajadas, horario, paciente | (do not record or mention) |

---

## 3. Deletion (supresión) design: the PM's open question

**Question.** The payment history is append-only. Ley 1581 gives a right to deletion. Is
"anonymize the profile + revoke all certificates" enough?

**Short answer: not as stated.** It is the right direction but leaves six gaps:

1. **The email and the auth account** (Better Auth user, sessions) are not in `perfil`; they must
   be deleted too.
2. **Revoking a certificate hides it but keeps its content** (`constancia.contenido` holds the
   worker's name, witness names and monthly totals). Revoked ≠ deleted.
3. **Free text** (`version_pago.nota`, `confirmacion.motivo`) may contain names or health data and
   is today inside the hash (spec 004 AC-3), so it cannot be deleted without breaking the chain.
4. **AI letters** (`carta`) contain the worker's name and figures.
5. **"Anonymized" is really pseudonymized.** The other party knows who the person is, so the
   remaining rows are still personal data for them (Ley 1581 art. 3(c): "determinable" persons).
   We need a stated basis and a limit for keeping them.
6. **The witness can also ask for deletion**, and that is the harder case: her confirmations are
   the worker's evidence.

### 3.1 Legal basis

- [LAW] The data subject may revoke authorization and/or ask for deletion (Ley 1581 art. 8(e)).
  The subject may ask "at any time", through a claim; deletion and revocation **do not apply when
  the subject has a legal or contractual duty to remain in the database** (Decreto 1377 art. 9,
  compiled as Decreto 1074 de 2015 art. 2.2.2.25.2.6; also SIC Concepto 13-55869).
- [LAW] Data may be kept only as long as reasonable and necessary for the purpose, and must be
  deleted once the purpose is met, unless it must be kept to meet an obligation (Decreto 1377
  art. 11).
- [LAW] The controller must keep proof of the authorization (Ley 1581 art. 17(b); Decreto 1377
  art. 8). Claims must be answered within 15 business days, extendable by 8 (Ley 1581 art. 15).
- [OUR READING] A confirmed payment is a fact about **two** people. The worker's income history is
  her own personal data, processed under her authorization; the witness's record of what she paid
  is the witness's own data. Deleting one party's identity should not destroy the other party's
  record of the same fact, as long as what remains no longer names the deleted person and is kept
  only while the other party still uses it. The Terms make this explicit when each party signs up
  (the "contractual duty" route of Decreto 1377 art. 9). **[ASK A LAWYER]** whether that clause
  holds.

### 3.2 Concrete design ("Delete my account", new spec 009)

Self-service button in Profile, plus the privacy email as an alternative channel. Executed by one
`security definer` function `delete_my_account()` (plus a privileged maintenance job), completed
immediately in the app and confirmed to the requester within the legal deadline.

**A. When the worker deletes her account**

| Data | What happens | Why |
|---|---|---|
| Auth user, email, sessions, sign-in codes | **Deleted** | No purpose left. [NOT CONFIRMED] that the managed Better Auth exposes user deletion; the architect must check. |
| `perfil` (name, language, time zone) | Name replaced by the fixed label "Deleted account"; preferences deleted; row kept as a pseudonymous id | Foreign keys and the hash chain reference the id; the id alone identifies no one. |
| Pending invitations and unaccepted links (with display names she typed) | **Deleted** | Third-party data with no purpose. |
| Issued certificates (`constancia`) | **Revoked and content purged**: `contenido` erased; keep `token_hash`, `digest`, dates, `revocada_en` | The verifier page shows "This certificate was withdrawn on {date}" instead of "not found", so a landlord holding paper learns it is no longer backed. Paper copies already handed out cannot be recalled; the deletion screen says so. |
| AI letters (`carta`), quota counters | **Deleted** | No purpose left. |
| Free text: notes and reasons she wrote | **Deleted** (requires the spec 004 change below) | May contain names or health data. |
| Payments, versions, confirmations (amount, currency, date, method, version number, pseudonymous author id, timestamps, hashes) | **Kept, pseudonymous**, only while at least one witness of that link still has an account | It is also the witness's record of what she paid; deleting it would break her chain verification. No name is attached. |
| Links | Set to `inactivo` | No new payments or confirmations. |
| Consent record and deletion record | **Kept** (pseudonymous id, policy version, dates, scope of deletion; no email) | Proof of authorization and of how the claim was handled (Ley 1581 art. 17(b)). |

**What the witness sees afterwards:** her list shows "Deleted account" instead of the worker's
name. She can still read the payments she took part in (amount, date, status), read-only. She can
no longer confirm, correct or reject anything.

**B. When a witness deletes her account**

| Data | What happens | Why |
|---|---|---|
| Auth user, email, sessions; her `perfil` name and preferences | Same as A | Same as A. |
| Display name on each of her links (`nombre_visible`, typed by the worker and accepted by her) | Replaced by "Former witness 1", "Former witness 2"… | It names her; the worker keeps a neutral label. |
| Her confirmations, rejections and corrections | **Kept, pseudonymous.** Reason text deleted | They are the worker's evidence; the witness agreed in the Terms that confirmations are lasting statements in the worker's record. |
| **Active** certificates that name her | **Withdrawn and content purged** (new status "withdrawn"; verifier text "This certificate is no longer available since {date}") and the worker gets a banner: "A witness closed her account. Issue a new certificate." | Certificates are frozen and hashed, so her name cannot be removed without breaking the digest. Reissuing is cheap (spec 005). |
| New certificates | Count her past confirmed payments under "Former witness (account closed on {date})", with no name and no sign-up date | Honest to the verifier: the confirmation happened, but the account no longer exists. |

**C. When no party of a link has an account left**, a privileged maintenance job hard-deletes
that link's payments, versions and confirmations (the one documented exception to the
DELETE-forbidding trigger). Nobody is left whose record it is.

**D. Backups and logs.** Deleted data can remain in database backups and in access logs (14 days)
until they roll over. The privacy notice says so. [NOT CONFIRMED] the backup retention of the
Amplify Basic plan; the architect must state it.

### 3.3 Spec changes this design needs

- **Spec 004 (AC-3):** stop hashing free text in clear. Hash a **salted commitment** instead:
  `nota_commit = sha256(salt ‖ nota)`, with a random 128-bit salt. Store `nota` and `salt` in a
  separate table (`version_texto`) whose only allowed update is redaction (`nota, salt → null`).
  Without the salt, the commitment reveals nothing, and the chain still verifies. Update the test
  vectors. Same for `confirmacion.motivo` (move to a redactable table; not hashed today).
- **Spec 004 (AC-1/AC-2):** add two documented exceptions to immutability, each allowed only
  through `delete_my_account()` or the maintenance job: (1) `constancia.contenido → purged` when
  revoked/withdrawn; (2) hard delete of a link whose parties have all deleted their accounts.
- **Spec 005/006:** new status "withdrawn" with neutral text (different from "revoked by its
  holder", which would be false when the witness triggered it).
- **New spec 009 "Data rights":** delete account (above), download my data (JSON, for the access
  right; manual by email is acceptable during the pilot), rights request channel and deadlines.

---

## 4. UI text proposals (EN source; es-CO to be translated and reviewed)

### 4.1 Witness invitation screen (replaces spec 001 AC-8 text)

> **{worker} asks you to confirm the payments you make to her.**
> Each time she records a payment, you check the amount and date and tap Confirm, or tell her it
> doesn't match.
> - Confirming is not signing a contract.
> - It does create a record that you paid her on those dates. She can show a summary of it, with
>   the name "{display name}", to people she chooses, such as a landlord. That record could also
>   be used as evidence about the work she does for you.
> - Your confirmations stay in her history even if you leave later. You can leave at any time.
> - We don't give legal or tax advice. If you have doubts about your obligations when you pay
>   someone for regular work, ask a professional.
>
> [Accept and continue] · [Read the privacy notice]

### 4.2 Authorization checkbox (sign-up; spec 001 AC-3)

> I authorize [OPERATOR NAME] to process my data (email, name, and the payments I record or
> confirm) to run Constancia, as described in the privacy notice. My data is stored with Amazon Web
> Services in the United States. I am 18 or older.

(Recorded with server time and the notice version. Unticked by default; Decreto 1377 art. 7:
silence is never consent.)

### 4.3 Note field (spec 002)

> Placeholder: "Example: 2 shifts" · Helper: "Don't write health details, names or ID numbers."

### 4.4 Certificate box (spec 006 AC-2: add one sentence)

> **What it doesn't mean:** "We do not verify legal identities or the origin of the money, and we
> cannot stop two people from agreeing to declare a fake payment. **It is not an employment
> certificate, an income certification or an official document.** Use it as supporting evidence."

### 4.5 Delete account confirmation

> **Delete your account?**
> We delete your email, your name, your notes, your certificates and your letters. Certificates you
> already shared will show "withdrawn". Copies on paper can't be recalled.
> The people you recorded payments with keep a record of those payments, without your name, while
> they still use Constancia.
> This can't be undone. [Delete my account] · [Cancel]

---

## 5. Things that are fine as designed (and why)

- Verifier sees aggregates only, no individual payments, emails or ids (spec 005 AC-9).
- Token in the URL fragment never reaches servers or logs (spec 006 AC-11).
- No cédula, phone, address, photos or care data collected (PRD §7, spec 002 scope).
- Screenshots are not stored (spec 007 AC-3).
- Expiry and revocation of certificates (spec 005).

---

## 6. Primary sources

Colombian law (official compilations: Secretaría del Senado, Función Pública Gestor Normativo,
and the DIAN/Cancillería normogramas, which reproduce the official text):

- Ley 1581 de 2012 (personal data): arts. 2, 3(c), 4, 5, 6, 8(e), 9, 10, 13, 14, 15, 16, 17(b),
  25, 26. http://www.secretariasenado.gov.co/senado/basedoc/ley_1581_2012.html ·
  https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=49981 ·
  https://normograma.dian.gov.co/dian/compilacion/docs/ley_1581_2012.htm (consulted 2026-12-07)
- Decreto 1377 de 2013: arts. 3 (transfer vs. transmission), 5–9, 11, 13–15, 24–25; compiled in
  Decreto 1074 de 2015, arts. 2.2.2.25.1.1 ff.
  https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53646 ·
  https://normograma.dian.gov.co/dian/compilacion/docs/decreto_1377_2013.htm (consulted 2026-12-07)
- Decreto 090 de 2018 (who must register in the RNBD; modifies Decreto 1074 de 2015 arts.
  2.2.2.26.1.2 and 2.2.2.26.3.1). https://www.funcionpublica.gov.co/eva/gestornormativo/norma_pdf.php?i=85039
- SIC, Circular Externa 005 de 2017 (countries with an adequate level of protection, includes the
  United States). https://normograma.dian.gov.co/dian/compilacion/docs/circular_superindustria_0005_2017.htm
- SIC, Concepto 13-55869 (revocation and deletion; legal/contractual duty to remain).
  https://sedeelectronica.sic.gov.co/sites/default/files/normatividad/Concepto_13-55869.pdf
- SIC, Concepto 15-039288 (deletion through a claim, Ley 1581 art. 15).
  https://sedeelectronica.sic.gov.co/sites/default/files/normatividad/Concepto_15-039288.pdf
- Código Sustantivo del Trabajo, arts. 23, 24, 57(7).
  http://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo.html
- Decreto 2616 de 2013 (contributions for dependent workers paid for periods under one month),
  compiled in Decreto 1072 de 2015 (art. 2.2.1.6.4.2 ff.).
  https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=65326
- Ley 1607 de 2012, arts. 178–179 (UGPP powers and sanctions; art. 179 amended by Ley 1819 de
  2016 art. 314). https://www.funcionpublica.gov.co/eva/gestornormativo/norma_pdf.php?i=56254
- Estatuto Tributario, arts. 592, 593, 594-3 (who must file income tax).
  http://www.secretariasenado.gov.co/senado/basedoc/estatuto_tributario.html
- Resolución DIAN 000238 de 2025 (UVT 2026 = COP 52,374).
  https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0238_2025.htm
- Ley 1480 de 2011 (consumer statute), arts. 29–30 (advertising; misleading advertising).
  http://www.secretariasenado.gov.co/senado/basedoc/ley_1480_2011.html
- Ley 599 de 2000 (Código Penal), arts. 246 (estafa) and 289 (falsedad en documento privado).
  http://www.secretariasenado.gov.co/senado/basedoc/ley_0599_2000.html
- Ley 1266 de 2008 (financial habeas data). http://www.secretariasenado.gov.co/senado/basedoc/ley_1266_2008.html
- Ley 43 de 1990 (public accountants). http://www.secretariasenado.gov.co/senado/basedoc/ley_0043_1990.html

AWS:

- Amazon Bedrock data protection (prompts and outputs not stored or used for training):
  https://docs.aws.amazon.com/bedrock/latest/userguide/data-protection.html
- AWS Data Processing Addendum: https://d1.awsstatic.com/legal/aws-dpa/aws-dpa.pdf

Note: the Secretaría del Senado site did not respond on 2026-12-07; article texts were checked
against the Función Pública and DIAN normograma compilations. Links to the Secretaría del Senado
are given as the canonical source and should be re-checked.
