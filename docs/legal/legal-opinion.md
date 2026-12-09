# Colombian pilot: AI-assisted legal opinion (draft)

> AI-assisted legal analysis, not advice from a licensed attorney.
>
> Prepared 9 December 2026 for Pablo Nicolás Marín. This is a source-based risk assessment, not an attorney-client opinion or a finding about any household's actual employment relationship. Colombia only. Facts assumed: Pablo's mother is the worker; two households independently pay for her work; one landlord sees a certificate. Confirm these facts privately before acting. The legal classification of her work, identity of the employer, applicable contribution mechanism and validity of a retention exception require individual advice. Sources are official statutes, court materials and regulator/government channels listed below. The older `risks.md` contains hypotheses, not binding authority.

## Decision before the pilot

**No: do not run a live identifiable pilot on the current drafts. Conditional yes after the gates below, limited to the four consenting participants and no real-data video unless separately authorized.** The app can document a payment, not determine whether the worker is an employee. Calling the payer a “witness” does not change an employment relationship. An electronic payment record can be admissible evidence, including against the payer. The 2025 labor reform now expressly addresses written contracts and PILA registration for paid domestic work; the earlier risk analysis omits it.[1][2][8][9]

Before any real registration or sharing:

1. **Labor (high):** Explain the evidence risk to each household in Spanish *before* its first confirmation; do not imply confirmation cannot affect obligations. Ask the households and worker to establish, independently of the app, who hires, directs and pays for the work and to obtain free labor guidance on formalization, benefits and applicable contribution rules. A notice is not a substitute for compliance. If the arrangement is paid domestic work, specifically check Ley 2466 de 2025 art. 33 and Ley 1788 de 2016 art. 2; do not assume that every day worker qualifies for the Decreto 2616 mechanism.[1][2][3][4]
2. **Data (high):** Publish an accurate es-CO policy with controller domicile, address and phone (obtain privately; do not invent), working rights mailbox, concrete retention and actual backup period; verify that signup, deletion and rights requests really work. Do not collect a witness's name before their authorization. Show an informed authorization before collecting signup email or keep that pre-authorization step strictly necessary and documented; obtain and preserve each user's separate authorization before creating the link. The signed pilot form does not replace in-app notice/proof.[5][6]
3. **Deletion (high):** Do not promise that retaining a linkable, pseudonymous ledger after revocation is automatically justified by a Terms clause. Either obtain a case-specific opinion/authority for a necessary retention duty or design a deletion/objection path that erases the former person's linkable data, with appropriate disclosure to the other party; verify the implemented path and backup lifecycle before accepting real records.[5][6]
4. **Sharing/research (medium):** Give the landlord only a deliberately issued, expiring, revocable summary and the limits box. Obtain separate optional research and image/voice authorizations; keep the person cared for entirely out of data and media. Use only labeled demo accounts for fabricated disputes. Never advertise the summary as a government document or guaranteed proof of income.[5][8][9]

**If these gates cannot be met by 14 December 2026, postpone the real pilot and use synthetic demo data.** The drafts and specs are not proof that deployed behavior exists. No legal approval is claimed here.

## Answers to all seven questions in `lawyer-review-packet.md`

### 1. Does confirming create or negate employment? Is the notice candid?

**Short answer:** Neither. The proposed sentence is defensible only if it does not imply that an existing relationship is free of labor duties; “could be evidence” is candid but can be clearer. **Risk: high.**

**Law and reasoning:** CST arts. 22–23 define the contract and its elements (personal service, continued subordination, remuneration); art. 24 presumes a labor contract where personal work is shown. A written employment contract is not generally needed for a labor relationship to exist, but Ley 2466 de 2025 art. 33 specifically requires a written contract and PILA registration for remunerated domestic work; registration is not a condition for the contract's existence. Ley 1788 de 2016 art. 2 includes domestic and day workers in the service-bonus provision when they are dependent employees. It is not possible to classify this caregiver without the actual facts. Electronic messages are not inadmissible merely because they are electronic (Ley 527 de 1999 arts. 5, 10–11); the judge weighs reliability and identification; CGP arts. 243–244, 247 cover private documents/messages. A digest and OTP do not authenticate legal identity or prove funds moved.[1][2][3][8][9]

**Concrete change:** Replace the witness notice with the cautious bilingual copy in `witness-notice.md`; at each confirmation show the amount/date and a short link to the full disclosure. Remove the Terms suggestion that confirmation means nobody is an employer/employee. Do not say it is “legally invalid”; say it is not an official or employment certificate. Escalate any labor classification question to the Ministry/consultorio.

