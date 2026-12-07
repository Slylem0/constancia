# Ronda 3 de ideación: PM (crítica cruzada + ideas en el patrón ganador)

Autor: subagente `product-manager` · Fecha: 2026-12-07 · Estado: borrador para Pablo

**Lente.** Dos preguntas por idea: (1) ¿el impacto se puede **demostrar** en un video de 3 min
con algo que pase de verdad delante de la cámara, o solo se puede **afirmar**? (2) ¿se construye
en el tiempo real que tenemos? El tiempo real no son 4 semanas: del 8 de diciembre al 15 de enero
hay Navidad y Año Nuevo, y la última semana se va en video, artículo y README. Quedan unas
**3 semanas de construcción**.

**Sesgo declarado.** Cuatro de mis cinco finalistas son ideas mías. Lo marco para que Pablo lo
pese. Las 4 ideas nuevas solo pasaron 1–2 búsquedas de originalidad: 🟢 aquí quiere decir "no lo
encontré en una búsqueda rápida". Antes del gate de idea, el investigador debe revisarlas a fondo.

---

## A) Abogado del diablo: las 5 supervivientes más fuertes

Elegí las 5 que mejor encajan en el patrón ganador (verificación entre personas garantizada por
la arquitectura): Constancia, Faltas que Hablan, Paso de Hoy, Turno Espejo y Acta Espejo. Al
final de esta sección explico en una línea por qué no entran las demás.

### A1. Constancia (PM-1, mía). Veredicto: sigue viva, pero con dos fallas que yo no vi

**Por qué perdería ante un juez de AWS.**
- **La co-firma se puede falsificar.** En mi MVP, la trabajadora manda el enlace de confirmación
  por WhatsApp. Si ella misma puede abrirlo y pulsar "confirmo", la co-firma no vale nada. Un juez
  técnico lo ve en 30 segundos. El empleador necesita una identidad propia, verificada una vez
  (alta con correo y passkey), y la confirmación tiene que exigir esa identidad.
