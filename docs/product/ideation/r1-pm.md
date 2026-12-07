# Ronda 1 de ideación: PM (usuarios desatendidos, impacto medible, potencial comercial)

Autor: subagente `product-manager` · Fecha: 2026-12-07 · Estado: borrador para Pablo

**Criterio de esta ronda.** Cada idea tiene que superar tres pruebas: (1) hay una persona con
nombre y un momento exacto en que pierde algo (dinero, tiempo, un derecho); (2) el video puede
mostrar un **antes/después con una cifra**; (3) alguien pagaría o financiaría la solución. Las
cifras de contexto citan fuente al final. Donde el dato es débil, lo digo.

**Nota de coste común.** Bedrock no tiene capa gratuita propiamente dicha: se paga por tokens.
Con el volumen de una demo y del juicio son céntimos al mes, pero hay que declararlo en el
artículo ("cuánto cuesta operar"). El resto (Cognito, AppSync, DynamoDB, Lambda, S3, Amplify
Hosting) cabe en free tier a este volumen.

---

## 1. Constancia

**Frase.** Un historial de ingresos verificable para quien cobra en efectivo: cada pago lo
confirman las dos partes con un toque y, a los pocos meses, la trabajadora tiene un certificado
con QR que cualquier arrendador o prestamista puede comprobar.

**Usuario y momento.** Marisol, 41 años, trabajadora del hogar en Lima con tres empleadoras,
cobra en efectivo o por Yape. El momento: un arrendador le pide "las tres últimas boletas de
pago" y no tiene ninguna, aunque lleva 6 años trabajando. Pierde el departamento (o paga un
garante, o le dan crédito a tasa de usura). En América Latina y el Caribe hay 14,6 millones de
personas trabajadoras domésticas y más de 3 de cada 4 son informales (OIT, 2025); el patrón se
repite con albañiles, cuidadoras, jardineros.

**Por qué no existe / por qué ahora.** El scoring alternativo existe, pero lo construyen los
bancos con datos de la persona, no la persona con testigos. No hay una herramienta donde el
trabajador sea **dueño** de su historial y el empleador sea solo un testigo. Ahora es posible
porque confirmar un pago desde el móvil ya es un hábito (Yape/Plin, Pix, Nequi) y porque la
verificación puede ser una URL pública sin instalar nada.

**Categoría.** #commercial-potential (el modelo: el verificador, el prestamista o arrendador,
paga por consulta; la trabajadora no paga). Alternativa: #social-good.

**Momento demo (20 s).** El arrendador escanea el QR del certificado con su teléfono: página
verde "Verificado: 7 meses, 3 empleadoras identificadas, 84 pagos confirmados por ambas partes,
ingreso medio S/ 1.850". Corte: el presentador modifica un pago directamente en la base de datos
y recarga: la página se pone roja, "Registro alterado el 12/03, cadena rota en el pago 41".

**Servicios AWS y qué tienen de creativo.**
- DynamoDB como **libro append-only con cadena de hashes** (cada pago guarda el hash del
  anterior): evidencia de manipulación sin blockchain y a coste cero.
- Lambda que recalcula la cadena en la página de verificación pública (AppSync con acceso
  público de solo lectura y alcance limitado al certificado).
- Cognito con email OTP/passkeys para que la empleadora confirme sin contraseñas.
- Bedrock (Amplify AI Kit, generación con salida tipada) para redactar la "carta de referencia
  laboral" formal a partir de los datos verificados, sin inventar nada que no esté en el libro.

**MVP (4 semanas).**
1. Alta de trabajadora y de empleadores-testigo por enlace de invitación.
2. Registro de pago por la trabajadora + confirmación de un toque por el empleador.
3. Libro con cadena de hashes y verificación de integridad.
4. Certificado con QR y página pública de verificación (verde/rojo).
5. Carta de referencia generada con Bedrock a partir del libro.

**Riesgos.**
- Impacto: arranque en frío, porque el empleador tiene que participar. Algunos no querrán dejar
  rastro de una relación informal (miedo a obligaciones laborales). Mitigación: presentarlo como
  "referencia", no como contrato; empezar por empleadores que ya pagan por billetera digital.
- Fraude por colusión (empleador falso). Mitigación: el certificado muestra el nivel de
  verificación de cada testigo; no se promete más de lo que se verifica.
