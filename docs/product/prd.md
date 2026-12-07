# PRD: Constancia

- Estado: borrador (lo aprueba Pablo)
- Autor: subagente `product-manager` · Fecha: 2026-12-07 (rev. 2: Colombia, usuario ampliado, ADR-002)
- Fuentes: `docs/product/ideation/r1-pm.md` (idea 1), `r2-originalidad-a.md`, `r2-originalidad-c.md`
  (Unforged), `r3-codex.md` (crítica de Constancia), `r3-pm.md` (crítica A1),
  `docs/decisions/ADR-001-plataforma-amplify.md` (aceptado), `docs/decisions/ADR-002-arquitectura-constancia.md`
  (propuesta) y `docs/architecture.md`.
- Plataforma: el nuevo AWS Amplify (Gen 3), plan Basic (ADR-001, **aceptado**). Postgres con RLS,
  Better Auth, Data API. Según ADR-002 (propuesta): escrituras por funciones de Postgres, verificador
  estático, un solo route handler con Bedrock y un latido diario con Lambda + EventBridge Scheduler.
- País de referencia: **Colombia** (pesos colombianos, COP; Ley 1581 de 2012 de protección de datos
  personales). Decisión de Pablo, 2026-12-07.

---

## 1. En una frase

Constancia es un **historial de pagos confirmados por ambas partes** para quien vive de un oficio
informal y cobra a varios clientes en efectivo, Nequi o Daviplata, sin desprendible de pago: ella
registra cada pago, quien le paga lo confirma desde su propia cuenta y, cuando lo necesita, ella
comparte una constancia que un arrendador puede comprobar en el teléfono.

**Qué prometemos y qué no** (de la crítica de Codex):
- Prometemos: **"pagos confirmados por ambas partes"**. Cada pago tiene un importe y una fecha
  exactos que la trabajadora y el testigo confirmaron, cada uno desde su cuenta.
- No prometemos: "ingreso verificado". No verificamos identidades legales ni el origen del dinero,
  ni impedimos que dos personas se pongan de acuerdo para mentir. La constancia lo dice con todas
  las letras, en la propia página.

## 2. Problema

Marisol trabaja por días en Bogotá: limpia en tres casas distintas, un día a la semana en cada
una, desde hace 6 años. Le pagan $ 95.000 (COP) por día, a veces en efectivo y a veces por Nequi.
Cuando quiere arrendar un apartamento, el arrendador le pide un certificado laboral y los
desprendibles de pago de los últimos tres meses. No tiene ninguno. **Ese es el momento de
pérdida**: o consigue un codeudor que no tiene, o paga varios meses por adelantado, o se queda
sin el apartamento.

- En Colombia, el **54,5 %** de las personas ocupadas eran informales en el trimestre
  julio–septiembre de 2026 (DANE, GEIH, boletín técnico del 13 nov 2026). En ese mismo año,
  la prensa económica cifró en más de 13 millones a los ocupados informales (La República, con
  datos del DANE para marzo–mayo de 2026).
- En el trabajo doméstico remunerado hay unas **739.181 personas**, el **94,8 % mujeres**, y el
  **86,8 % trabaja con un acuerdo verbal**, sin contrato escrito (UGPP, con la GEIH de octubre de
  2024). Sin contrato escrito no hay certificado laboral ni desprendible.
- En América Latina y el Caribe hay 14,6 M de personas trabajadoras domésticas, y más de 3 de
  cada 4 son informales (OIT, 2025). El patrón se repite en otros oficios.
- Hoy la única prueba es la palabra de la trabajadora o capturas sueltas de Nequi, que se editan
  y se reutilizan (justo el problema del que parte Unforged), y el efectivo no deja ninguna.
- Lo que **no** sabemos todavía, y el piloto debe medir: si un arrendador acepta este historial
  como evidencia complementaria, y si quien paga acepta dejar constancia.

## 3. Usuarios

### 3.1 Usuario objetivo (ampliado)

**Personas con oficios informales que cobran a varios clientes o empleadores recurrentes**, sin
contrato escrito ni desprendible de pago, en efectivo o por billetera digital. Ejemplos: trabajo
del hogar por días, costura y arreglos, cuidado de niños o de personas mayores, oficios
(plomería, pintura, jardinería), ventas por encargo a clientes fijos.

Lo que tienen en común, y lo que define el producto:
1. **Pagos repetidos de las mismas personas** (sin repetición no hay historial, y sin una persona
   que paga no hay testigo).