### 2. Who owes labor/social-security duties when one family member pays for another? Does this record materially alter risk?

**Short answer:** Paying is relevant evidence, not a conclusive test of who hired or directed the worker. An additional co-confirmed record may strengthen the evidentiary trail compared with a bare transfer, but the legal duties exist regardless. **Risk: high.**

**Law and reasoning:** The CST art. 23 test requires attention to actual personal work, remuneration and subordination, and art. 24's presumption; labels and who receives the care do not alone allocate responsibility. A payment ledger names a payer and dates/amounts, whereas a transfer may independently prove movement of funds; the relative evidentiary weight is fact-dependent under Ley 527 arts. 10–11 and CGP arts. 243–244, 247. For dependent part-month workers earning less than a monthly minimum with the same employer, Decreto 2616 de 2013 arts. 2, 5–6 provides a weekly contribution mechanism; it is *not* an exemption from social security or benefits. Ley 2466 de 2025 art. 33 introduces specific domestic-work formalization and part-time contribution provisions, which must be read with the applicable social-security implementation. No primary source identified here gives a categorical rule that the daughter/payer rather than the person cared for is always the employer.[1][2][4][8][9]

**Concrete change:** Do not name either family member as the employer in the app; do not collect patient names, schedules or tasks. Tell each household outside the app that confirmation does not settle its obligations and give a route to a free labor consultation. Do not present deleting or avoiding Constancia as a way to avoid existing duties.

### 3. Are invitation acceptance and signup authorization sufficient, including the pre-consent witness name?

**Short answer:** The two-step design can establish authorization *after* consent if genuinely informed and provable; it does not cure advance collection of a witness's identifying name. **Risk: high.**

**Law and reasoning:** Ley 1581 arts. 3(c), 4, 8, 9 and 17(b) require purpose-limited, informed authorization before processing (subject to statutory exceptions), with proof retained. Decreto 1377 arts. 5–8 require informing the subject of purposes/rights and permitting later consultation of authorization; silence does not authorize. The Constitutional Court in C-748/2011 discusses prior, express, informed authorization. A worker-entered short name can identify a person in this household context. A 37-day purge reduces exposure, but does not supply that person's prior authorization. OTP establishes inbox control only, not the named person's identity. The signup email itself is personal data and is collected before the post-OTP profile checkbox.[5][6][7]

**Concrete change:** Prefer a generic invitation with no stored witness name until the invited adult chooses/approves their display name after reading the es-CO notice; if that cannot ship, do not invite real witnesses. Before email entry display controller, purpose, link to policy and affirmative authorization (or document the narrow necessary authentication processing and immediately seek full authorization). Log exact privacy/notice versions, affirmative choices, server times and the name actually shown; keep optional research/media consents independent. Add a separate, prominent consent to publicly display the selected witness label on certificates, not a blanket consent to every later purpose.

### 4. Can a Terms clause justify retention of the linkable ledger after account deletion?

**Short answer:** Not safely as written. “Pseudonymous” is not “anonymous” when the other participant can identify the person. A self-drafted perpetual “lasting statements” clause is not proven to be the legal/contractual duty in the exception. **Risk: high.**

**Law and reasoning:** Ley 1581 art. 3(c) covers identifiable or determinable persons; arts. 4 and 8(e) preserve purpose, access, correction and revocation/deletion rights. Decreto 1377 art. 9 permits a request at any time and excepts a real legal/contractual duty to remain; art. 11 limits duration to necessity and the purpose, with any required longer retention justified. The other person's evidentiary interest is important, but the cited texts do not automatically convert it into a duty on the former participant. A label like “Former witness” plus link and amount/date can be reidentified by the worker. The same issue arises when the worker deletes. An unqualified “delete your data” promise is misleading if linkable rows remain.[5][6]

**Concrete change:** Terms and privacy now explicitly disclose this as a **proposed, disputed** retained record and provide an email route to object/request erasure; never promise that all personal data is gone. Before live data, settle a documented retention decision with free legal help, implement a working case-by-case erasure/restriction process (including linkability, exported certificate content, auth and backups), or do not launch real records. Do not treat withdrawing consent as automatically extinguishing the other party's own data or as automatically authorizing indefinite retention.

### 5. Can Pablo be the controller, and what publication/contact/complaint process is needed?

**Short answer:** An individual can be a controller; this draft is not publication-ready because it omits required contact particulars and has unverified operational promises. A personal email can be a channel if actively monitored, but is not the whole policy. **Risk: high.**