- Técnico: bajo. Existencia previa: no encontré un producto igual; hay que buscarlo a fondo
  (tarea para el investigador).

**Autopuntuación.**
- Impacto 5: convierte años de trabajo invisible en un documento que abre puertas (vivienda,
  crédito); cifra OIT contundente.
- Ejecución técnica 4: la cadena de hashes y la verificación pública son ingeniería de verdad,
  no un wrapper de LLM.
- Comunicación 4: el giro verde/rojo es muy claro; hay que explicar en 10 s por qué el empleador
  confirma.
- Originalidad 5: invierte el modelo de scoring (la persona es dueña y el empleador es testigo).
- Riesgo de ejecución: **bajo**.

---

## 2. Relevo

**Frase.** El "parte de turno" de enfermería, para la familia que se turna para cuidar a un
mayor: cada cuidador deja notas de voz y el siguiente recibe un parte de 6 líneas. Antes de la
consulta, el médico recibe una página con la línea de tiempo.

**Usuario y momento.** Lucía, 52 años, cuida a su madre con demencia junto a dos hermanos. Dos
momentos: (a) domingo a las 20 h, al entregar el turno por WhatsApp, se olvida de decir que su
madre no tomó la pastilla de la presión; (b) en la consulta de 12 minutos con el neurólogo
ninguno de los tres sabe cuántas caídas hubo en el mes. En EE. UU. hay 63 millones de cuidadores
familiares (+45 % en 10 años), y casi 1 de cada 4 cuida 40 h o más a la semana (AARP/NAC, 2025).

**Por qué no existe / por qué ahora.** Las apps de cuidado (calendarios compartidos, listas de
tareas) piden que el cuidador agotado **escriba formularios**. Nadie convierte el canal que la
familia ya usa (la nota de voz) en datos clínicos estructurados. Ahora es posible porque los LLM
extraen eventos tipados de audio informal con fiabilidad suficiente, y porque el AI Kit de
Amplify da generación con esquema.

**Categoría.** #daily-life-enhancement (alternativa: #social-good).

