# First-user walkthrough, 2026-12-10

Simulated walkthrough with Playwright, not a test with real people. It does not replace the pilot sessions in `pilot/usability-test.es.md`.

- **Method:** `tests/e2e/walkthrough.spec.ts` runs the full journey in es-CO at 360×800 (Pixel 5 profile, Bogotá time zone) against the same mocked backend approach as the e2e suite. It uses three browser contexts that share one stateful mock: Marisol (worker), Doña Luz (payer, the "witness") and a landlord.
- **Screenshots:** `test-results/walkthrough/NN-step.png` (full page, 360 px). Playwright empties `test-results/` at the start of each run, so regenerate with
  `env -u LD_LIBRARY_PATH npx playwright test tests/e2e/walkthrough.spec.ts --project=mobile`.
  The spec also fails if any step scrolls sideways at 360 px.
- **Personas:** Marisol, 46, caregiver in Bogotá, Android, low digital confidence, has never heard of "time zones". Doña Luz, 68, opens a WhatsApp link and confirms. A landlord who only opens `/v`.
- **Severity:** blocker (she cannot continue alone), confusing (she hesitates, errs or misreads), polish.
- **Limits:** the backend is mocked, so email delivery, WhatsApp opening and real Android keyboards were not tested. Headless Chromium shows native date fields as mm/dd/yyyy; a real es-CO phone shows dd/mm/yyyy, so that was not judged.

## Marisol

### 1. Landing (`01-landing`)
- **Sees:** headline "Tus pagos, confirmados por quienes te pagaron", an example receipt, three steps, then the sign-in form at the very bottom.
- **Does:** taps "Inicia sesión o crea tu cuenta" and the page jumps to the form.
- **Hesitation:** none. The example receipt and the three states explain the idea well.
- **Severity:** none. **Fix:** none.

### 2. Email (`02-sign-in-email`)
- **Sees:** "Inicia sesión", a line that repeated the landing pitch, an email field and "Enviar código".
- **Hesitates:** nothing says there is no password, or what happens after she sends the email.
- **Severity:** confusing. **Fix (done):** new text "Escribe tu correo. Te enviamos un código para entrar, así que no necesitas contraseña."

### 3. Code (`03-email-code`)
- **Sees:** "Enviamos un código a …", a 6-digit field, "Inicia sesión", "Enviar otro código", "Usar otro correo".
- **Hesitates:** she has to leave the page to open her mail. If the email lands in spam she has no hint.
- **Severity:** confusing. **Fix (done):** the notice now ends "Si no lo ves, revisa la carpeta de correo no deseado."

### 4. Profile (`04-profile-setup-empty`, `05-…-consent-error`)
- **Sees:** name, then **"Zona horaria"** with the text `America/Bogota`, then a long consent paragraph and an age checkbox.
- **Fails:** "zona horaria" means nothing to her and the field asks for an English code she cannot type. In the best case she leaves it alone; if she touches it, she can no longer save.
- **Severity:** blocker. **Fix (done):** a select labelled "País" (Colombia first), with the stored IANA value unchanged. The default is the browser zone if listed, otherwise Bogotá. A line explains why: "Lo usamos para saber qué día es «hoy» cuando registras un pago." Details are under "Time zone select" below.
- **Hesitates:** the consent paragraph shows "[nombre del responsable]" and is dense. The errors for the two checkboxes are clear and sit next to each box.
- **Severity:** confusing. **Fix:** none, because the placeholder comes from a missing env var (needs Pablo) and the legal wording is not ours to cut.

### 5. Home, no witness yet (`06-home-empty`)
- **Sees:** "Necesitas un testigo activo para registrar un pago.", the button "Invitar testigo", and below it "Aquí empieza tu historial de pagos."
- **Hesitates:** "testigo" sounds like a court witness. She does not know it means the person who pays her. The two sentences also point in different directions.
- **Severity:** confusing. **Fix (done):** "Un testigo es la persona que te paga y confirma tus pagos. Invita a la primera para empezar a registrar pagos." The empty-history line only shows once she can record.
- **Open for Pablo:** whether to rename "testigo" in the UI (see below).

### 6. Navigation (`06-…` and all later screens)
- **Sees:** four tabs. "Perfil" wrapped alone onto a second line.
- **Severity:** polish. **Fix (done):** below 480 px the tabs sit in a 2×2 grid.