2. **Ningún documento** que pruebe el ingreso.
3. **Un momento concreto de pérdida** en el que alguien les pide esa prueba (arriendo, crédito,
   matrícula de un hijo).

Quedan fuera los ingresos de clientes únicos y anónimos (vendedor ambulante): no hay testigo
recurrente que confirme.

### 3.2 Personas

La persona principal es **una sola**: Marisol. Las specs y el video se escriben para ella.

| Persona | Quién es | Qué quiere | Qué teme |
|---|---|---|---|
| **Trabajadora (dueña)** | Marisol, 44 años, Bogotá. Trabajo del hogar por días en 3 casas. Android de gama baja; usa WhatsApp y Nequi. No usa correo a diario. | Demostrar meses de ingresos constantes sin depender de que alguien "le haga un certificado" | Que la empleadora se moleste; exponer cuánto gana a cualquiera |
| **Testigo (quien paga)** | La señora Patricia, una de sus empleadoras. Le paga cada martes. En otros oficios, el cliente fijo. | Ayudar sin firmar un contrato. **Tener prueba de que pagó** | Dejar rastro de una relación laboral sin afiliación a seguridad social (en Colombia, quien contrata trabajo doméstico por días debe cotizar por esos días; Decreto 2616 de 2013) |
| **Verificador (arrendador)** | El señor Ramírez arrienda un apartamento en Kennedy y pide soporte de ingresos. | Saber en 1 minuto si los ingresos son constantes y quién los respalda | Un documento falso; perder tiempo |

**Usuaria piloto (por confirmar).** La primera usuaria real tiene un oficio informal (oficio
exacto por confirmar) en Colombia. Si su oficio no es trabajo del hogar, se ajustan los ejemplos
del video y del artículo, no las specs: el protocolo es el mismo para cualquier oficio con
clientes recurrentes.

Estado de derechos: la trabajadora es **dueña** del historial. El testigo solo confirma lo que le
toca. El verificador solo ve lo que ella decide compartir y durante el tiempo que ella decide.

## 4. Propuesta de valor

- **Trabajadora:** convierte pagos invisibles en una constancia que se comparte con un enlace o un
  QR, sin pedirle a nadie un contrato ni un certificado.