- **La cadena de hashes no protege del operador.** Si nosotros controlamos DynamoDB, podemos
  reescribir la cadena entera sin dejar rastro. El momento demo que propuse ("altero la base de
  datos y se pone rojo") solo detecta una manipulación torpe. Un juez de AWS preguntará: "¿y si
  la manipulación la hace quien opera la app?". Hoy no tenemos respuesta.
- **El incentivo del empleador es débil.** En Perú, la Ley 31047 obliga a formalizar a las
  trabajadoras del hogar. Para muchos empleadores, dejar constancia escrita de una relación
  informal es un riesgo. Puse "presentarlo como referencia" como mitigación, pero eso es retórica,
  no un incentivo.

**¿El impacto es real o inventado?** El dolor es real (OIT: 14,6 M de trabajadoras domésticas
en ALC, más de 3 de cada 4 informales). La parte "el arrendador acepta el certificado" está
**inventada**: no tengo ni un dato de que un arrendador o una microfinanciera lo acepte. En el
video solo se puede mostrar el certificado, no que abra una puerta.

**¿Se construye en 3 semanas?** Sí, es la de menor riesgo técnico de toda la lista.

**¿Funciona el video?** El verde/rojo funciona, pero el "rojo" es una escena montada (yo mismo
altero la base). Lo más fuerte sería mostrar **datos reales**: 4 semanas de pagos co-firmados de
verdad (del 14 dic al 10 ene), con una trabajadora y dos empleadores reales.

**Arreglo que la salva.**
1. **Recibos repartidos:** cada pago co-firmado genera un recibo con el hash de la cadena que
   reciben las dos partes. El empleador guarda una copia independiente, así que el operador ya no
   puede reescribir la cadena sin contradecir recibos que están en manos de terceros.
2. **Ancla pública diaria:** una Lambda programada publica cada día la raíz de la cadena en un
   lugar público que no controlamos en exclusiva (por ejemplo, un commit en el repo público).
   Cuesta 0 y es una respuesta concreta a "¿y si el operador manipula?".
3. **Gancho para el empleador:** cambiar "das referencia" por **"tienes prueba de que pagaste"**.
   El recibo también lo protege a él ante un reclamo.
4. **Identidad del testigo:** el empleador se da de alta una vez con passkey y la confirmación
   exige esa sesión.

**Nota tras la crítica:** Impacto 4 · Ejecución 4 · Comunicación 4 · Originalidad 4 (bajo de 5
porque KabadiWala ya está en el Builder Center como adyacente). Riesgo de ejecución: bajo.

### A2. Faltas que Hablan (PM-6, mía). Veredicto: la bajo; no se puede pilotar en este plazo

**Por qué perdería.**
- **No cumple el patrón.** Aquí la fuente de verdad es la lectura de una tabla manuscrita por un
  LLM. Es exactamente lo contrario de lo que aprendimos: que la IA ayude, pero que no sea la fuente
  de verdad.
- **"¿Por qué no un Excel?"** La docente que fotografía la lista cada semana podría marcarla en
  una planilla. El valor añadido es una regla de "3 faltas en 10 días" y un borrador de mensaje,
  y eso es delgado.
- **Datos de menores en un LLM.** Fotos de listas con nombres completos enviadas a Bedrock: un
  juez de AWS lo marca como bandera roja de privacidad aunque usemos seudónimos después.

**¿El impacto es real o inventado?** El dolor (abandono escolar) es real. Que nuestra alerta
haga volver a un alumno **no se puede demostrar**. Además hay un problema que no vi en la
ronda 1: **el año escolar termina en diciembre** en Perú, Chile y Argentina, y México y Colombia
tienen vacaciones de fin de año. Entre el 8 dic y el 15 ene no hay aulas donde pilotar.

**¿Se construye en 3 semanas?** Sí, pero la lectura de manuscritos reales es la parte frágil y
no tenemos cuadernos reales para probarla.

**¿Funciona el video?** El mapa de calor que se pone rojo funciona, pero las listas serían
inventadas por nosotros. Un juez lo nota.

**Arreglo (parcial).** Convertirla en protocolo: cuando salta la regla, la familia recibe un
enlace y tiene 72 h para responder "lo sabemos / este es el motivo"; si no responde, la alerta
escala al orientador (EventBridge Scheduler). La docente confirma la tabla, así que la fuente de
verdad pasa a ser humana. Y solo iniciales, nunca nombres completos hacia el modelo. Aun así, el
problema del calendario no tiene arreglo.

**Nota tras la crítica:** Impacto 3 · Ejecución 3 · Comunicación 4 · Originalidad 4. Riesgo:
medio-alto.

### A3. Paso de Hoy (Codex-3). Veredicto: el mecanismo es bueno; el usuario no

**Por qué perdería.**
- **El usuario está inventado en el momento crítico.** Nadie consulta una web para saber si el
  vado de un centro cultural está libre esa mañana. Lo que la persona hace de verdad es llamar o
  ir. Codex no aporta ningún relato ni dato de que ese hábito exista.
- **El incentivo está al revés.** El recinto que se toma el trabajo de fotografiar y confirmar el
  vado es justo el que no lo bloquea. El que lo bloquea no va a avisar. Es la misma falla que
  Acta Espejo.
- **La IA es decorativa.** Comparar las fotos del vado con un modelo de visión no aporta nada,
  porque un humano confirma de todos modos. Es gasto de Bedrock para poder decir "usa IA".
- **La autopuntuación está inflada.** Impacto 5 y Comunicación 5 para "una valla en un vado"
  que exige un lugar físico, una feria y tres actores. El "wow" es un estado que cambia en una
  pantalla, que es lo que hace cualquier CRUD.

**¿Se construye en 3 semanas?** Sí. Lo único valioso, la **caducidad** (el estado pasa solo a
"sin confirmar"), es un schedule de EventBridge por aviso.

**¿Funciona el video?** A medias. Sin un recinto real, la demo se ve montada.

**Arreglo.** La caducidad merece sobrevivir, pero en un dominio donde **alguien esté obligado a
verificar** y otro **dependa de esa verificación cada día**. Ese dominio existe y es más fuerte:
lo desarrollo como **Cloro Visible** (B1). Paso de Hoy queda dominada por ella.

**Nota tras la crítica:** Impacto 3 · Ejecución 4 · Comunicación 3 · Originalidad 3. Riesgo:
medio (depende de un recinto real).

### A4. Turno Espejo (Codex-7). Veredicto: descartar

**Por qué perdería.**
- **El impacto está inventado.** "Cooperativa de escenografía con una colega lusohablante" no es
  un usuario que alguien pueda nombrar ni contar. No hay ninguna fuente ni cifra del costo del
  error. "Una cifra mal entendida puede costar un turno" es una frase, no un dato.
- **Es la de mayor riesgo técnico de todas las supervivientes.** Nova 2 Sonic es un stream
  bidireccional y Amplify AI Kit no lo cubre. Codex propone que una Lambda abra un stream por cada
  clip: una arquitectura de petición y respuesta forzada a hacer streaming, con latencia y
  arranques en frío. Puede quemar la semana 1 entera. El propio Codex se pone Amplify 3/5.
- **Roza la lista negra.** "Traducción y transcripción en vivo" ya está saturada en el Builder
  Center (Equalize, VoxBuddy). La IA del Gate 1 la va a agrupar con esos proyectos.
- **Lo valioso no necesita nada de eso.** La relectura determinista de la cifra no necesita voz ni
  dos idiomas. Sin voz ni idiomas queda un formulario con doble confirmación.

**¿Funciona el video?** Mal. El momento clave ("duas" contra "doze") obliga al juez a leer
subtítulos en dos idiomas en 20 segundos.

**Arreglo.** No hay uno que conserve la idea. Rescato la **relectura obligatoria** como pieza del
acuse en Lote Alerta (B3): para confirmar que separó un lote, la escuela teclea el código de lote
que tiene delante, no pulsa "OK".

**Nota tras la crítica:** Impacto 2 · Ejecución 2 · Comunicación 3 · Originalidad 3. Riesgo: alto.

### A5. Acta Espejo (Hermes-1). Veredicto: 🔴, descartar

**Por qué perdería.**
- **Ya existe, y con co-firma.** Pendo Rental recoge las firmas de inquilino y arrendador en la
  app y bloquea el informe firmado. Tenant Trace pide a la contraparte firmar con su Apple ID o
  **rechazar con motivo**, que es casi exactamente la "aceptación o disputa por ítem" de Hermes.
  ProofMi manda un enlace para co-firmar, y también están DomuSpect y DepositGuard. El r2 no lo
  revisó; lo encontré en una sola búsqueda.
- **El incentivo está al revés.** El arrendador que piensa quedarse con la garantía no tiene
  ningún motivo para co-firmar el acta de entrada.
- **No hay impacto que mostrar.** Hermes escribe "no prometer recuperación de dinero". Si el
  producto no recupera dinero, ¿qué muestra el video? Un PDF con dos posturas.
- **La superposición de fotos del mismo ángulo** se ve bien en la demo y falla en el uso real
  (encuadre, luz).

**Arreglo posible:** "el silencio es conformidad". La inquilina envía el acta y el arrendador
tiene 7 días para disputar; pasado ese plazo, el acta queda sellada como "no objetada" (con
caducidad programada). Le da la vuelta al incentivo, pero su validez legal no está clara y los
competidores siguen ahí. No la salva.

**Nota tras la crítica:** Impacto 3 · Ejecución 4 · Comunicación 4 · Originalidad 2.

### Las que no entran en el top 5 de la crítica, en una línea

- **Entrega reversible (Hermes):** misma falla de incentivo (el cliente que no quiere pagar no
  pulsa "acepto") y las plataformas de freelance con hitos y depósito en garantía ya cubren el caso.
- **Corte con memoria (Hermes):** la corroboración entre vecinos no es verificable, y el impacto
  ("reconstruir mi historial") no se puede mostrar.
- **Sello a Tiempo (Codex-4):** 🟢, pero originalidad sin dolor no gana, y un selector de horario
  resuelve lo mismo (lo dice el propio Codex).
- **Prueba de Mesa y Patio a Compás (Codex):** nichos sin cifra de impacto. Patio a Compás corre
  casi entero en el navegador, así que Amplify luce poco.
- **La Voz de las Cosas (UX-3):** el mejor video del lote y un buen giro (responde con la voz
  original), pero no encaja en el patrón y su impacto es poco urgente. Es la **cobertura** si
  Pablo prefiere #personal-expression.
- **Pulso, Sobremesa (UX), Olla Abierta (PM-7):** categoría vieja, frecuencia baja, o mercado de
  dos lados imposible de mostrar con usuarios reales en 3 semanas.

---

## B) 4 ideas nuevas dentro del patrón

**Lo que tienen en común (y por qué importa para la ejecución).** Las cuatro, más Constancia,
comparten un mismo **motor de estado verificable**:
- un registro que dos personas co-firman;
- una **caducidad programada** (EventBridge Scheduler degrada el estado si nadie vuelve a
  verificar);
- una cadena de hashes;
- una página pública por QR.

La IA solo lee la foto y propone; un humano confirma. Si Pablo elige cualquiera de estas, la
semana 1 se dedica al motor, y el dominio se puede decidir hasta el 11 de diciembre sin perder
tiempo. Ojo: se juzga **un producto**, no una plataforma. El motor no se vende; se vende el caso.

**Prueba de frescura (pieza común nueva).** Una foto vieja se puede volver a subir. Para
evitarlo, la app muestra un código de 4 dígitos que caduca en 5 minutos; la persona lo escribe en
un papel y lo pone dentro de la foto. El modelo de visión lee el código y la medición, y el
backend rechaza la foto si el código no coincide o ya caducó. Es un desafío y respuesta
físico, barato y fácil de mostrar en video.

### B1. Cloro Visible

1. **Frase.** El cartel con QR junto a la pileta de un caserío dice si el agua de hoy tiene cloro
   suficiente: lo midió el operador, lo confirmó un segundo vecino y, si mañana nadie mide, el
   cartel pasa solo a "no sabemos".

2. **Usuario y momento.** Don Teodoro es el operador de la JASS (junta de agua) de un caserío de
   Cajamarca. Cada mañana tendría que medir el cloro con un kit de comparación de color (método
   DPD) y anotarlo en un cuaderno. El momento: el hipoclorador se vacía un martes y nadie se da
   cuenta durante tres semanas. El cuaderno sigue diciendo "0,5" porque se llena de memoria. La
   otra usuaria es Rosa, madre de dos niños, que bebe esa agua sin hervir porque "la JASS clora".
   Según la ENAPRES 2023 citada por SUNASS, **el 75,2 % de la población rural del Perú (más de
   4,6 millones de personas) consume agua con un nivel de cloro inadecuado** (mínimo 0,5 mg/L).

3. **Por qué no existe / por qué ahora.** El Estado recibe reportes de cloro por el aplicativo
   DATASS del MVCS: son mensuales, van de abajo hacia arriba y la familia nunca los ve. Hay un
   prototipo académico de sensor IoT en una JASS de Sinsicap, pero no encontré nada que haga el
   estado **visible para quien bebe el agua**, que exija una segunda firma y que se degrade solo.
   Ahora es posible porque un modelo de visión barato puede proponer la lectura del comparador
   de color y el código de frescura en la misma foto.

4. **Categoría.** #social-good.

5. **Momento demo (20 s).** Al empezar, un kit DPD de piscina (unos USD 10) en una cocina. El
   operador mide, fotografía el comparador con el código "4817" escrito en un papel, y la app
   propone "0,2 mg/L, por debajo del mínimo". En el teléfono de la fiscal de la JASS aparece
   "Confirma la lectura de Teodoro" y ella confirma. En el tercer teléfono, el QR de la pileta
   pasa de verde a **rojo: "Hoy el agua no tiene cloro suficiente. Hiérvala"**. Corte con texto
   en pantalla "día siguiente, 10:00, nadie midió": el mismo QR está **gris, "Sin medición desde
   ayer 6:40. No sabemos si es segura"**, sin que nadie haya tocado nada.

6. **Servicios AWS y qué tienen de creativo.**
   - EventBridge Scheduler como **reloj de confianza**: cada medición reprograma una caducidad de
     24 h para ese sistema de agua. Si vence, una Lambda pasa el estado a gris. El sistema dice
     "no sé" en lugar de mentir por omisión.
   - AppSync + DynamoDB: mediciones en una cadena de hashes. La página pública del QR tiene acceso
     de solo lectura acotado al estado, sin datos personales. Las suscripciones actualizan el
     tablero de la municipalidad (ATM) en vivo.
   - Amplify AI Kit (`generation` con salida tipada, modelo Nova Lite o similar) lee el color
     propuesto, el código de frescura y su nivel de confianza. Siempre lo confirma un humano.
     Tope en el backend: 2 lecturas al día por sistema.
   - Cognito con tres roles: operador, fiscal y ATM.

7. **MVP (5 features).**
   1. Alta del sistema de agua, de los puntos de muestreo y del cartel QR imprimible.
   2. Medición con foto, código de frescura y lectura sugerida por IA, editable.
   3. Co-firma de la fiscal en una ventana de 4 h. Sin co-firma, la medición queda como
      "declarada", no "verificada".
   4. Página pública del QR con estado verde, rojo o gris, y caducidad por Scheduler.
   5. Panel de la municipalidad: días verificados del mes por caserío y estado de la cadena.

8. **Riesgos.**
   - Conectividad: muchos caseríos tienen señal débil o ninguna. Hace falta una PWA con cola
     offline, y una medición que sube tarde **se muestra como tardía**. La cola debilita la
     prueba de frescura y hay que decirlo.
   - La IA lee mal el color con luz mala. Es solo una sugerencia; el valor que cuenta es el que
     confirma el humano.
   - El cartel no clora el agua: el impacto pasa por que la familia hierva el agua y por la
     presión sobre la JASS. Hay que decirlo así, sin prometer menos diarreas.
   - Sin una JASS real, el video es una cocina. Si Pablo consigue un operador real, la idea sube
     mucho.

9. **Autopuntuación.**
   - Impacto 5: 4,6 M de personas solo en Perú y una cifra oficial; el patrón vale para cualquier
     acueducto rural.
   - Ejecución 4: Scheduler, lectura pública, cadena, suscripciones y visión acotada. Es Amplify
     de verdad, no un wrapper.
   - Comunicación 5: el paso a gris sin que nadie toque nada se entiende sin narración.
   - Originalidad 5: no encontré nada igual; agua rural no está en la lista negra.
   - Riesgo de ejecución: **bajo-medio**.

### B2. Kilo Justo

1. **Frase.** La balanza de cada puesto del mercado lleva un sello QR que dice cuándo la
   verificaron por última vez dos personas con una pesa patrón, y el sello se apaga solo si pasan
   30 días sin verificar.

2. **Usuario y momento.** Doña Elena compra 2 kg de pollo cada mañana en un mercado de Lima. Al
   llegar a casa lo pesa y le salen 1,8 kg. No puede probarlo y el vendedor lo niega. El otro
   usuario es Don Julio, el vendedor honesto del puesto de al lado, que pierde clientes frente al
   que "da más barato" con la balanza trucada. En 2025, la asociación de consumidores ASPEC
   denunció la manipulación de balanzas en mercados de Lima y Callao, un problema que según la
   nota las municipalidades ignoran.

3. **Por qué no existe / por qué ahora.** INACAL ya pega en algunos mercados un sello con QR que
   lleva al certificado de la balanza. Es una foto fija de un día; si la balanza se trucó después,
   el sello sigue diciendo "verificada". PROFECO instala "básculas itinerantes" en operativos de
   temporada. No encontré una verificación **continua, co-firmada y con caducidad**. Al vendedor
   honesto le conviene que lo verifiquen (es su publicidad), así que el incentivo está alineado,
   al revés que en Acta Espejo.

4. **Categoría.** #daily-life-enhancement (alternativa: #commercial-potential, porque los mercados
   compiten por el sello).