### 7. Invite form and share (`07-invite-form`, `08-invite-ready`)
- **Sees:** "Nombre visible del testigo" with a good hint ("Doña Patricia"), then "Invitación lista" with a WhatsApp button, the link and "Copiar enlace".
- **Hesitates:** the ready screen did not say who the link is for or what the person will do with it.
- **Severity:** polish. **Fix (done):** "Envíaselo a Doña Luz por WhatsApp. Cuando lo abra, podrá confirmar tus pagos."

### 8. Record payment (`14-record-payment-empty`, `15-…-dotted-amount`, `16-…-filled`)
- **Sees:** witness select, "Usar captura", "Valor", currency, date and method. The method list names Nequi and Daviplata.
- **Fails:** she types **450.000**, the way every Colombian writes it. The form accepts digits only and answers "Escribe un valor válido para esta moneda." without saying what to change.
- **Severity:** confusing, close to a blocker for a low-confidence user. **Fix (done):** a hint under the field, "Escribe solo números, sin puntos, comas ni «$». Por ejemplo: 450000." (for currencies with cents it explains the decimal separator). Making the field accept `450.000` would be better, but that is in `payment-values.ts`, outside this brief.
- **Hesitates:** "Usar captura" does not say what it captures. **Fix (done, es only):** "Usar captura de pantalla".

### 9. Payment saved (`17-payment-saved-share`)
- **Sees:** "Pago registrado.", the card marked "Declarado", the note "En espera de la confirmación de la otra parte.", then "Pedir confirmación".
- **Hesitates:** nothing connects the note to the button below it. She could close the app and wait for Doña Luz to act on her own.
- **Severity:** confusing. **Fix (done):** for the worker's own pending version the note reads "Falta que la otra parte lo confirme. Toca «Pedir confirmación» para mandarle el enlace por WhatsApp."

### 10. Payments list, confirmed (`20-payments-confirmed`)
- **Sees:** $ 450.000, Doña Luz, the date, "Confirmado por las dos partes" with the carbon-copy sheet.
- **Severity:** none.

### 11. Certificate: empty, form, preview, issued, list (`21`–`25`)
- **Sees:** a clear form (period, witnesses, validity) and a readable preview; the issued screen has WhatsApp, copy, print and a QR.
- **Hesitates:** "Válida por 7/30/90 días" does not say what happens when it ends. "Cuenta nueva: creada menos de 30 días…" will appear for every pilot witness in the first month (by spec 006).
- **Severity:** polish. **Fix (done):** under validity, "Después de este plazo, el enlace deja de mostrar tu constancia."

## Doña Luz (payer, 68)

### 12. Opens the WhatsApp link (`09-witness-opens-invitation`)
- **Sees:** a bare "Inicia sesión" page: "Inicia sesión con tu correo para revisar la invitación."
- **Fails:** nothing says who invited her or why. She is likely to close it. (The invitation preview needs a session, so the name cannot be shown before sign-in.)
- **Severity:** confusing, and the most likely drop-off point. **Fix (done):** "Alguien te invitó a confirmar pagos en Constancia. Escribe tu correo y te enviamos un código para ver la invitación. No necesitas contraseña." The payment link has the same fix.

### 13. Profile, then invitation (`10-witness-profile-setup`, `11-witness-invitation`)
- **Sees:** the same profile form (now with the country select), then "Marisol te pide que confirmes los pagos que le haces" with four bullets and "Aceptar y continuar".
- **Hesitates:** "importe" is Spanish from Spain; in Colombia she says "valor". The legal bullets are long but each is clear.
- **Severity:** polish. **Fix (done):** "importe" became "valor" and the text points to the real button "Confirmar pago". The same word was fixed in the landlord's "Qué significa" text.

### 14. Accepted, then home (`12-witness-accepted`, `13-witness-home`)
- **Sees:** "Aceptaste la invitación." and "Volver a Constancia". The button opens a **worker's** home: "Necesitas un testigo activo para registrar un pago. Invitar testigo".
- **Fails:** she is a payer. The screen tells her to find a witness and gives no hint of what happens next.
- **Severity:** confusing. **Fix (done):** the notice says "Cuando ella registre un pago, te mandará un enlace para que lo confirmes. Por ahora no tienes que hacer nada más." Her home shows "Aquí aparecen los pagos que tú registres. Los pagos que debas confirmar te llegan por un enlace." and "Invitar testigo" becomes a secondary button.