- **Testigo:** con dos toques por pago, tiene su propia prueba de que pagó (el gancho es "te
  protege a ti", no "haz un favor").
- **Verificador:** una página que se entiende en menos de 1 minuto: cuántos meses, cuántos pagos
  confirmados por ambas partes, por cuántos testigos distintos, y qué **no** garantiza.

### Diferenciación frente a Unforged (Builder Center, 02/10/2026)

Unforged ya mostró al jurado el patrón "evidencia → recibo verificable → libro encadenado", con la
firma DKIM del banco y recibos firmados con KMS. **No presentamos la cadena de hashes como
novedad**, y el artículo cita Unforged de forma explícita.

| | Unforged | Constancia |
|---|---|---|
| Qué prueba | Que **un** abono existió (lo dice el correo del banco) | Que **dos personas** reconocen el mismo pago, mes tras mes |
| Partes | Unilateral (vendedor) | Bilateral: cada pago lo confirman dos cuentas |
| Efectivo | No (necesita el correo del banco) | Sí: está pensado para pagos sin rastro bancario |
| Correcciones y desacuerdo | No tiene | Versiones inmutables: una corrección crea una versión nueva que vuelve a necesitar las dos confirmaciones; el desacuerdo queda visible |
| Resultado | Un recibo por pago | Un **historial longitudinal** convertido en constancia con **divulgación selectiva** y caducidad |
| Dueño de los datos | El vendedor | La trabajadora; el testigo solo ve lo suyo |

## 5. Métricas de éxito

### Del piloto real (14 dic 2026 – 10 ene 2027)

Participantes: la usuaria piloto (por confirmar), al menos 2 clientes o empleadores-testigo y
1 arrendador (o una persona que decide arriendos). Todos reales, con su autorización por escrito
para el tratamiento de sus datos (Ley 1581 de 2012) y para salir en el video y el artículo.

| Id | Métrica | Meta | Cómo se mide |
|---|---|---|---|
| M1 | Pagos reales registrados | ≥ 8 | Conteo en la base |
| M2 | Pagos confirmados por el testigo en ≤ 48 h | ≥ 80 % | Diferencia entre `declarado_en` y la hora de la confirmación del testigo |
| M3 | Tiempo del testigo para confirmar un pago (desde que abre el enlace) | Mediana ≤ 30 s | Eventos de la interfaz |
| M4 | La trabajadora registra un pago sola, sin ayuda | Sí, desde el 2.º pago | Observación + entrevista corta |
| M5 | El arrendador entiende la constancia | Responde bien 3 de 3 preguntas (meses, n.º de pagos confirmados, qué no garantiza) en ≤ 60 s | Prueba guiada, grabada |
| M6 | **El arrendador la aceptaría como evidencia complementaria** | Respuesta sí/no + motivo, citada textualmente | Entrevista. **Es la prueba del producto**: si dice que no, lo contamos igual |
| M7 | Correcciones que conservan confirmaciones anteriores | 0 | Tests de integridad (spec 004) |

### De la entrega al hackathon
- La app responde en la URL pública durante todo el juicio (latido diario y guardia humana,
  ADR-002 §9).
- Coste operativo declarado en el artículo: USD 0 en Amplify Basic, más Bedrock acotado
  (≈ USD 0,07/mes, peor caso < USD 1) si entra un uso de IA (ver D4 abajo).

## 6. Alcance del MVP

| Spec | Feature | Prioridad |
|---|---|---|
| 001 | Cuentas sin contraseña (código de 6 dígitos por correo) y vínculo trabajadora–testigo por invitación | Imprescindible |
| 002 | Registro de pago como versión inmutable (COP por defecto, zona horaria en el perfil) | Imprescindible |
| 003 | Confirmación, rechazo y corrección por el testigo | Imprescindible |
| 004 | Integridad: historial solo de añadido y cadena verificable (SHA-256 nativo, JSON canónico RFC 8785) | Imprescindible |
| 005 | Constancia compartible: periodo, testigos, caducidad, revocación y digest; enlace `/v#t=<token>` | Imprescindible |
| 006 | Vista del verificador: página estática pública reducida | Imprescindible |
| 007 | Lectura asistida de la captura de pago con IA (Bedrock) | Deseable, y **pendiente de D4**: se hace solo si 001–006 están en verde el 1 ene y si Pablo elige esta opción frente a la carta de referencia |

> **Pendiente de Pablo (D4, ADR-002).** Solo habrá un uso de Bedrock: o la **carta de referencia**
> generada a partir de una constancia emitida (propuesta del arquitecto, `docs/architecture.md` §6),
> o la **lectura de capturas** (spec 007). Este PRD no lo resuelve. Mientras tanto, la carta
> figura en el no-alcance (sección 7) y la spec 007 sigue en borrador.

## 7. Fuera de alcance (no se construye, aunque lo pidan)

- Mover dinero, cobrar o integrarse con Nequi, Daviplata, Bancolombia u otros bancos.
- Verificación de identidad legal (cédula, biometría) o validez jurídica de la constancia.
- Puntuación de crédito, "score" o promedios que parezcan un informe financiero.
- Un modelo de pago para verificadores (se describe en el artículo como hipótesis, no se construye).
- Carta de referencia generada con IA. **Pendiente de D4**: el PRD original la descartaba porque un
  texto generado puede afirmar más de lo que el libro respalda; el arquitecto propone una versión
  acotada (el modelo no escribe cifras, solo marcadores). Lo decide Pablo.
- Notificaciones push, SMS o WhatsApp automáticos: la trabajadora comparte los enlaces desde su
  propio WhatsApp.
- Tiempo real: el plan Basic no tiene suscripciones. La vista se actualiza al recargar o con un
  sondeo corto.
- Raíz de confianza externa (correos DKIM del banco, como Unforged), ancla pública diaria de la
  cadena y firma Ed25519 de la constancia (D3 del ADR-002): buenas ideas para después; no entran
  en este plazo.
- Idiomas distintos del español; app nativa.

## 8. Historia del video (3 min)

| Tiempo | Escena | Qué demuestra |
|---|---|---|
| 0:00–0:20 | Marisol (o la usuaria piloto, o su voz) frente al arrendador: "Seis años trabajando y ni un desprendible". Cifra del DANE en pantalla: 54,5 % de informalidad. | Problema y usuaria nombrable |
| 0:20–0:50 | Teléfono de Marisol: registra "$ 95.000, martes 16 dic, efectivo". Teléfono de la señora Patricia: abre el enlace de WhatsApp, entra con el código de 6 dígitos, ve el pago y pulsa "Confirmo". El pago pasa a "confirmado por ambas". | El protocolo bilateral |
| 0:50–1:25 | **Discrepancia en dos móviles:** Marisol registra $ 100.000; la señora Patricia pulsa "No coincide, fueron $ 95.000". Se crea la versión 2; Marisol la confirma. Se ve que la versión 1 sigue existiendo y que perdió validez. | Versiones inmutables (el momento clave según Codex) |
| 1:25–1:50 | Marisol elige "últimos 3 meses, 2 testigos, válida 30 días" y comparte el QR por WhatsApp. | Divulgación selectiva y caducidad |
| 1:50–2:20 | El arrendador escanea: "13 semanas, 24 pagos confirmados por ambas partes, 2 testigos distintos". Recuadro "Qué significa / qué no significa". El código del papel coincide con el de la pantalla. | Vista reducida e integridad comprobable |
| 2:20–2:45 | Diagrama: Amplify (nuevo) → Postgres con RLS, funciones y tablas solo de añadido, Better Auth sin contraseña, Data API; verificador estático en la CDN. Coste: ≈ USD 0. Mención honesta: "Unforged prueba que un pago existió; nosotros, que dos personas lo reconocen". | Ejecución técnica y originalidad |
| 2:45–3:00 | Resultado del piloto: cita textual del arrendador (M6) y las cifras M1–M2. Cierre. | Impacto medido, no prometido |

Regla: **no manipulamos la base en cámara** (Codex: distrae y abre la pregunta "¿y el operador?").

## 9. Recomendación de categoría: **#social-good**

Argumento:
1. **El impacto que podemos medir es social, no comercial.** El piloto mide si una persona con un
   oficio informal consigue evidencia que un arrendador aceptaría (M6). Para
   #commercial-potential haría falta evidencia de que alguien paga (un verificador o una
   financiera), y en 4 semanas no la tendremos. Prometerla sería "impacto inventado".
