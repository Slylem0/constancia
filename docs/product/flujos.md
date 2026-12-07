# Flujos clave — Constancia

Tres personas, tres flujos. Vocabulario y componentes: `DESIGN.md`. Prototipos:
`design/prototipos/verificador.html` y `design/prototipos/certificado.html`.

Supuestos que el PRD o el arquitecto deben confirmar (están marcados con **[S]** en el texto):
- S1. La trabajadora entra con su número de teléfono y un código por SMS o con un correo con
  código (Cognito, sin contraseña).
- S2. La empleadora confirma desde un enlace. La primera vez comprueba su teléfono o correo
  con un código; no crea contraseña ni perfil.
- S3. El verificador no tiene cuenta. Solo ve lo que la trabajadora decidió compartir.
- S4. Un pago confirmado es inmutable; una corrección es una versión nueva que necesita las dos
  confirmaciones.

---

## Flujo 1 · La trabajadora (Marisol)

Objetivo: anotar un pago en menos de 15 segundos, ver su historial y compartir su constancia.
Contexto: Android de gama media, datos limitados, a menudo en la combi o al salir del trabajo.

### 1.1 Bienvenida (primer uso)
- **Contenido:** isotipo; "Tus pagos, con testigo. Junta la prueba de tu trabajo mes a mes y
  compártela cuando te pidan boletas."; botón principal "Empezar"; enlace "Ya tengo cuenta".
- **Selector de idioma** visible (Español / Português / English).
- **Estados:** sin conexión → la franja de sin conexión y el botón deshabilitado con la razón.

### 1.2 Entrar **[S1]**
- **Pantalla A:** "Tu número de celular" (campo con prefijo +51 editable) → "Enviar código".
- **Pantalla B:** "Escribe el código que te llegó por SMS" (6 cifras, autocompletado del
  sistema) → entra sola al completar.
- **Estados:** código incorrecto ("Ese código no es. Revisa el SMS o pide otro."); reenviar
  disponible a los 30 s con cuenta atrás; sin señal.
- **Primera vez:** "¿Cómo te llamas?" (nombre que verá quien reciba su constancia) y la frase
  "Este nombre lo escribes tú; no pedimos tu DNI".

### 1.3 Mis pagos (inicio)
- **Contenido:** saludo corto ("Hola, Marisol"); resumen del mes en curso: "Octubre: 12 pagos,
  S/ 1 850 confirmados" + "1 esperando confirmación"; lista de tarjetas de pago agrupadas por
  mes; botón principal fijo abajo "Anotar pago"; acceso a "Mi constancia" y a "Quién me paga".
- **Estados:**
  - Vacío, sin empleadoras → "Invita a quien te paga…" + botón "Invitar".
  - Vacío, con empleadoras → hoja punteada vacía + "Anota tu primer pago".
  - Carga → esqueletos con forma de hoja.
  - Sin conexión → franja; los pagos anotados quedan como borrador punteado.
  - Hay discutidos → aviso arriba: "Sra. Rosa no está de acuerdo con 1 pago. Revísalo."

### 1.4 Invitar a quien me paga
- **Contenido:** "¿Cómo se llama?" (Sra. Rosa); "¿Cómo le avisamos?" (botones: WhatsApp, SMS,
  copiar enlace). Vista previa del mensaje que recibirá, editable:
  "Hola, soy Marisol. Anoto mis pagos en Constancia para tener prueba de mi trabajo. ¿Me
  confirmas los pagos que me haces? Es un toque y no tienes que instalar nada: ‹enlace›".
- **Por qué funciona:** se presenta como referencia y no como contrato (riesgo de arranque en
  frío del PRD).
- **Estados:** invitación enviada ("Le enviamos la invitación. Te avisamos cuando acepte.");
  invitación pendiente en la lista "Quién me paga", con "Reenviar".

### 1.5 Anotar pago (la pantalla de los 15 segundos)
- **Contenido (una sola pantalla):**
  1. **Monto**: teclado numérico abierto de entrada, `S/` fijo, cifra grande.
  2. **Quién pagó**: botones con los nombres ya conectados (si hay uno, viene marcado).
  3. **Cuándo**: chip "Hoy" marcado; "Ayer"; "Otra fecha".
  4. **Cómo**: "Efectivo" / "Yape o Plin" / "Transferencia" (opcional, colapsado).
  5. Botón principal "Anotar pago".