**Law and reasoning:** Ley 1581 art. 3(e) defines a controller as a natural or legal person; arts. 14–16 set queries (10 working days + up to 5 on reasoned notice), claims (15 + up to 8), and prior approach to controller before a SIC complaint; art. 17 sets controller duties. Decreto 1377 art. 13 requires name, domicile, address, email and phone, the data uses and purposes, rights, rights-handling area/procedure, effective date and retention; art. 15 governs a short privacy notice and access to the full policy. Decree 90 of 2018 narrows *database registration* scope; being outside RNBD does not waive these duties. Operator territorial facts not verified here; no categorical conclusion about a foreign operator.[5][6][14]

**Concrete change:** Fill domicile/address/phone through a private channel, confirm a monitored mailbox and a named person/procedure handling rights (without publishing home details until a lawful practical contact arrangement is established), publish es-CO text, preserve request/response logs outside the repo, verify identity proportionately and make SIC escalation clear. Do not advertise a guaranteed deletion button until it exists. Do not write “[N] days” in the public policy.

### 6. Is self-declared adulthood enough, and what about a minor's data?

**Short answer:** An unticked 18+ declaration is a useful low-friction filter, not proof of age. Exclude known or suspected minors and any care recipient's data. **Risk: medium** (high if a minor or health information is actually captured).

**Law and reasoning:** Ley 1581 art. 7 protects minors' data; Decreto 1377 art. 12 requires their best interests and rights, and legal representative authorization after hearing the minor as appropriate. Ley 1581 arts. 5–6 add special restrictions for sensitive (including health) data. The source texts do not prescribe ID collection as the sole way to exclude minors; collecting IDs for everyone would add risk. A worker can still enter a minor's name in a display field or show them in a screenshot.[5][6]

**Concrete change:** Retain separate default-off adulthood declaration; reject suspected underage signups/invitations, offer prompt deletion via the privacy mailbox, prohibit names/health information about care recipients, and do not collect images of them. Assess a minor's request individually rather than rely on the declaration. Keep free-text fields removed as in approved specs 002/003.

### 7. Is the retention/deletion schedule lawful (invitations, backups, proof, research)?

**Short answer:** Some periods are plausible operational choices, not statutory safe harbors. Current “[N]”, “[PROPOSAL]” and unconfirmed execution are blockers. **Risk: high.**

**Law and reasoning:** Ley 1581 arts. 4, 8, 17(b), and Decreto 1377 arts. 9, 11 require minimization, purpose-limited retention, rights handling and proof of authorization. No cited provision makes 37 days for unaccepted names, 24 months for inactive accounts, or indefinite consent proofs automatically lawful. A 14-day application-log period is not a verified AWS backup period. Pseudonymous version IDs and research events can be linkable to an account and are still data; spec 010 AC-9's event deletion should actually run on consent withdrawal and at the pilot end, not merely on account deletion. A legal hold, if any, needs a specific basis, scope and review. External paper/screenshot copies cannot be remotely recalled.[5][6]

**Concrete change:** Eliminate stored pre-consent witness names (rather than rely on a 37-day limit); inventory operational data, identity links, certificate content, AI letters, events, logs and backups; publish a verified schedule and test deletion for both roles and every store. Set and enforce actual backup purge timing and research-consent withdrawal. Document why authorization/deletion audit proof is kept, minimal fields, access and review date; do not promise “without email” if an audit record can still be linked. At the 28 February 2027 review, stop and delete research events as spec 010 requires, subject only to a documented lawful hold.

## Adjacent legal checks and spec amendments (not made here)

