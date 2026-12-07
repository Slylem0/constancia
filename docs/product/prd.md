# PRD: Constancia

- Estado: borrador (lo aprueba Pablo)
- Autor: subagente `product-manager` · Fecha: 2026-12-07
- Fuentes: `docs/product/ideation/r1-pm.md` (idea 1), `r2-originalidad-a.md`, `r2-originalidad-c.md`
  (Unforged), `r3-codex.md` (crítica de Constancia), `r3-pm.md` (crítica A1), `docs/decisions/ADR-001-plataforma-amplify.md`
- Plataforma: el nuevo AWS Amplify (Gen 3), plan Basic. Postgres con RLS, Better Auth, Data API.
  **No hay Lambda, Scheduler, AppSync ni AI Kit.** La lógica de servidor va en las rutas del framework SSR.

---

## 1. En una frase

Constancia es un **historial de pagos confirmados por ambas partes** para quien cobra en efectivo
o por billetera digital sin boleta: la trabajadora registra cada pago, su empleador lo confirma
desde su propia cuenta y, cuando lo necesita, ella comparte una constancia que un arrendador puede
comprobar en el teléfono.

**Qué prometemos y qué no** (de la crítica de Codex):
- Prometemos: **"pagos confirmados por ambas partes"**. Cada pago tiene un importe y una fecha
  exactos que la trabajadora y el testigo confirmaron, cada uno desde su cuenta.
- No prometemos: "ingreso verificado". No verificamos identidades legales ni el origen del dinero,
  ni impedimos que dos personas se pongan de acuerdo para mentir. La constancia lo dice con todas
  las letras, en la propia página.

## 2. Problema

Marisol trabaja como trabajadora del hogar en Lima para tres empleadoras desde hace 6 años. Le
pagan en efectivo o por Yape. Cuando un arrendador le pide "las tres últimas boletas", no tiene
ninguna. Pierde el departamento, paga un garante o acepta un crédito caro.

- En América Latina y el Caribe hay 14,6 M de personas trabajadoras domésticas, y más de 3 de
  cada 4 son informales (OIT, 2025). El patrón se repite con cuidadoras, jardineros y albañiles.
- Hoy la única prueba es la palabra de la trabajadora o capturas sueltas de Yape, que se editan
  y se reutilizan (justo el problema del que parte Unforged).
- Lo que **no** sabemos todavía, y el piloto debe medir: si un arrendador acepta este historial
  como evidencia complementaria, y si un empleador acepta dejar constancia.

## 3. Personas

| Persona | Quién es | Qué quiere | Qué teme |
|---|---|---|---|
| **Trabajadora (dueña)** | Marisol, 41 años. Smartphone Android de gama baja, usa WhatsApp y Yape. No usa correo a diario. | Demostrar meses de ingresos constantes sin depender de que el empleador "le haga un papel" | Que el empleador se moleste; exponer cuánto gana a cualquiera |
| **Testigo (empleador)** | La Sra. Patricia, una de sus empleadoras. Le paga cada semana. | Ayudar sin firmar un contrato. **Tener prueba de que pagó** | Dejar rastro de una relación informal (en Perú, la Ley 31047) |
| **Verificador (arrendador)** | El Sr. Ramírez alquila un departamento y pide garantías de ingreso. | Saber en 1 minuto si los ingresos son constantes y quién los respalda | Un documento falso; perder tiempo |

Estado de derechos: la trabajadora es **dueña** del historial. El testigo solo confirma lo que le
toca. El verificador solo ve lo que ella decide compartir y durante el tiempo que ella decide.

## 4. Propuesta de valor

- **Trabajadora:** convierte pagos invisibles en una constancia que se comparte con un enlace o un
  QR, sin pedirle a nadie un contrato.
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

Participantes: 1 trabajadora, al menos 2 empleadores-testigo y 1 arrendador (o una persona que
decide alquileres). Todos reales y con su consentimiento por escrito para salir en el video y el
artículo.

| Id | Métrica | Meta | Cómo se mide |
|---|---|---|---|
| M1 | Pagos reales registrados | ≥ 8 | Conteo en la base |
| M2 | Pagos confirmados por el testigo en ≤ 48 h | ≥ 80 % | Diferencia entre `declarado_en` y `confirmado_en` |
| M3 | Tiempo del testigo para confirmar un pago (desde que abre el enlace) | Mediana ≤ 30 s | Eventos de la interfaz |
| M4 | La trabajadora registra un pago sola, sin ayuda | Sí, desde el 2.º pago | Observación + entrevista corta |
| M5 | El arrendador entiende la constancia | Responde bien 3 de 3 preguntas (meses, n.º de pagos confirmados, qué no garantiza) en ≤ 60 s | Prueba guiada, grabada |
| M6 | **El arrendador la aceptaría como evidencia complementaria** | Respuesta sí/no + motivo, citada textualmente | Entrevista. **Es la prueba del producto**: si dice que no, lo contamos igual |
| M7 | Correcciones que conservan confirmaciones anteriores | 0 | Tests de integridad (spec 004) |

### De la entrega al hackathon
- La app responde en la URL pública durante todo el juicio (keep-alive del ADR-001).
- Coste operativo declarado en el artículo: USD 0 en Amplify Basic, más Bedrock acotado si se
  incluye la spec 007 (< USD 1/mes).

## 6. Alcance del MVP