5. **Momento demo (20 s).** Una pesa patrón de 1 kg sobre la balanza del puesto A, con el código
   de frescura al lado. La foto da **1,120 kg**: la app propone "+120 g por kilo, 12 %". Un segundo
   verificador repite la medición y confirma. El QR del puesto A pasa a **rojo, "marca 120 g de
   más por kilo, verificado por 2 personas, hoy 9:14"**, y el puesto B sigue verde. Cierre: el
   vendedor de A recalibra, pide una nueva verificación y vuelve a verde. El video muestra el ciclo
   completo, que es el que cambia conductas.

6. **Servicios AWS y qué tienen de creativo.**
   - Regla de estado determinista en Lambda:
     - verde si hay 2 o más verificaciones dentro de ±10 g en 30 días;
     - rojo solo si 2 verificadores **distintos** miden fuera de tolerancia en 7 días;
     - gris por caducidad (Scheduler).
   - **Derecho a réplica programado:** el rojo abre una ventana de 48 h para que el vendedor pida
     una nueva verificación (otro schedule).
   - AI Kit lee el visor de la balanza y el código de frescura (los dígitos de 7 segmentos son un
     caso fácil). Un humano confirma.
   - Cognito con roles: verificador (con pesa registrada), vendedor y administración del mercado.
     Página pública del sello con lectura acotada.