### 15. Reviews and confirms (`18-witness-review-payment`, `19-witness-confirmed`)
- **Sees:** "Revisa el pago", $ 450.000, who recorded it, then "Confirmar pago", "No coincide", "No reconozco este pago". After the tap: "Pago confirmado." with the carbon-copy sheet.
- **Hesitates:** the label "Testigo: Doña Luz" names herself as the witness. After confirming, the page still says "Revisa el pago" and offers "Pedir una corrección".
- **Severity:** polish. **Fix:** none (needs a decision on the vocabulary).

## Landlord (`26-verifier`)

- **Sees:** a green banner "El contenido coincide con el código 0904-…", an empty "Código en el papel" field, then the certificate with period, totals, witnesses, "Qué significa" and "Qué no significa".
- **Hesitates:** "El contenido coincide con el código…" is not clear to someone who only wants to know whether the payments are real. The paper-code field is narrower than the banner it sits in.
- **Severity:** polish. **Fix:** not done. The page lives in `src/app/v/` and `src/lib/verifier/`, which this brief excludes, and its wording comes from spec 006.

## Time zone select

- Label "País" / "Country", with the saved value still the IANA id in `time_zone`.
- One zone per country: Colombia, Perú, Ecuador, Venezuela, Panamá, Chile, Argentina. Mexico (Ciudad de México, Cancún, Tijuana), Brazil (São Paulo, Manaus) and the US (Nueva York, Chicago, Denver, Los Ángeles) list their main cities as separate options.
- Country names come from `Intl.DisplayNames`, so they follow the active language. City names are in the i18n files (`zone.*`).
- A saved zone that is not in the list is added as its own option, so existing profiles display correctly and keep their value. An invalid saved zone is still rejected before any request ("Elige un país de la lista.").

## Findings table

| # | Step | Problem | Severity | Fixed |
|---|---|---|---|---|
| 1 | Profile | Time zone is a free-text field asking for `America/Bogota` | blocker | yes |
| 2 | Profile | "[nombre del responsable]" in the consent text (missing env var) | confusing | no, needs Pablo |
| 3 | Sign-in email | No hint that there is no password | confusing | yes |
| 4 | Sign-in code | No hint to check spam | confusing | yes |
| 5 | Home, no witness | "Testigo" unexplained; two contradictory sentences | confusing | yes (copy); vocabulary open |
| 6 | All screens | "Perfil" tab wraps alone at 360 px | polish | yes |
| 7 | Invite ready | Does not say who the link is for | polish | yes |
| 8 | Record payment | `450.000` rejected with a generic error | confusing | yes (COP/CLP accept thousands separators; orchestrator follow-up) |
| 9 | Record payment | "Usar captura" is vague | polish | yes (es) |
| 10 | Payment saved | Waiting note not tied to "Pedir confirmación" | confusing | yes |
| 11 | Certificate form | Validity period unexplained | polish | yes |
| 12 | Witness opens link | Sign-in page does not say who invited her or that there is no password | confusing | yes |
| 13 | Invitation | "importe" (Spain); wrong button name | polish | yes |
| 14 | After accepting | Lands on a worker's "find a witness" screen, no next step | confusing | yes |
| 15 | Witness confirms | Labels her "Testigo"; "Pedir una corrección" after confirming | polish | no |
| 16 | Verifier | Banner wording; paper-code field narrower than banner | polish | no (out of scope) |

## Needs Pablo

1. **Operator name.** The consent text shows `[nombre del responsable]` / `[operator name]` because the operator env var is not set. Not invented.
2. **"Testigo" in the UI.** `DESIGN.md` reserves "cliente" for the person who paid, but the screens say "testigo". Marisol and Doña Luz will not read "testigo" as "the person who pays me". This walkthrough only added explanations; renaming is a product decision that touches every catalog string and test.
3. **Amounts with dots.** Accepting `450.000` and `$450.000` needs a change in `src/components/payment-values.ts` (`amountMinor`). Marked "decide" because `.` is a decimal separator for other currencies.
4. **Verifier banner and paper-code field.** Out of scope here (spec 006, `src/app/v/`, `src/lib/verifier/`).
5. **Real-device check.** This was a simulation. Run P-T1 to P-T6 of `pilot/usability-test.es.md` on a real Android phone, especially the email step.