- **Electronic evidence:** Ley 527 arts. 5, 10–11 and CGP arts. 243–244, 247 support admitting and assessing electronic material, not official certification, presumptive truth or a guaranteed outcome. Amend spec 001 AC-8 to the full cautious bilingual notice below and keep spec 006 AC-2's anti-overclaim box; amend Terms/UI to avoid “no legal validity.”[8][9]
- **Domestic work:** add Ley 2466 de 2025 art. 33 to the labor risk/spec decision record and revisit the unqualified Decreto 2616 claim in the PRD/risks; benefits include Ley 1788 art. 2. This is an explicit correction of an older analysis, not a classification of every caregiver.[2][3][4]
- **Consent:** amend spec 001 AC-1/3 to give an appropriate notice/authorization before email collection and AC-4/18/19 to avoid a pre-consent witness label; AC-8/20 should store the accepted exact notice, selected name and separate disclosure permission, not only a version identifier.[5][6]
- **Deletion:** amend spec 009 AC-5/11/13/14/17/18 (and dependent specs 004–006) to avoid assuming that linkable pseudonymous rows are lawful to keep by contract; add objection, individual review, proven retention basis and deletion/restriction alternatives. AC-23 must use the observed backup duration, not a proposed one. Public policy must match implemented behavior.[5][6]
- **Pilot research:** amend spec 010 AC-9 to delete linkable research events when optional measurement consent is withdrawn (not just stop new events), and test the February review job. Avoid any verifier tracking. Obtain separate media authorization for *each* person who appears; a family member cannot authorize another adult's appearance merely by paying.[5][6]
- **Financial data:** Ley 1266 de 2008 art. 1 particularly addresses financial, credit, commercial and services data. A limited worker-to-landlord supporting record is not automatically a credit bureau; a lender/scoring/credit-reporting pivot needs a fresh scope assessment before shipping. Do not promise it is categorically exempt.[10]

## Free official help routes for unresolved high risks

- **University consultorios jurídicos:** Ministry of Justice directory describes their services; ask one with a labor and data-protection clinic to review the actual household facts, draft notice and deletion basis. Eligibility and availability vary.[11]
- **SIC data-protection channel:** seek general guidance and use its data-rights complaint route after approaching the controller first; SIC does not pre-approve this product or replace counsel.[5][12]
- **Ministerio del Trabajo:** use its PQRSD/appointment channel or territorial labor inspection for the household's employment, domestic-work formalization and contribution questions. Do not submit identifiable pilot data unless necessary.[13]

## Sources

[1] http://secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo.html (CST arts. 22–24)
[2] https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=260676 (Ley 2466 de 2025, art. 33)
[3] http://secretariasenado.gov.co/senado/basedoc/ley_1788_2016.html (Ley 1788 de 2016, art. 2)
[4] https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=65326 (Decreto 2616 de 2013, arts. 2, 5–6)
[5] http://secretariasenado.gov.co/senado/basedoc/ley_1581_2012.html (Ley 1581 de 2012, arts. 3–9, 14–17)
[6] https://funcionpublica.gov.co/eva/gestornormativo/norma.php?i=53646 (Decreto 1377 de 2013, arts. 5–13, 15; compiled in Decreto 1074 de 2015)
[7] https://www.corteconstitucional.gov.co/relatoria/2011/c-748-11.htm (C-748/2011, prior, informed consent)
[8] http://secretariasenado.gov.co/senado/basedoc/ley_0527_1999.html (Ley 527 de 1999, arts. 5, 10–11)
[9] http://secretariasenado.gov.co/senado/basedoc/ley_1564_2012_pr008.html (CGP, Ley 1564 de 2012, arts. 243–244, 247)
[10] http://secretariasenado.gov.co/senado/basedoc/ley_1266_2008.html (Ley 1266 de 2008, art. 1)
[11] https://minjusticia.gov.co/Sede-Electronica/Paginas/consultorios-juridicos.aspx (Ministry of Justice directory)
[12] https://www.sic.gov.co/consultas-y-reclamos-pdp (SIC data-rights channel)
[13] https://pqrsd.mintrabajo.gov.co:9444/SedeElectronicaWeb/seg/CU004-2.xhtml (Labor Ministry PQRSD)
[14] https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=85039 (Decreto 90 de 2018, art. 1)

## Resumen en español (es-CO)

Este análisis fue asistido por IA y no reemplaza la asesoría de un abogado con licencia. **No recomiendo iniciar el piloto con datos reales y los textos actuales.** Confirmar pagos no crea ni descarta por sí solo una relación laboral, pero deja un registro que podría servir como prueba. Si el trabajo corresponde a servicio doméstico remunerado, se deben revisar las obligaciones de contrato escrito, prestaciones y aportes, incluida la reforma de 2025; el nombre “testigo” no cambia la ley.[1][2][3][4][8]

Antes de invitar a las dos familias: explicarles el riesgo en español, verificar las obligaciones laborales por un canal gratuito, no guardar el nombre de la persona invitada antes de su autorización, completar el aviso de privacidad con los datos exigidos del responsable, comprobar los plazos reales de borrado y las copias de seguridad, y resolver cómo atender la supresión de pagos que aún permiten identificar a quien cerró su cuenta. La persona arrendadora solo debe recibir un resumen compartido voluntariamente, con fecha de vencimiento y límites claros. Si no se cumplen esas condiciones, usar únicamente cuentas de demostración.[5][6][8][9]