7. **MVP.**
   1. Alta de puesto y sello QR.
   2. Verificación con foto, pesa y código de frescura.
   3. Segunda verificación independiente y regla de estado.
   4. Réplica y nueva verificación del vendedor.
   5. Vista pública del mercado: qué puestos están verdes, rojos o grises.

8. **Riesgos.**
   - **Seguridad física de quien verifica:** enfrentar a un vendedor puede ser peligroso. Las
     verificaciones las harían delegados de la asociación del mercado o voluntarios de una
     asociación de consumidores, no cualquier comprador. Eso estrecha el usuario.
   - Difamación: el sello solo muestra hechos (gramos, fecha, número de verificaciones), nunca
     "tramposo", y siempre con réplica.
   - Colusión: los amigos del vendedor lo verifican en verde. Mitigación: los verificadores tienen
     historial y no pueden verificar siempre el mismo puesto.
   - Una pesa patrón cuesta dinero; una botella de agua de 1 L no sirve como patrón.

9. **Autopuntuación.**
   - Impacto 4: dinero diario de millones de compradores; la cifra de incidencia es débil (solo
     denuncias, no un estudio).
   - Ejecución 4: reglas, dos schedules y visión acotada.
   - Comunicación 5: una pesa de 1 kg que marca 1,120 kg se entiende en cualquier idioma.
   - Originalidad 5: no la encontré; INACAL es el precedente estático.
   - Riesgo de ejecución: **bajo** (el riesgo está en la adopción, no en el código).