| Spec | Feature | Prioridad |
|---|---|---|
| 001 | Cuentas y vínculo trabajadora–testigo por invitación | Imprescindible |
| 002 | Registro de pago como versión inmutable | Imprescindible |
| 003 | Confirmación, rechazo y corrección por el testigo | Imprescindible |
| 004 | Integridad: historial solo de añadido y cadena verificable | Imprescindible |
| 005 | Constancia compartible: periodo, testigos, caducidad, revocación y digest | Imprescindible |
| 006 | Vista del verificador: página pública reducida | Imprescindible |
| 007 | Lectura asistida de la captura de pago con IA (Bedrock) | Deseable: se hace solo si 001–006 están en verde el 1 ene |

## 7. Fuera de alcance (no se construye, aunque lo pidan)

- Mover dinero, cobrar o integrarse con Yape, bancos o Pix.
- Verificación de identidad legal (DNI, biometría) o validez jurídica de la constancia.
- Puntuación de crédito, "score" o promedios que parezcan un informe financiero.
- Un modelo de pago para verificadores (se describe en el artículo como hipótesis, no se construye).
- Carta de referencia generada con IA (la descartamos: un texto generado puede afirmar más de lo
  que el libro respalda).
- Notificaciones push, SMS o WhatsApp automáticos: la trabajadora comparte los enlaces desde su
  propio WhatsApp.
- Tiempo real: el plan Basic no tiene suscripciones. La vista se actualiza al recargar o con un
  sondeo corto.
- Raíz de confianza externa (correos DKIM del banco, como Unforged) y un ancla pública diaria de
  la cadena: buenas ideas para después; no entran en este plazo.
- Idiomas distintos del español; app nativa.

## 8. Historia del video (3 min)

| Tiempo | Escena | Qué demuestra |
|---|---|---|
| 0:00–0:20 | Marisol (real, o su voz) frente al arrendador: "Seis años trabajando y ni una boleta". Cifra OIT en pantalla. | Problema y usuaria nombrable |
| 0:20–0:50 | Teléfono de Marisol: registra "S/ 450, sábado 20 dic, efectivo". Teléfono de la Sra. Patricia: abre el enlace, ve el pago y pulsa "Confirmo". El pago pasa a "confirmado por ambas". | El protocolo bilateral |
| 0:50–1:25 | **Discrepancia en dos móviles:** Marisol registra S/ 480; la Sra. Patricia pulsa "No coincide, fueron S/ 450". Se crea la versión 2; Marisol la confirma. Se ve que la versión 1 sigue existiendo y que perdió validez. | Versiones inmutables (el momento clave según Codex) |
| 1:25–1:50 | Marisol elige "últimos 3 meses, 2 testigos, válida 30 días" y comparte el QR por WhatsApp. | Divulgación selectiva y caducidad |
| 1:50–2:20 | El arrendador escanea: "13 semanas, 24 pagos confirmados por ambas partes, 2 testigos distintos". Recuadro "Qué significa / qué no significa". El código del papel coincide con el de la pantalla. | Vista reducida e integridad comprobable |
| 2:20–2:45 | Diagrama: Amplify (nuevo) → Postgres con RLS y tablas solo de añadido, Better Auth y Data API. Coste: USD 0. Mención honesta: "Unforged prueba que un pago existió; nosotros, que dos personas lo reconocen". | Ejecución técnica y originalidad |
| 2:45–3:00 | Resultado del piloto: cita textual del arrendador (M6) y las cifras M1–M2. Cierre. | Impacto medido, no prometido |

Regla: **no manipulamos la base en cámara** (Codex: distrae y abre la pregunta "¿y el operador?").

## 9. Recomendación de categoría: **#social-good**

Argumento:
1. **El impacto que podemos medir es social, no comercial.** El piloto mide si una trabajadora
   informal consigue evidencia que un arrendador aceptaría (M6). Para #commercial-potential haría
   falta evidencia de que alguien paga (un verificador o una financiera), y en 4 semanas no la
   tendremos. Prometerla sería "impacto inventado".
2. **El criterio de impacto (25 %) premia una población concreta y grande.** 14,6 M de personas
   en ALC, más de 3 de cada 4 informales (OIT): es una cifra de inclusión.
3. **El riesgo de #social-good es la saturación** (mayores, estafas, cartas, lengua de señas;
   ver la lista negra). Constancia no cae en ninguno de esos temas. El tema adyacente (pagos
   verificables: Unforged, PayProof AI, KabadiWala) lo neutralizamos con la tabla de la sección 4.
4. **Cuándo cambiaría a #commercial-potential:** si antes del 10 ene una microfinanciera o un
   corredor inmobiliario declara por escrito que pagaría por la verificación. Lo decide Pablo.

## 10. Riesgos de producto

| Riesgo | Mitigación |
|---|---|
| El empleador no quiere dejar rastro | Gancho "te protege a ti"; el testigo solo ve sus pagos; puede abandonar el vínculo (sus confirmaciones pasadas se conservan) |
| Colusión: dos cuentas confirman un pago ficticio | No lo prometemos. La constancia muestra cuántos testigos distintos hay y desde cuándo existe cada cuenta |
| El operador reescribe el historial | Tablas solo de añadido a nivel de base de datos (spec 004) y digest impreso en la constancia ya exportada (spec 005): el papel en manos del arrendador es una copia que no controlamos |
| No conseguimos piloto real | El video lo declara como "simulación con actores" y M6 queda como pregunta abierta. Baja el impacto: es el mayor riesgo de la entrega |
| El backend se pausa durante el juicio | Mitigaciones del ADR-001 (keep-alive, la página carga sin backend, guardia humana) |
| Datos personales y de ingresos | RLS por relación; el verificador ve agregados, no pagos individuales; la constancia caduca y se puede revocar |