**Momento demo (20 s).** Lucía graba 40 s caóticos ("mamá durmió mal, se cayó en el baño pero
no se golpeó, no quiso la pastilla de las 8, estuvo preguntando por papá"). Corte al móvil de su
hermano: llega en tiempo real un parte con semáforo (rojo "medicación omitida 20:00", ámbar
"caída sin lesión, la 3.ª este mes"). Contador en pantalla: "Antes: 14 audios, 9 min de
escucha. Ahora: 6 líneas, 20 s".

**Servicios AWS y qué tienen de creativo.**
- Amplify AI Kit `generation` con salida tipada: el LLM no conversa, **rellena un esquema
  clínico** (medicación, caídas, sueño, conducta, alimentación).
- AppSync subscriptions: el parte llega en vivo al siguiente cuidador.
- Transcribe (o reconocimiento del navegador) para la nota de voz; S3 para el audio original
  como evidencia.
- EventBridge Scheduler para el recordatorio de entrega de turno y el resumen semanal.

**MVP (4 semanas).**
1. Círculo de cuidado (3 personas, invitación por enlace).
2. Nota de voz → eventos estructurados con nivel de confianza y audio original enlazado.
3. Parte de turno con semáforo, entregado en tiempo real.
4. "Una página para el médico": línea de tiempo de 30 días imprimible.

**Riesgos.**
- Impacto/legal: no es un dispositivo médico; hay que dejar claro que registra, no diagnostica.
- Técnico: errores de extracción (dosis, horarios). Mitigación: cada evento enlaza al fragmento
  de audio y el cuidador confirma lo rojo.
- Existencia previa: hay apps de coordinación (calendarios, tareas); ninguna orientada a
  voz → parte estructurado, hasta donde sé. A verificar.

**Autopuntuación.**
- Impacto 4: dolor masivo y cifra fuerte; la mejora clínica es indirecta (mejor información en
  la consulta).
- Ejecución técnica 4: salida tipada, tiempo real y scheduler dan un uso completo de Amplify.
- Comunicación 5: el contraste caos de audios contra 6 líneas se entiende sin narración.
- Originalidad 4: el marco "parte de turno de enfermería para familias" es nuevo; la categoría
  de apps de cuidado no lo es.
- Riesgo de ejecución: **bajo-medio** (calidad de extracción).

---

## 3. Cotiza en Sitio

**Frase.** El electricista graba 40 s del problema con foto y voz; antes de irse de la casa,
el cliente tiene en su WhatsApp un presupuesto profesional con fotos, partidas y un botón
"Acepto".

**Usuario y momento.** Don Raúl, electricista independiente en Guadalajara, sin oficina ni
secretaria. El momento: termina la visita, el cliente dice "mándame el presupuesto"; Raúl lo
escribe a mano a las 22 h; cuando lo envía al día siguiente, el cliente ya contrató a otro.
Datos: los profesionales de oficios dedican unas 2–3 h semanales solo a cotizar (encuestas en
Reino Unido de Checkatrade y HeyBRB; son fuentes de proveedores, así que el dato es débil).

**Por qué no existe / por qué ahora.** Jobber o ServiceTitan existen, pero son en inglés,
pensados para empresas con oficina y se cobran por suscripción mensual en USD. Nada está pensado
para el trabajador solo, que trabaja por voz y cobra en efectivo en LatAm. Ahora es posible
porque los modelos multimodales leen la foto de un tablero eléctrico y la descripción hablada y
proponen partidas.

**Categoría.** #commercial-potential.

**Momento demo (20 s).** Cronómetro grande en pantalla. 0:00 Raúl fotografía el tablero y
habla. 0:35 revisa las partidas sugeridas, que usan **sus** precios (los aprendió de sus
presupuestos anteriores), y corrige una. 0:58 en el teléfono del cliente aparece el presupuesto;
pulsa "Acepto" y en el de Raúl suena "Trabajo aceptado: $4.200 MXN". Texto: "Antes: al día
siguiente. Ahora: 58 segundos".

**Servicios AWS y qué tienen de creativo.**
- Bedrock multimodal (foto + transcripción) → partidas tipadas.
- DynamoDB como **catálogo personal de precios** que se alimenta de cada presupuesto aceptado
  (la app aprende cuánto cobra él, no un precio genérico).
- Lambda para el PDF; página pública de aceptación con firma (AppSync, acceso público acotado
  por token de enlace); AppSync subscription para el aviso en vivo.

**MVP (4 semanas).**
1. Captura foto + voz → borrador de presupuesto con partidas.
2. Catálogo personal de precios editable que aprende de los presupuestos anteriores.
3. Enlace compartible por WhatsApp con presupuesto y botón "Acepto" con nombre del cliente.
4. Aviso en tiempo real al trabajador y estado del presupuesto (enviado, visto, aceptado).

**Riesgos.**
- Existencia previa: alta en el mercado anglosajón; la diferenciación (voz, LatAm, precios
  propios) tiene que quedar explícita o el jurado lo leerá como "otro Jobber".
- Impacto: el beneficio es económico individual; menos emotivo que las ideas sociales.
- Técnico: bajo. Las partidas sugeridas pueden ser malas; el trabajador siempre edita.

**Autopuntuación.**
- Impacto 4: más trabajos cerrados para millones de independientes; la cifra del cronómetro es
  tangible, pero el dato de mercado es débil.
- Ejecución técnica 4: multimodal, tiempo real y un catálogo que aprende.
- Comunicación 5: el cronómetro es el video perfecto.
- Originalidad 3: la categoría existe; lo nuevo es el usuario y el flujo.
- Riesgo de ejecución: **bajo**.

---

## 4. Segunda Llave

**Frase.** Ningún pago urgente sin una segunda llave: el abuelo reenvía el mensaje sospechoso,
la IA detecta el patrón y un familiar de confianza confirma o bloquea en tiempo real.

**Usuario y momento.** Don Héctor, 74 años, recibe por WhatsApp: "Hola papá, cambié de número,
necesito que me transfieras hoy, después te explico". El momento: los 7 minutos de presión antes
de transferir. En EE. UU., las personas de 60 años o más perdieron 4.900 millones de dólares por
fraude en internet en 2024, un 43 % más que el año anterior, con 147.127 denuncias (FBI IC3,
2024).

**Por qué no existe / por qué ahora.** Ya existen detectores de estafas (de antivirus y de
bancos), pero responden solo a la persona que está bajo presión. Lo nuevo es el **protocolo de
dos llaves con un humano de confianza** y una "palabra clave familiar" contra la clonación de
voz, que ya es un riesgo real.

**Categoría.** #social-good.

**Momento demo (20 s).** Pantalla dividida. El abuelo pega la captura. A los 3 s vibra el
teléfono de la hija: "Papá recibió esto. Patrón: hijo con número nuevo y urgencia. ¿Es tuyo?".
Ella pulsa "No soy yo". En el teléfono del abuelo aparece, a toda pantalla en rojo: "NO PAGUES.
Sofía confirma que no es ella".

**Servicios AWS y qué tienen de creativo.**
- Bedrock vision para leer capturas + Bedrock Guardrails para no dar consejos financieros.
- AppSync subscriptions: alerta en vivo al "guardián"; escalado a un segundo guardián si el
  primero no responde en 2 min (Step Functions, en free tier).
- Cognito con roles protegido/guardián.

**MVP (4 semanas).** 1) Vincular protegido y guardianes. 2) Captura o texto → clasificación con
explicación en lenguaje simple. 3) Alerta en tiempo real y respuesta de un toque. 4) Escalado
temporizado. 5) Palabra clave familiar.