### B3. Lote Alerta

1. **Frase.** Cuando una escuela detecta una lata en mal estado del programa de alimentación
   escolar, todas las escuelas que recibieron **el mismo lote** lo saben en minutos y tienen que
   confirmar que lo separaron.

2. **Usuario y momento.** La señora Nélida preside el CAE (Comité de Alimentación Escolar) de una
   escuela de Carmen Alto, en Ayacucho. A las 10:30 abre una conserva del programa y huele mal.
   Hoy llama al monitor y espera. Mientras tanto, cientos de escuelas que recibieron el mismo lote
   lo sirven a las 11:00. En 2025 aparecieron conservas con hongos del programa Qali Warma (luego
   Wasi Mikuna) en Ayacucho y Loreto, la Fiscalía incautó latas, y la ministra reconoció
   supervisión insuficiente. En ALC, **80,3 millones de niños** reciben comida escolar (BID-PMA,
   2022).

3. **Por qué no existe / por qué ahora.** El programa tiene un aplicativo para registrar raciones
   entregadas, de abajo hacia arriba y para el Estado. No encontré un mecanismo para que **las
   escuelas se avisen entre ellas por lote**, con acuse obligatorio. Ahora es posible porque un
   modelo de visión lee el código de lote y el vencimiento de la etiqueta en el momento de la
   recepción. Sin eso, nadie tipea lotes.

4. **Categoría.** #social-good.