- **Después:** la tarjeta aparece arriba de la lista como **declarada** ("Esperando que Sra.
  Rosa confirme") y se envía el aviso a la empleadora. Toast: "Pago anotado. Le avisamos a Sra.
  Rosa."
- **Estados:** sin monto → error en línea; monto muy distinto a lo habitual (más del triple de
  la media) → pregunta suave "¿S/ 4 500? Normalmente anotas unos S/ 450." [Sí, es correcto]
  [Corregir]; sin conexión → se guarda como borrador y se envía al volver la señal.

### 1.6 Detalle de un pago
- **Contenido:** la hoja grande con todos sus datos; línea de tiempo: "Anotado por ti, 14 oct
  18:40" → "Confirmado por Sra. Rosa, 15 oct 09:12"; si hay versiones, la lista de versiones con
  la anterior tachada.
- **Acciones según estado:**
  - Declarado → "Recordarle" (reenvía el enlace) y "Borrar" (solo antes de la confirmación).
  - Confirmado → "Pedir corrección" (abre una versión nueva que necesitará las dos firmas
    **[S4]**). No existe "Editar".
  - Discutido → muestra el motivo de la empleadora y "Aceptar su monto (S/ 400)" o "Mantener
    el mío". Si mantiene el suyo, el pago queda **discutido** a la vista y no cuenta como
    confirmado.

### 1.7 Mi constancia (certificado) → prototipo `certificado.html`
- **Contenido:** botones "Compartir" (principal) y "Descargar PDF"; el documento (ver
  `DESIGN.md` § Certificado); nota: "Quien reciba este documento verá el resumen y los meses.
  No verá los nombres de tus empleadoras ni cada pago por separado."
- **Opciones antes de compartir (hoja inferior):** periodo (últimos 3, 6 o 12 meses o
  personalizado); mostrar u ocultar el rango de ingreso; mostrar el distrito de cada empleadora
  (sí/no). Botón "Crear documento".
- **Compartir:** abre el menú del sistema con el enlace corto y el PDF (WhatsApp primero).
- **Estados:**
  - Menos de 1 mes de pagos confirmados → la constancia se puede crear, pero avisa: "Todavía
    tienes pocos pagos confirmados. Quien la reciba lo verá así."
  - Documentos emitidos → lista "Documentos que compartiste" con versión, fecha y "Retirar"
    (el enlace deja de verificar y muestra "Marisol retiró este documento").
  - Generando PDF → botón en carga "Preparando PDF…".

---

## Flujo 2 · La empleadora-testigo (Sra. Rosa)

Objetivo: confirmar o discutir un pago con un toque, sin crear una cuenta complicada.
Contexto: recibe un WhatsApp o un SMS de Marisol; no conoce la app y no quiere compromisos.

### 2.1 Enlace de invitación (primera vez)
- **Contenido:** "Marisol Quispe te pidió que confirmes los pagos que le haces." Explicación en
  tres líneas:
  - "Solo confirmas montos y fechas que tú pagaste."
  - "No es un contrato ni se envía a ninguna entidad."
  - "Marisol decide a quién muestra su historial. Tu nombre no aparece en lo que comparte."
- Botón principal "Aceptar"; enlace "No conozco a esta persona" (cierra el enlace y avisa a
  Marisol sin dar detalles).
- **Comprobar que es ella [S2]:** "Para que tu confirmación valga, comprobamos tu número" →
  código por SMS (o correo). Una sola vez por dispositivo.
- **Estados:** enlace vencido o usado ("Este enlace ya se usó o venció. Pídele a Marisol uno
  nuevo."); sin conexión.

### 2.2 Confirmar un pago (la pantalla de un toque)
- **Llega por:** enlace en WhatsApp o SMS: "Marisol anotó un pago de S/ 450 del 14 de octubre.
  ¿Lo confirmas? ‹enlace›".
- **Contenido:** una hoja con el monto en grande, la fecha y el medio. Pregunta: "¿Le pagaste
  esto a Marisol?"
  - Botón principal **"Sí, lo pagué"**.
  - Botón secundario **"No es así"**.
- **Al confirmar:** animación de la copia en carbón deslizándose detrás de la hoja; titular
  "Pago confirmado. Gracias." y "Marisol ya lo ve confirmado." Si hay más pagos pendientes:
  "Marisol tiene 2 pagos más esperando" → lista con "Sí" en cada uno.
- **"No es así":** pantalla con opciones: "El monto es otro" (campo de monto), "La fecha es
  otra" (selector) y "No le pagué esto". Comentario opcional. Botón "Enviar a Marisol". Resultado:
  el pago queda **discutido**, con la versión de cada parte.
- **Estados:** ya confirmado antes ("Ya confirmaste este pago el 15 oct."); el pago fue borrado
  por Marisol ("Marisol retiró este pago; no tienes que hacer nada."); error al enviar →
  reintentar, sin perder la elección.

### 2.3 (Opcional) Mis confirmaciones
- Lista de lo que ha confirmado, por persona. Sirve de registro propio para la empleadora. No
  es necesaria para el MVP.

---

## Flujo 3 · El verificador (arrendador o prestamista) → prototipo `verificador.html`

Objetivo: entender en 5 segundos qué está verificado y qué no. **Es la pantalla del video.**
Contexto: le pasan un PDF o un papel impreso, o un enlace por WhatsApp. No tiene cuenta y no
la tendrá.

### 3.1 Entrada
- Escanea el QR del certificado con la cámara del teléfono, o abre el enlace corto
  `‹dominio›/v/7K4Q2M9X`, o escribe el código en la portada ("Comprueba un documento: escribe el
  código de 8 letras y números").

### 3.2 Página de verificación
Orden fijo de la página:
1. **Sello** (banda de estado; ver los estados abajo). Es lo único que hay que leer en 5 s.
2. Si no coincide: **"Qué no coincide"** (pago, valor en el papel tachado, valor en el registro,
   qué hacer) y la línea "Abajo, lo que dice hoy el registro de Marisol, no el papel que
   recibiste."
3. **Persona:** nombre, oficio y ciudad + "El nombre lo escribió ella; no comprobamos su
   documento de identidad."
4. **Cifra principal:** "84 de 90 pagos confirmados por las dos partes", con la barra de hojas
   (confirmado sólido con copia; declarado punteado) y la leyenda.
5. **Datos:** periodo con pagos, número de personas que confirmaron, rango de ingreso mensual
   confirmado y mediana (solo cuentan los pagos confirmados).
6. **Pagos por mes:** columnas por mes, confirmado abajo y declarado arriba, con equivalente en
   texto.
7. **Qué comprueba esta página y qué no** (2 ✓, 2 ⊖). Obligatorio.
8. **Quiénes confirmaron:** "Empleadora A/B/C", desde cuándo, distrito (si ella lo permitió),
   número de pagos y nivel de comprobación de su cuenta ("teléfono comprobado").
9. **Huella del documento:** código, versión, fecha de emisión y huella abreviada, "Debe ser
   igual a la que aparece impresa al pie del certificado".

### 3.3 Estados del sello
| Estado | Cuándo | Qué ve |
|---|---|---|
| **Coincide** (verde) | la huella del documento coincide con el registro y ≥ 50 % de pagos confirmados | "El documento coincide con el registro" |
| **Coincide, poco confirmado** (ámbar) | coincide, pero < 50 % confirmados | "Coincide, pero casi todo lo declaró ella sola" + "Solo 9 de 38 pagos están confirmados por quien pagó." |
| **No coincide** (rojo) | el contenido del documento compartido difiere del registro (por ejemplo, se editó el PDF o se cambió un dato) | "Este documento no coincide con el registro" + el detalle + "No lo uses como prueba." |
| **Hay una versión más nueva** (neutro) | el documento coincide con su versión, pero existe una más reciente | "Este documento es la versión 2. Hay una versión 3 del 2 ene 2027." [Ver la versión actual] |
| **Retirado** (neutro) | la dueña lo retiró | "Marisol retiró este documento." Sin datos. |
| **No encontrado** | código inexistente | "No encontramos este documento. Revisa el código." + campo para reescribirlo |
| **Carga** | — | sello en gris con esqueleto; el titular aparece en menos de 1 s en 3G (página ligera) |
| **Sin conexión** | — | "No hay conexión. Para comprobar el documento hace falta internet." |

Umbral del ámbar (50 %): propuesta de diseño, que debe confirmar el PM en el PRD.

### 3.4 Momento del video (propuesta para el guion)
1. El arrendador escanea el QR del certificado impreso → sello verde (3 s en pantalla).
2. Desplazamiento lento por "84 de 90" y "Qué comprueba y qué no".
3. Corte: alguien edita el PDF y cambia S/ 450 por S/ 650 → escanea → sello rojo con "Qué no
   coincide".
   Siguiendo la crítica de la ronda 3, se manipula **el documento compartido**, no la base de
   datos.
4. Plano de la empleadora tocando "Sí, lo pagué" y la copia en carbón deslizándose detrás de la
   hoja.