**Riesgos.**
- Existencia previa: media-alta (Scamio, Norton Genie, alertas bancarias). La originalidad
  depende del protocolo de dos llaves, que hay que defender bien.
- Impacto: el abuelo tiene que acordarse de usarlo en el momento de pánico (falla el hábito).
- Técnico: falsos positivos y negativos; no puede interceptar WhatsApp, depende de que el
  usuario reenvíe.

**Autopuntuación.**
- Impacto 5: la cifra (4.900 M USD) es la más fuerte de toda esta lista.
- Ejecución técnica 4: tiempo real, escalado y guardrails.
- Comunicación 5: emoción inmediata; todo el mundo tiene un abuelo.
- Originalidad 3: el detector ya está visto; el protocolo humano es lo nuevo.
- Riesgo de ejecución: **bajo**.

---

## 5. Carta Clara

**Frase.** Fotografía la carta oficial que no entiendes; te dice qué es, cuál es el plazo y qué
pasa si no haces nada, en tu idioma y con cuenta atrás.

**Usuario y momento.** Yolanda, guatemalteca en Houston. Abre el buzón y encuentra una
notificación del tribunal de inmigración en inglés jurídico. La deja en un cajón y pierde la
audiencia. Datos: en los casos de personas no detenidas, la tasa de órdenes de deportación en
ausencia fue del 34 % entre 2016 y 2023 (GAO); en el año fiscal 2024 hubo alrededor de 223.000
órdenes en ausencia (análisis de CIS sobre datos de EOIR). Con honestidad: no todas se deben a
no entender la carta, pero sí una parte.

**Por qué no existe / por qué ahora.** Google Lens traduce, pero no extrae el plazo, la
consecuencia ni la acción. Las organizaciones de ayuda legal están saturadas. Ahora los modelos
de visión leen documentos fotografiados con fiabilidad suficiente.

**Categoría.** #social-good.

**Momento demo (20 s).** Foto de un "Notice of Hearing" y, en pantalla, en español: "Audiencia:
14 feb 2027, 8:30, 1801 Smith St. Si no vas, el juez puede ordenar tu deportación sin
escucharte". Cuenta atrás roja "69 días", botón "Añadir al calendario" y "3 organizaciones de
ayuda legal gratuita".

**Servicios AWS y qué tienen de creativo.** Bedrock vision con salida tipada (tipo de documento,
plazo, consecuencia, acción); **Bedrock Guardrails con temas denegados** para que nunca dé
asesoría legal; EventBridge Scheduler para recordatorios en 30/7/1 días; Translate para idiomas
de menor cobertura.

**MVP.** 1) Foto → tarjeta de acción tipada. 2) Cuenta atrás y recordatorios. 3) Directorio de
ayuda legal gratuita (datos estáticos de una ciudad). 4) Guardrail anti-asesoría con tests.

**Riesgos.** Precisión (un plazo mal leído causa daño real); responsabilidad legal; tema
políticamente sensible para un jurado global; se parece al "chatbot sobre documentos" del brief
(aunque aquí el resultado no es un chat sino una tarjeta de acción).