5. **Momento demo (20 s).**
   - Tres teléfonos reales y un mapa con 340 escuelas sembradas (presentado como "simulación").
   - La señora Nélida fotografía la lata: "Lote 2511-B". Marca "olor anormal" y una segunda
     integrante del CAE lo confirma.
   - En el mapa se encienden en ámbar **las 340 escuelas que registraron ese lote**. En el
     teléfono de otra escuela: "No sirvan el lote 2511-B. Escriba el código del lote que separó".
   - El contador baja en vivo: "318 separado · 22 sin confirmar". A las 2 h, las 22 escalan solas
     al monitor territorial.

6. **Servicios AWS y qué tienen de creativo.**
   - AppSync subscriptions filtradas por lote: el **fan-out de un retiro de producto de abajo
     hacia arriba** es la pieza técnica que luce.
   - DynamoDB con índice por lote que relaciona recepciones y escuelas. Las recepciones están en
     una cadena de hashes, para auditoría.
   - EventBridge Scheduler para el escalado de quien no confirma.
   - AI Kit lee lote y vencimiento en la recepción (una lectura por entrega).
   - Cognito con grupos por escuela; tablero público por lote sin datos de niños.

7. **MVP.**
   1. Escuela y miembros del CAE.
   2. Recepción co-firmada por 2 miembros, con foto de etiqueta → lote y vencimiento.
   3. Reporte de lote con doble confirmación.
   4. Fan-out y acuse con relectura del código, más el escalado.
   5. Tablero por lote.

8. **Riesgos.**
   - **El valor depende de la red:** una sola escuela gana poco (solo su acta de recepción). La
     demo necesita datos sembrados, y un juez puede verlo como impacto simulado. Hay que decirlo
     de frente en el video.
   - Una falsa alarma deja a niños sin almuerzo. El aviso dice "separar y esperar análisis", no
     "destruir", y exige doble confirmación.
   - Sensibilidad política: es un programa de gobierno. Hay que presentarla como herramienta de
     los padres, no contra el Estado, y generalizarla a cualquier programa de alimentación escolar.
   - Sin el Estado o una ONG, no hay adopción real.

9. **Autopuntuación.**
   - Impacto 5: escala enorme y un caso reciente con prensa.
   - Ejecución 5: el mejor uso de tiempo real de todas las ideas (fan-out, índice por lote,
     escalado).
   - Comunicación 5: el mapa que se enciende es el plano del video.
   - Originalidad 4: los sistemas de retiro de producto existen en la industria; uno que nace en
     el comedor de una escuela no lo encontré.
   - Riesgo de ejecución: **medio** (credibilidad de la demo simulada).

### B4. Reingreso

1. **Frase.** El cartel QR a la entrada de una parcela recién fumigada dice cuántas horas faltan
   para poder entrar sin riesgo y cuántos días para cosechar. El estado cambia solo a la hora
   exacta, y entrar antes exige dos firmas.

2. **Usuario y momento.** Don Celestino es jornalero de cosecha en Ica. A las 6:00 el capataz dice
   "entren". La parcela se fumigó ayer a las 17:00 con un producto que exige 48 h antes de volver
   a entrar (el "intervalo de reingreso" que trae la etiqueta). No hay cartel, o hay uno que lleva
   meses puesto y nadie cree. Se estima que hay unos **385 millones de intoxicaciones agudas no
   intencionales por plaguicidas al año** en el mundo (Boedeker et al., BMC Public Health, 2020;
   cifra de memoria, falta verificarla).

3. **Por qué no existe / por qué ahora.** La norma de EE. UU. (Worker Protection Standard de la
   EPA) exige carteles con fecha y avisos de reingreso, pero el cartel es de papel y no cambia. En
   la búsqueda no encontré software con cartel QR que cambie de estado y cuenta atrás. Supongo,
   **sin haberlo verificado**, que el software de gestión agrícola calcula estos plazos en su
   registro interno. El giro es que el estado sea **público para el trabajador** y se degrade o
   libere por reloj. La visión de los LLM lee la etiqueta del producto y propone los plazos.

4. **Categoría.** #workplace-efficiency (seguridad laboral; alternativa: #social-good).

5. **Momento demo (20 s).** El aplicador fotografía la etiqueta y la app propone "reingreso 48 h,
   carencia 14 días"; el agrónomo co-firma. El QR de la parcela pasa a **rojo con una cuenta
   atrás de 47:59**. Un jornalero escanea y lee "No entrar hasta el jueves 17:00". Avance rápido:
   a las 17:00 exactas pasa a ámbar, "se puede entrar, cosecha bloqueada 12 días". El
   comprador escanea el lote y ve "carencia cumplida, verificado por 2 firmas".

6. **Servicios AWS.** Scheduler con dos schedules por aplicación (fin del reingreso y fin de la
   carencia). La entrada anticipada exige dos firmas (el agrónomo y el trabajador, que confirma
   que tiene el equipo de protección) y queda registrada. Además: cadena de hashes, AI Kit para la
   etiqueta, y acceso público acotado para el trabajador y el comprador.