2. **El criterio de impacto (25 %) premia una población concreta y grande.** Más de la mitad de
   los ocupados de Colombia son informales (54,5 %, DANE) y el 86,8 % del trabajo doméstico es de
   palabra (UGPP/GEIH): es una cifra de inclusión, con un país y una usuaria concretos.
3. **El riesgo de #social-good es la saturación** (mayores, estafas, cartas, lengua de señas;
   ver la lista negra). Constancia no cae en ninguno de esos temas. El tema adyacente (pagos
   verificables: Unforged, PayProof AI, KabadiWala) lo neutralizamos con la tabla de la sección 4.
4. **Cuándo cambiaría a #commercial-potential:** si antes del 10 ene una fintech, cooperativa o
   inmobiliaria declara por escrito que pagaría por la verificación. Lo decide Pablo.

## 10. Riesgos de producto

| Riesgo | Mitigación |
|---|---|
| Quien paga no quiere dejar rastro | Gancho "te protege a ti"; el testigo solo ve sus pagos; acepta expresamente el nombre con el que aparece; puede abandonar el vínculo (sus confirmaciones pasadas se conservan) |
| Colusión: dos cuentas confirman un pago ficticio | No lo prometemos. La constancia muestra cuántos testigos distintos hay y desde cuándo existe cada cuenta |
| El operador reescribe el historial | Tablas solo de añadido a nivel de base de datos (spec 004) y digest impreso en la constancia ya exportada (spec 005): el papel en manos del arrendador es una copia que no controlamos |
| No conseguimos piloto real, o el oficio de la usuaria piloto no encaja | El video lo declara como "simulación con actores" y M6 queda como pregunta abierta. Baja el impacto: es el mayor riesgo de la entrega |
| El backend se pausa durante el juicio | Latido diario, verificador estático que carga sin backend, guardia humana (ADR-002 §9) |
| Datos personales y de ingresos (Ley 1581 de 2012) | Autorización previa, expresa e informada de cada titular (trabajadora y testigo) al crear la cuenta y al aceptar el vínculo, con aviso de privacidad y finalidad; RLS por relación; el verificador ve agregados, no pagos individuales; la constancia caduca y se puede revocar |
| Derecho de supresión (Ley 1581) frente a un historial solo de añadido | **Abierto, pregunta a Pablo.** Las versiones de pago no se borran por diseño; hay que decidir qué pasa si una titular pide suprimir sus datos (p. ej., anonimizar su perfil y revocar sus constancias) |