**Autopuntuación.**
- Impacto 5: la consecuencia de fallar es extrema y medible.
- Ejecución técnica 3: técnicamente es delgada (foto → LLM → tarjeta).
- Comunicación 5: la cuenta atrás roja se entiende sola.
- Originalidad 3: cerca del cliché de documentos + IA.
- Riesgo de ejecución: **medio** (precisión y reputación).

---

## 6. Faltas que Hablan

**Frase.** La maestra fotografía la lista de asistencia en papel una vez por semana; la app
detecta al alumno que está empezando a desaparecer y le redacta el mensaje para la familia.

**Usuario y momento.** Profe Ana, escuela pública rural, 38 alumnos, lista de asistencia en
cuaderno. El momento: en junio se entera de que Kevin dejó la escuela; había faltado dos días
por semana desde abril y nadie lo sumó. UNESCO y CEPAL señalan los sistemas de alerta temprana
como herramienta clave contra el abandono escolar, pero dependen de sistemas de información
digitales que las escuelas sin conectividad no alimentan a tiempo (UNESCO/IIPE 2021; CEPAL 2024).

**Por qué no existe / por qué ahora.** Los sistemas de alerta temprana son ministeriales y
parten de datos ya digitalizados. Nadie empieza **desde el papel** que de verdad se usa. Ahora
la visión de los LLM lee tablas manuscritas.

**Categoría.** #social-good.

**Momento demo (20 s).** Se suben 6 fotos de listas semanales. Aparece un mapa de calor del
curso y la fila de "K. R." se va poniendo roja semana a semana. Alerta: "3 alumnos en riesgo".
Texto: "Detectado en la semana 3, no en la 11".

**Servicios AWS y qué tienen de creativo.** Bedrock vision o Textract para tablas manuscritas;
**reglas deterministas y explicables** en Lambda ("3 faltas en 10 días hábiles"), no un modelo
de caja negra sobre menores; Bedrock solo para redactar el mensaje a la familia; resumen semanal
con EventBridge.

**MVP.** 1) Foto de la lista → tabla confirmada por la docente. 2) Histórico por alumno.
3) Reglas de riesgo con explicación. 4) Borrador de mensaje a la familia.

**Riesgos.** Datos de menores (seudónimos obligatorios, sin reconocimiento facial); error de
lectura manuscrita; que la docente adopte el hábito semanal; el impacto real (que el alumno
vuelva) no se puede demostrar en 4 semanas.

**Autopuntuación.** Impacto 4 (dolor real, pero el desenlace es difícil de mostrar) ·
Ejecución 4 · Comunicación 4 · Originalidad 4 (empezar desde el papel). Riesgo de ejecución:
**medio**.

---

## 7. Olla Abierta

**Frase.** La coordinadora del comedor comunitario dicta por voz qué cocinó y qué falta; un mapa
público muestra a los donantes del barrio qué olla se queda sin aceite mañana.

**Usuario y momento.** Señora Rosa, coordinadora de una olla común en San Juan de Lurigancho,
unas 120 raciones al día. El momento: el jueves descubre que el aceite no llega al lunes y no
tiene a quién avisar más allá de su grupo de WhatsApp; además, cada mes llena a mano el padrón
para el programa estatal. El MIDIS atendió unas 3.925 ollas comunes y 251.716 usuarios a nivel
nacional en 2024 (presentación al Congreso del Perú).

**Por qué no existe / por qué ahora.** Hay registros estatales (de arriba abajo) y redes de
WhatsApp, pero ninguna capa pública que convierta las necesidades diarias en pedidos visibles
para los donantes cercanos.

**Categoría.** #social-good.

**Momento demo (20 s).** Rosa dice: "hoy 118 raciones, se acabó el aceite, queda arroz para dos
días". En el mapa de la ciudad su punto pasa de verde a ámbar. Una bodega cercana pulsa "Yo
llevo 5 litros" y el punto vuelve a verde.

**Servicios AWS.** Voz → inventario tipado con Bedrock; Amazon Location Service para el mapa
(tiene free tier); AppSync subscriptions; página pública con acceso de lectura.

**MVP.** 1) Parte diario por voz. 2) Estado de stock por olla. 3) Mapa público con semáforo.
4) Compromiso de donación de un toque.

**Riesgos.** Mercado de dos lados con arranque en frío; muy local (hay que generalizarlo a
"bancos de alimentos" para un jurado global); el impacto requiere donantes reales para la demo.