7. **MVP.**
   1. Parcelas y carteles QR.
   2. Registro de aplicación con lectura de la etiqueta y co-firma.
   3. Estado con cuenta atrás y cambio por reloj.
   4. Entrada anticipada con dos firmas.
   5. Vista del comprador por lote.

8. **Riesgos.**
   - **Falla de comunicación propia:** el cartel de papel no cambia de color; el trabajador tiene
     que escanear y gastar datos. El "wow" depende de que alguien escanee.
   - Las agroexportadoras ya tienen sistemas de cumplimiento (GlobalG.A.P.) y al pequeño
     productor no le exige nadie.
   - Error de lectura de la etiqueta: puede proponer un plazo más corto que el real. La co-firma
     del agrónomo es obligatoria y el plazo nunca se acorta sin ella.
   - Filmar una parcela es más difícil que una cocina.

9. **Autopuntuación.**
   - Impacto 4: daño grave y cifra global fuerte, pero la adopción es dudosa.
   - Ejecución 4.
   - Comunicación 4: la cuenta atrás funciona, el cartel de papel no.
   - Originalidad 4: no la encontré, pero no busqué a fondo en el software agrícola.
   - Riesgo de ejecución: **medio**.

### Ideas que probé y descarté en esta ronda (para no repetir trabajo)

- **Pensión al Día** (registro co-firmado de pagos de pensión alimenticia en efectivo, en México):
  SupportLog ya ofrece una línea de tiempo compartida, inmutable y a prueba de manipulación, con
  invitación al otro progenitor, y OurFamilyWizard registra pagos. 🔴.
- **Candado Compartido** (bloqueo y etiquetado digital de máquinas con varias personas): Rockwell
  ScanESC (QR por equipo), Siemens Smartlox y Master Lock cLOTO ya existen. 🔴.

---

## C) Ranking final de 5

| # | Idea | I | E | C | O | Total | Riesgo | Por qué, en una línea |
|---|---|---|---|---|---|---|---|---|
| 1 | **Cloro Visible** (nueva) | 5 | 4 | 5 | 5 | **19** | Bajo-medio | Cifra oficial (75,2 % rural), usuario nombrable y un "wow" (el cartel que se pone gris solo) que demuestra la arquitectura, no la IA. |
| 2 | **Constancia** (con arreglo) | 4 | 4 | 4 | 4 | **16** | Bajo | La opción segura: menor riesgo técnico y la única que puede mostrar datos reales si conseguimos 4 semanas de pagos co-firmados. |
| 3 | **Lote Alerta** (nueva) | 5 | 5 | 5 | 4 | **19** | Medio | El mejor showcase de tiempo real en Amplify y un caso con prensa de 2025; queda tercera porque su impacto se muestra con una red simulada. |
| 4 | **Kilo Justo** (nueva) | 4 | 4 | 5 | 5 | **18** | Bajo | La demo más universal (una pesa que marca 1,120 kg) y el incentivo bien alineado; baja por la seguridad de quien verifica y por un dato de incidencia débil. |
| 5 | **Reingreso** (nueva) | 4 | 4 | 4 | 4 | **16** | Medio | Daño grave con cifra global, pero el cartel de papel que no cambia le resta al video y la originalidad no está bien verificada. |

**Por qué Lote Alerta queda debajo de Constancia a pesar de sumar más:** el total no pesa el
riesgo. Un juez que detecta que el impacto viene de 340 escuelas sembradas le baja Impacto y
Comunicación a la vez. Constancia puede enseñar datos reales.

**Fuera del top 5 y por qué:**
- Paso de Hoy queda dominada por Cloro Visible (mismo mecanismo, mejor usuario).
- Faltas que Hablan no se puede pilotar en vacaciones escolares.
- Turno Espejo y Acta Espejo, por lo dicho en A4 y A5.
- La Voz de las Cosas es la cobertura si Pablo prefiere #personal-expression fuera del patrón.

---

## Decisiones que tomé yo

- Contar **3 semanas de construcción**, no 4, por las fiestas y la semana de video y artículo.
- Elegir las 5 supervivientes a criticar por su encaje en el patrón, no por su puntuación de la
  ronda 1. Por eso entra Turno Espejo y no La Voz de las Cosas.
- Pasar Acta Espejo a 🔴 por mi cuenta (Pendo, Tenant Trace, ProofMi) sin esperar al investigador.
- Descartar dos ideas nuevas propias (Pensión al Día, Candado Compartido) al encontrar
  competidores, en lugar de presentarlas con un 🟡 forzado.
- Proponer el **motor de estado verificable** común y la **prueba de frescura** como piezas de
  arquitectura reutilizables, para que la elección de dominio no bloquee la semana 1.
- Ordenar el ranking por riesgo de demo además de por el total, y declarar mi sesgo hacia mis
  propias ideas.
- Bajar mi propia autopuntuación en Constancia (Impacto 5 → 4, Originalidad 5 → 4) y en Faltas que
  Hablan.