**Autopuntuación.** Impacto 4 · Ejecución 4 · Comunicación 4 · Originalidad 4. Riesgo de
ejecución: **medio-alto** (demo con dos lados).

---

## 8. Libreta del Fiado

**Frase.** El bodeguero fotografía cada noche la libreta del fiado; la app lleva los saldos por
vecino y envía un recordatorio amable de cobro.

**Usuario y momento.** Don Andrés, bodeguero en Lima. Fin de mes: no sabe cuánto le deben ni a
quién, y no se atreve a cobrar. En el Perú hay unas 535.000 bodegas (Asociación de Bodegueros,
citada por Perú Retail); no encontré una cifra fiable de cuántas venden fiado.

**Por qué no existe / por qué ahora.** Existe: Treinta (LatAm) y Khatabook (India) ya digitalizan
el fiado. Lo único nuevo es no cambiar el hábito (foto de la libreta en lugar de pasar los datos
a mano).

**Categoría.** #commercial-potential.

**Momento demo.** Foto de una página manuscrita → 12 clientes con saldo y "Doña Carmen: S/ 87,
41 días".

**Servicios AWS.** Bedrock vision o Textract; DynamoDB; EventBridge.

**MVP.** Foto → movimientos; saldo por cliente; recordatorio; resumen mensual.

**Riesgos.** Ya existe; se acerca al cliché del gestor de gastos; leer manuscritos con tachones
es difícil.

**Autopuntuación.** Impacto 3 · Ejecución 3 · Comunicación 4 · Originalidad 2. Riesgo de
ejecución: **medio**.

---

## Matriz resumen

| # | Idea | Categoría | Impacto | Ejecución | Comunicación | Originalidad | Total /20 | Riesgo de ejecución |
|---|---|---|---|---|---|---|---|---|
| 1 | Constancia | #commercial-potential | 5 | 4 | 4 | 5 | **18** | Bajo |
| 2 | Relevo | #daily-life-enhancement | 4 | 4 | 5 | 4 | **17** | Bajo-medio |
| 3 | Cotiza en Sitio | #commercial-potential | 4 | 4 | 5 | 3 | **16** | Bajo |
| 4 | Segunda Llave | #social-good | 5 | 4 | 5 | 3 | **17** | Bajo |
| 5 | Carta Clara | #social-good | 5 | 3 | 5 | 3 | 16 | Medio |
| 6 | Faltas que Hablan | #social-good | 4 | 4 | 4 | 4 | 16 | Medio |
| 7 | Olla Abierta | #social-good | 4 | 4 | 4 | 4 | 16 | Medio-alto |
| 8 | Libreta del Fiado | #commercial-potential | 3 | 3 | 4 | 2 | 12 | Medio |

## Top 3 argumentado

1. **Constancia.** Es la única idea con originalidad 5 sin riesgo técnico alto. El giro
   verde/rojo de la verificación es un "wow" técnico que el jurado de AWS valora (la integridad
   la demuestra la arquitectura, no una promesa del LLM). Tiene un modelo de negocio claro
   (cobrar al verificador) y una cifra de impacto citable de la OIT. Además, la IA está en un
   papel secundario y honesto, lo que la aleja del "wrapper de ChatGPT".
2. **Relevo.** El mejor contraste antes/después para video (14 audios contra 6 líneas). Es un
   dolor masivo y universal (63 M de cuidadores solo en EE. UU.) y usa la salida tipada del AI Kit
   de Amplify de forma muy visible. Elegida por encima de Segunda Llave, que empata en total,
   porque la originalidad de esta es mayor y el campo de los detectores de estafas está lleno.
3. **Cotiza en Sitio.** Riesgo de ejecución mínimo y el momento demo más fácil de filmar (un
   cronómetro). La meto en el top para tener una opción "segura" en #commercial-potential si
   Constancia no supera la comprobación de que no existe ya. Su debilidad (originalidad 3) se
   compensa con usuario y flujo específicos de LatAm.

Suplente: **Segunda Llave**, si Pablo prefiere competir en #social-good con la cifra más
contundente (4.900 M USD).

## Idea que descarto

**Libreta del Fiado.** Ya existe (Treinta, Khatabook), roza el cliché del gestor de gastos y
lo único nuevo (fotografiar la libreta) es una mejora de captura, no un producto. No pasa el
filtro de originalidad.