## Preguntas que solo Pablo puede responder

1. **¿Puedes conseguir a una persona real para el video?** Cualquiera de estas cambia el ranking:
   un operador de JASS o alguien de una municipalidad rural (Cloro Visible), una trabajadora del
   hogar con dos empleadores dispuestos a co-firmar desde el 14 de diciembre (Constancia), o un
   delegado de mercado o de una asociación de consumidores (Kilo Justo).
2. **¿Aceptas una demo con datos sembrados y presentados como simulación (Lote Alerta)?** ¿O
   prefieres solo ideas cuyo impacto se vea con usuarios reales aunque sean pocos?
3. **¿Perú como país de referencia?** Tres de mis cinco ideas tienen sus mejores datos en Perú
   (SUNASS, ASPEC, Qali Warma).
4. **¿Te incomoda criticar un programa de gobierno en el video (Lote Alerta)?** ¿Y señalar a
   comerciantes con nombre de puesto (Kilo Justo)?
5. **¿Lanzamos ya al investigador sobre las 4 nuevas,** con un plazo de 24 h para que la decisión
   de idea sea el 9 o 10 de diciembre?
6. **¿Categoría preferida?** Si no tienes preferencia, recomiendo #social-good con Cloro Visible,
   aunque sea la categoría más concurrida, porque su originalidad compensa.

## Fuentes

- SUNASS, ENAPRES 2023: 4,6 M de pobladores rurales (75,2 %) con cloro inadecuado:
  [gob.pe/sunass](https://www.gob.pe/institucion/sunass/noticias/1008128-4-6-millones-de-pobladores-de-zonas-rurales-consumen-agua-con-niveles-inadecuados-de-cloro)
- Reporte de cloro por DATASS (MVCS): [MEF, ficha técnica](https://mef.gob.pe/contenidos/presu_publ/migl/pi/FT_4_2.pdf);
  prototipo IoT en una JASS de Sinsicap: [Preprints](https://www.preprints.org/manuscript/202512.1924/v1)
- ASPEC, manipulación de balanzas en Lima y Callao (2025):
  [Infobae](https://www.infobae.com/peru/2025/04/03/aspec-advierte-sobre-la-manipulacion-de-balanzas-en-mercados-de-lima-y-callao-un-problema-ignorado-por-las-municipalidades/);
  sello QR de INACAL: [Andina](https://andina.pe/ingles/noticia-inacal-verifica-buen-funcionamiento-balanzas-mercados-jesus-maria-699148.aspx);
  básculas itinerantes de PROFECO:
  [El Universal](https://www.eluniversal.com.mx/cartera/semana-santa-2026-profeco-instala-basculas-itinerantes-para-garantizar-kilos-de-a-kilo-en-mercados-realiza-197-visitas-de-vigilancia/)
- Qali Warma / Wasi Mikuna 2025:
  [Infobae](https://www.infobae.com/peru/2025/05/25/ministra-leslie-urteaga-admite-fracaso-de-programas-qali-warma-y-wasi-mikuna-no-fue-suficiente/),
  [Gestión](https://gestion.pe/peru/qaliwarma-fiscalia-incauta-conservas-de-pollo-en-ayacucho-por-presentar-hongos-y-mal-olor-midis-gobierno-productos-en-mal-estado-noticia/),
  [Canal N](https://canaln.pe/actualidad/encuentran-conservas-hongo-hongos-programa-qali-warma-n478337)
- 80,3 M de niños con comida escolar en ALC (BID-PMA, 2022):
  [BID](https://publications.iadb.org/en/state-school-feeding-latin-america-and-caribbean-2022-executive-summary),
  [PMA](https://www.wfp.org/stories/wfp-school-meals-nourish-futures-latin-america-and-caribbean)
- Carteles e intervalos de reingreso (EPA WPS):
  [EPA](https://epa.gov/pesticide-worker-safety/notice-workers-about-pesticide-applications-and-pesticide-treated-areas)
- Actas de entrada y salida con co-firma (contra Acta Espejo):
  [Pendo Rental](https://apps.apple.com/app/id1170272824), [Tenant Trace](https://apps.apple.com/app/id6764883731),
  [ProofMi](https://apps.apple.com/app/proofmi/id6756241402), [DomuSpect](https://apps.apple.com/mu/app/domuspect/id1088582543)
- Competidores de las descartadas: [SupportLog](https://apps.apple.com/app/id6760437638),
  [OurFamilyWizard](https://www.ourfamilywizard.com/blog/track-child-support-payments),
  [Rockwell ScanESC](https://www.rockwellautomation.com/en-gb/capabilities/industrial-safety-solutions/scanesc-lockout-tagout-software.html),
  [Siemens Smartlox](https://www.siemens.com/en-us/products/smartlox-nyckel-digital-lockout-tagout/)
- Pendiente de verificar: Boedeker et al. 2020 (385 M de intoxicaciones por plaguicidas), cifra
  citada de memoria.