## Decisiones que tomé yo

- Priorizar originalidad y riesgo de ejecución por encima del impacto bruto cuando empatan: con
  4 semanas, una idea buena terminada gana a una idea enorme a medias.
- Penalizar las ideas de mercado de dos lados (Olla Abierta) porque la demo exige actores reales
  en ambos lados.
- Declarar el coste de Bedrock como "céntimos" en lugar de "gratis": el artículo debe ser honesto
  sobre lo que cuesta operar la app.
- Marcar como débiles los datos de proveedores (quoting en Reino Unido) en lugar de presentarlos
  como sólidos.

## Preguntas que solo Pablo puede responder

1. ¿Queremos competir en #social-good (probablemente la categoría más concurrida) o en
   #commercial-potential (Constancia, Cotiza)? Esto cambia el orden del top 3.
2. ¿Tienes acceso a un usuario real (trabajadora del hogar, cuidador, electricista) que pueda
   aparecer o dar una cita en el video? Un testimonio real sube mucho impacto y comunicación.
3. ¿País o ciudad de referencia para la demo (moneda, ejemplos, normativa)? Ahora mezclo Lima,
   Guadalajara y Houston.
4. ¿Hay alguna línea roja en temas sensibles (inmigración, menores, salud) que prefieras evitar
   ante un jurado global?
5. ¿Tienes cuenta AWS nueva con créditos de free tier, o una antigua? Afecta a Transcribe,
   Textract y Location.

## Fuentes

- OIT, trabajo doméstico 2025 (14,6 M en ALC, más de 3 de cada 4 informales):
  [Revista Mercado](https://revistamercado.do/money-invest/daily-news/trabajo-domestico-en-latinoamerica-14-6-millones-y-mas-de-tres-de-cada-cuatro-en-la-informalidad/),
  [OIT](https://www.ilo.org/es/resource/articulo/el-trabajo-decente-para-las-trabajadoras-domesticas-no-puede-esperar-mas)
- AARP/NAC, *Caregiving in the US 2025* (63 M de cuidadores, +45 %):
  [AARP](https://www.aarp.org/press/releases/2025-07-24-new-report-reveals-crisis-point-for-americas-63-million-family-caregivers.html)
- FBI IC3 2024, personas de 60+ (4.900 M USD, 147.127 denuncias, +43 %):
  [AARP](https://www.aarp.org/money/scams-fraud/fbi-report-fraud-2024/),
  [FBI](https://www.fbi.gov/news/stories/elder-fraud-in-focus)
- Órdenes en ausencia: [GAO-25-106867](https://gao.gov/assets/gao-25-106867.pdf),
  [CIS, año fiscal 2024](https://cis.org/Arthur/Immigration-Court-NoShows-Soar-FY-2024),
  [CRS IN12501](https://www.everycrsreport.com/reports/IN12501.html)
- Tiempo de cotización en oficios (fuente débil):
  [Checkatrade](https://www.checkatrade.com/blog/news/checkatrade-quoting-and-invoicing-tool),
  [Electrical Times](https://www.electricaltimes.co.uk/uk-tradespeople-losing-ten-working-weeks-a-year-to-admin-they-could-automate-survey-finds/)
- Ollas comunes en el Perú:
  [Presentación MIDIS al Congreso](https://www.congreso.gob.pe/Docs/comisiones2021/CM-fiscalizacion-control-hambre-cer/files/ppt_midis.pdf),
  [Panamericana](https://www.panamericana.pe/locales/430725-entregan-4-mil-toneladas-alimentos-ollas-comunes-lima-metropolitana-callao)
- Abandono escolar y sistemas de alerta temprana:
  [CEPAL 2024](https://www.cepal.org/es/publicaciones/68814-prevencion-reduccion-abandono-escolar-america-latina-caribe),
  [UNESCO SAT](https://unesdoc.unesco.org/ark:/48223/pf0000380552)
- Bodegas en el Perú: [Perú Retail](https://www.peru-retail.com/el-29-de-bodegas-recibio-credito-de-sus-proveedores-este-ano/),
  [La República](https://larepublica.pe/economia/2025/08/18/quien-cuida-a-las-bodegas-3000-cerraron-pese-a-que-mueven-el-75-de-las-compras-hnews-1243080)
