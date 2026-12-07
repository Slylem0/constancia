# Ronda 1 de ideación — ángulo UX: una interacción nueva

Autor: diseñador UX/UI · 2026-12-07

Filtro que apliqué a cada idea: (a) la interacción principal dura menos de 10 segundos o no tiene
formulario; (b) el input es el mundo físico, la voz, la cámara o varias personas a la vez; (c) en
el video se entiende sin narración; (d) detrás hay una persona concreta con un problema que hoy se
resuelve mal.

Nota de costo común a todas: desde julio de 2025 las cuentas nuevas de AWS reciben créditos del
free tier en lugar de los antiguos "12 meses gratis" de Transcribe/Translate/Polly/Textract. Lo
"siempre gratis" (Lambda, DynamoDB, Cognito, AppSync con límites, EventBridge Scheduler, S3
limitado) cubre el núcleo; los servicios de IA (Bedrock, Transcribe, Translate) se pagan con
créditos y hay que acotarlos por diseño (límites por usuario, modelos pequeños como Nova Micro/Lite).

---

## 1. Estoy Bien — un toque en la nevera cada mañana

**Frase:** un imán con NFC/QR en la nevera de un adulto mayor que vive solo; tocarlo con el
teléfono cada mañana dice "estoy bien" a su familia, y si no lo toca, la app escala sola.

**Usuario y momento:** Marta, 78 años, viuda, vive sola en Valparaíso; su hija Carla vive en
Santiago. El momento de dolor es a las 10:40 de la mañana cuando Carla llama dos veces y Marta no
contesta: Carla no sabe si su madre está en la feria o en el suelo del baño. Del otro lado, Marta
odia "que la vigilen" y no va a aprender una app.

**Por qué no existe / por qué ahora:** existen botones de pánico (pagos, con central, requieren
que la persona caída lo apriete) y apps de check-in (requieren instalar, abrir, iniciar sesión).
Nadie usa un objeto que ya está en la rutina (la nevera, el desayuno) con una etiqueta NFC de
USD 0,30 que abre una URL firmada sin app ni login: hoy iPhone y Android leen NFC con URL de forma
nativa. El check-in se invierte: no es una alarma, es un ritual pasivo; la alarma es la *ausencia*.

**Categoría:** #daily-life-enhancement (alternativa: #social-good).

**Momento demo (20 s):** plano dividido. Izquierda: Marta acerca el teléfono al imán de la nevera
mientras pone la tetera; suena un "ding" y la pantalla muestra un sol grande: "Buenos días, Marta.
Ya le avisamos a Carla". Derecha, en el mismo segundo: en el teléfono de Carla en la oficina, un
círculo pasa de gris a verde con "Mamá, 8:12". Corte a "día 2": reloj avanza a las 11:00 sin
toque; el teléfono de Carla vibra "Mamá aún no da señales. ¿Llamamos a la vecina?", Carla toca
"Sí" y el teléfono de la vecina Rosa recibe el aviso.

**Servicios AWS y qué tienen de creativo:**
- Amplify Hosting + Cognito (solo la familia inicia sesión; la persona mayor nunca).
- AppSync + DynamoDB: el toque es una mutación con token firmado en la URL del tag; la familia
  recibe el cambio por suscripción en tiempo real.
- **EventBridge Scheduler como "detector de silencio"**: cada toque reprograma un schedule
  one-shot para la hora límite; si nadie lo cancela, dispara la Lambda de escalamiento. Usar un
  scheduler para modelar la *ausencia* de un evento es el uso creativo.
- Lambda + Web Push (VAPID, costo cero) y SES para la cadena de escalamiento (hija, vecina,
  hermano).
- Bedrock (opcional, Nova Micro): resumen semanal en lenguaje humano del patrón ("esta semana tu
  mamá se levantó 40 min más tarde que su promedio, 3 días seguidos") como señal temprana.

**MVP (4 semanas):**
1. Registro de "círculo de cuidado" y generación de tag (URL firmada + QR imprimible).
2. Página de toque sin login, con confirmación grande y accesible (texto 32 px, alto contraste).
3. Ventana horaria configurable y escalamiento en cadena con EventBridge Scheduler.
4. Panel familiar en tiempo real (estado de hoy + 14 días).
5. Modo "estoy de viaje" para pausar sin falsos positivos.

**Riesgos:**
- Impacto: falsas alarmas por olvido erosionan la confianza; mitigar con recordatorio suave a la
  propia persona antes de escalar.
- Técnico: Web Push en iOS exige PWA instalada; fallback a email/SES.
- Ya existe: apps tipo "Snug Safety" / check-in diario. La diferencia (objeto físico, cero app
  para la persona mayor, escalamiento a vecinos) hay que comunicarla bien.
- Responsabilidad: no es un dispositivo médico; dejarlo explícito.

**Autopuntuación:**
- Impacto 5: soledad en la vejez es masiva en LatAm y el producto es usable mañana por cualquiera.
- Ejecución Amplify 4: Gen 2 completo (auth, data, functions, suscripciones) + Scheduler como pieza
  no obvia; poca IA, pero no la necesita.
- Comunicación 5: el video se cuenta solo con dos pantallas y un reloj.
- Originalidad 4: el check-in existe; invertirlo en un ritual físico sin app es fresco.

---

## 2. Puente — subtítulos en tu idioma con solo escanear un QR en la sala

**Frase:** un QR pegado en el mostrador de un consultorio o en la pizarra de una reunión de
apoderados; cada persona que lo escanea ve lo que se dice en vivo, en su idioma, en su teléfono, y
puede responder hablando en el suyo.

**Usuario y momento:** Jean, padre haitiano en Santiago, en la reunión de apoderados del colegio
de su hija. La profesora habla 40 minutos en español rápido sobre una salida pedagógica y un
cobro. Jean entiende un 30 %, firma la autorización sin saber qué firmó. Mismo momento en el
CESFAM: la enfermera explica la dosis de un jarabe a una madre venezolana con un bebé y a un señor
aymara al lado, con una sola voz.

**Por qué no existe / por qué ahora:** el traductor de Google es 1:1 y se pasa de mano en mano;
los productos de traducción de sala (Wordly, Interprefy) son caros y para conferencias. Nadie
resolvió el caso "una sala pública, un QR, N idiomas, sin instalar nada" para escuelas y
consultorios. Ahora es posible: Transcribe streaming desde el navegador con credenciales
temporales de Cognito, Translate a criollo haitiano y portugués, y AppSync para repartir a N
teléfonos con latencia baja.

**Categoría:** #social-good.

**Momento demo (20 s):** la profesora habla al teléfono apoyado en la mesa: "La salida es el
jueves y cuesta cinco mil pesos". Cámara cenital sobre tres teléfonos de apoderados: en el mismo
instante aparecen las frases en kreyòl, portugués e inglés, palabra por palabra. Jean toca el
botón grande del micrófono y dice en kreyòl "¿Mi hija puede ir si no pago?"; en la pantalla de la
profesora aparece en español, destacado como "pregunta de Jean". Ella responde y la respuesta
vuelve a kreyòl. Al final, todos reciben un resumen con fechas y montos en su idioma.

**Servicios AWS y qué tienen de creativo:**
- Cognito identity pool con acceso de invitado: el QR crea una sesión anónima con permisos
  acotados solo a esa sala (sin cuentas para el público).
- Amazon Transcribe Streaming desde el navegador del orador.
- Amazon Translate por idioma suscrito, cacheado por frase en una Lambda (se traduce una vez por
  idioma, no por oyente).
- AppSync subscriptions filtradas por `roomId` + `lang`: el fan-out multilenguaje es la pieza
  técnica que luce.
- Bedrock (Nova Lite) para el resumen final con "lo que tienes que hacer" (fechas, montos, firmas).
- Polly opcional para leer en voz alta a quien no lee bien.

**MVP (4 semanas):**
1. Crear sala y QR (orador autenticado; oyentes anónimos).
2. Subtítulos en vivo en 4 idiomas (es, ht, pt, en).
3. Pregunta por voz del oyente traducida al orador.
4. Resumen de acciones al cerrar la sala, en el idioma de cada uno.
5. Vista "pantalla grande" para proyectar.

**Riesgos:**
- Técnico: latencia y calidad de Transcribe en salas con ruido; necesita micrófono cerca.
  Criollo haitiano no está en Transcribe como entrada: la pregunta de Jean requiere otra vía
  (texto o Bedrock/otro ASR) — riesgo real a validar en la semana 1.
- Costo: Transcribe se cobra por minuto; con créditos alcanza para demo y piloto, no para escala.
- Impacto: la traducción automática de temas médicos tiene riesgo; posicionarlo como apoyo, no
  como intérprete oficial.
- Ya existe: traducción en vivo en Teams/Meet (virtual, cuentas corporativas). El hueco es la sala
  física pública.

**Autopuntuación:**
- Impacto 5: migración en Chile, Perú, Colombia, México; escuela y salud son los puntos de quiebre.
- Ejecución Amplify 5: auth de invitado, streaming, fan-out por suscripción, IA; muy "Amplify".
- Comunicación 5: tres teléfonos iluminándose en tres idiomas es la imagen del video.
- Originalidad 4: la tecnología existe por separado; la forma (QR en la sala, N idiomas, sin app)
  es nueva para este público.

---

## 3. La Voz de las Cosas — pega un sticker y deja tu voz en el objeto

**Frase:** stickers QR/NFC que pegas en los objetos de tu casa (el calefón, la máquina de coser de
la abuela, la llave de paso, el árbol que plantó tu papá) para dejar grabado, con tu voz, cómo se
usa o qué historia tiene; quien lo escanee después te escucha a ti.

**Usuario y momento:** dos momentos del mismo hogar. Práctico: el día que muere o se va el que
"sabía cómo funciona todo" y el calefón se apaga en julio; nadie sabe purgarlo. Emocional: Lucía,
40 años, quiere que su hijo sepa por qué la mesa del comedor tiene una quemadura (la hizo su
abuelo en 1987). Hoy eso vive en la cabeza de una persona y muere con ella.

**Por qué no existe / por qué ahora:** existen apps de memorias familiares (StoryWorth, grabar
entrevistas) y etiquetas QR de inventario, pero la memoria no está anclada al objeto, que es
justamente donde uno la necesita. NFC/QR nativo en cualquier teléfono + grabación de audio en el
navegador + transcripción y búsqueda con IA hacen que "preguntarle a la casa" sea viable hoy.

**Categoría:** #personal-expression (alternativa: #daily-life-enhancement).

**Momento demo (20 s):** primer plano de una mano que acerca el teléfono a un sticker en una vieja
máquina Singer. La pantalla se vuelve sepia, aparece la foto de la abuela y suena su voz: "A esta
máquina hay que darle dos vueltas a la rueda antes de pisar, si no se traba". Corte: el nieto, en
la cocina, pregunta en voz alta a la app "¿dónde está la llave del gas?" y la app responde con la
voz grabada del papá y una foto del sticker pegado detrás del mueble.

**Servicios AWS y qué tienen de creativo:**
- S3 (audio y fotos) con URLs prefirmadas; Amplify Storage.
- AppSync + DynamoDB: objetos, stickers y "casas" compartidas con permisos por grupo de Cognito.
- Transcribe batch para convertir cada nota de voz en texto buscable.
- Bedrock (Nova Lite) con Amplify AI Kit para "pregúntale a la casa": la respuesta no es un texto
  generado, es *la voz original* de quien la grabó (la IA solo elige qué grabación reproducir). Ese
  giro evita el cliché de RAG y conserva lo humano.
- Lambda que genera hojas de stickers imprimibles (PDF) con QR únicos.

**MVP (4 semanas):**
1. Crear "casa" e invitar familia.
2. Generar hoja de stickers imprimible y vincular sticker → objeto en el primer escaneo.
3. Grabar/escuchar notas de voz con foto en el objeto.
4. "Pregúntale a la casa" por voz que devuelve la grabación correcta.
5. Línea de tiempo del objeto (varias voces a lo largo de los años).

**Riesgos:**
- Impacto: uso esporádico; el valor aparece años después. Mitigar con el caso práctico (calefón,
  medidor, wifi) que da valor el primer día.
- Técnico: transcripción de audio casero con ruido; la búsqueda debe tolerar errores.
- Privacidad: un QR pegado a la vista es público; las notas requieren pertenecer a la casa (o un
  modo "público" explícito para objetos donados).
- Ya existe: memorias familiares sí; anclada al objeto físico y respondida con la voz original,
  no lo encontré.

**Autopuntuación:**
- Impacto 4: universal y emotivo, pero menos urgente que una caída o una reunión mal entendida.
- Ejecución Amplify 4: storage, data, auth por grupos, AI Kit con un uso no obvio.
- Comunicación 5: una voz de abuela saliendo de una máquina de coser gana cualquier video.
- Originalidad 5: el objeto como interfaz de la memoria es la idea más fresca de esta lista.

---

## 4. Relevo — el cuaderno de cuidados vive en el pastillero

**Frase:** un QR en el pastillero o en la cabecera de la cama del familiar enfermo; quien termina
su turno lo escanea y dice en voz alta cómo fue; quien llega lo escanea y escucha/lee el traspaso
en 15 segundos.

**Usuario y momento:** tres hermanos que se turnan para cuidar al papá con demencia. El momento de
dolor es el cambio de turno del domingo a las 20:00: "¿le diste la de las 18?", "¿comió?", "¿hizo
caca?". Hoy se resuelve con un grupo de WhatsApp de 400 mensajes donde nada se encuentra, o con
una libreta que nadie lee.

**Por qué no existe / por qué ahora:** las apps de cuidado (Lotsa Helping Hands, CaringBridge)
son calendarios y formularios; nadie llena formularios con una mano sosteniendo al papá. Voz a
texto + extracción estructurada con un LLM pequeño permiten que hablar 20 segundos produzca un
registro con medicamento, hora, comida y alertas.

**Categoría:** #daily-life-enhancement.

**Momento demo (20 s):** Ana, con una bandeja en una mano, acerca el teléfono al pastillero y
dice: "Le di la losartán a las seis, comió la mitad, estuvo confundido en la tarde, preguntó por
mamá". La pantalla convierte la frase en tarjetas: pastilla con check y hora, plato a la mitad,
nube de "confusión" en ámbar. Corte: Pedro llega, escanea, y la pantalla le muestra solo lo que
importa ahora: "Próxima: metformina 22:00. Ojo: tarde confusa (3.ª vez esta semana)".

**Servicios AWS y qué tienen de creativo:**
- Transcribe (o dictado del navegador para ahorrar costo) + Bedrock con salida estructurada
  (Amplify AI Kit `generation` route con esquema tipado) para convertir voz en eventos de cuidado.
- AppSync + DynamoDB con suscripciones: los hermanos ven el traspaso en vivo.
- EventBridge Scheduler para recordatorios de dosis atados al último registro real, no al plan.
- Cognito con grupos por "paciente".

**MVP (4 semanas):**
1. Paciente, círculo de cuidadores y plan de medicamentos.
2. QR del pastillero que abre directo la grabación.
3. Voz → tarjetas estructuradas (medicamento, comida, ánimo, incidente), editables.
4. Vista "llego al turno" con próxima dosis y alertas.
5. Patrones semanales simples.

**Riesgos:**
- Impacto/seguridad: un error de extracción en un medicamento es grave; confirmación visual
  obligatoria antes de guardar.
- Solapa con la idea 3 (mismo mecanismo QR + voz); conviene elegir una de las dos.
- Ya existe: registros de cuidado existen; el input de voz anclado al objeto es la diferencia, y
  es más incremental que disruptiva.

**Autopuntuación:**
- Impacto 5: cuidado familiar no remunerado es enorme en LatAm y está mal servido.
- Ejecución Amplify 4: AI Kit con salida estructurada es un buen uso; resto estándar.
- Comunicación 4: claro, pero menos espectacular que 1-3.
- Originalidad 3: la forma es nueva; la categoría de producto no.

---

## 5. Lupa de Trámites — apunta la cámara a un formulario de papel y te guía casilla por casilla

**Frase:** la persona apunta el teléfono a un formulario impreso (municipalidad, banco, colegio);
la app resalta cada casilla en pantalla y le explica en voz alta, en lenguaje simple, qué escribir
ahí, con un ejemplo.

**Usuario y momento:** don Raúl, 70 años, primaria incompleta, frente al mostrador del registro
civil con un formulario de 3 páginas y una fila detrás. O una migrante que entiende español
hablado pero no "fórmulas" burocráticas. El momento es el de la lapicera suspendida sobre una
casilla que dice "Domicilio legal (indique comuna según CUT)".

**Por qué no existe / por qué ahora:** Google Lens traduce, pero no explica *qué hacer*. Textract
con análisis de formularios devuelve pares clave-valor con coordenadas, lo que permite dibujar
encima del papel; un LLM pequeño traduce la jerga a lenguaje simple; Polly lo lee en voz.

**Categoría:** #social-good.

**Momento demo (20 s):** cámara del teléfono sobre un formulario real. Las casillas se iluminan
una a una en turquesa; la app dice: "Aquí va su número de carnet, el que está debajo de la foto".
El usuario toca la casilla "CUT" y escucha: "Es el código de su comuna. Para Maipú es 13119. Ya lo
dejé copiado". Al final, la app muestra la hoja con un check en cada casilla completada.

**Servicios AWS y qué tienen de creativo:**
- Textract AnalyzeDocument (FORMS) para detectar campos y sus coordenadas; superposición en el
  navegador sobre la foto.
- Bedrock (Nova Lite) para explicación en lenguaje claro y ejemplos contextualizados.
- Polly para voz; S3 temporal con expiración (las fotos se borran a las 24 h por privacidad).
- Lambda orquestando; DynamoDB como caché de "formularios conocidos" (el mismo formulario
  municipal se explica una vez y se reutiliza para todos: costo marginal casi cero).

**MVP (4 semanas):**
1. Foto del formulario y detección de campos.
2. Superposición de casillas tocables sobre la imagen.
3. Explicación por voz y texto de cada campo.
4. Caché por formulario reconocido.
5. Borrado automático de imágenes.

**Riesgos:**
- Técnico: AR en vivo sobre video es caro de hacer bien; el MVP usa foto fija (menos "wow").
- Textract en formularios arrugados y mal impresos falla.
- Impacto: los trámites migran a digital; aunque en LatAm el papel sigue vivo en municipios.
- Ya existe: apps de accesibilidad (Seeing AI, Be My Eyes) leen texto, no guían formularios.

**Autopuntuación:**
- Impacto 4: real para baja alfabetización y adultos mayores; nicho de uso puntual.
- Ejecución Amplify 4: Textract + Bedrock + Polly bien integrados con caché inteligente.
- Comunicación 4: visual y claro, pero la foto fija resta.
- Originalidad 4: combinación nueva; riesgo de leerse como "wrapper de Textract".

---

## 6. Pulso — la clase te dice dónde se perdió, sin levantar la mano

**Frase:** en una clase o charla, cada estudiante deja el teléfono sobre la mesa; girarlo boca
abajo significa "me perdí", y el profesor ve en vivo una línea de confusión sincronizada con su
diapositiva actual.

**Usuario y momento:** profesora de un preuniversitario con 60 alumnos. El momento: explica
logaritmos, pregunta "¿se entiende?", nadie levanta la mano por vergüenza, y en la prueba el 70 %
falla justo ahí.

**Por qué no existe / por qué ahora:** Mentimeter y Kahoot preguntan activamente y requieren
tocar opciones; el gesto pasivo (girar el teléfono, como en "voltear la carta") con la API de
orientación del navegador es anónimo, físico y no interrumpe. AppSync permite agregar decenas de
señales en vivo sin servidor propio.

**Categoría:** #workplace-efficiency (educación y formación interna).

**Momento demo (20 s):** cenital de 8 teléfonos sobre pupitres. La profesora pasa a la
diapositiva 7; tres alumnos dan vuelta su teléfono. En la laptop de ella, una onda roja sube sobre
la miniatura de la diapositiva 7. Ella dice "vuelvo a esto" y, al terminar la clase, la app le
muestra: "Pico de confusión en la diapositiva 7 (38 %). Sugerencia: un ejemplo con números
enteros antes de la fórmula".

**Servicios AWS y qué tienen de creativo:**
- AppSync suscripciones + agregación en Lambda por ventana de 10 s; DynamoDB con TTL.
- Cognito invitado por QR de sala.
- Bedrock para la sugerencia post-clase a partir de la diapositiva (texto extraído) y la curva.
- S3 para subir el PDF de diapositivas.

**MVP (4 semanas):**
1. Crear sesión con PDF de diapositivas y QR.
2. Gesto de volteo (DeviceOrientation) con fallback de botón.
3. Curva de confusión en vivo sobre la diapositiva actual.
4. Informe post-clase con sugerencias.

**Riesgos:**
- Técnico: DeviceOrientation en iOS requiere permiso explícito con gesto del usuario; fricción.
- Impacto: los alumnos podrían usarlo en broma; el anonimato lo hace ruidoso.
- Ya existe: herramientas de "confusion meter" existen en edtech; el gesto físico es el
  diferencial, y es frágil.

**Autopuntuación:**
- Impacto 3: útil pero incremental.
- Ejecución Amplify 4: tiempo real con agregación es buen showcase.
- Comunicación 4: los teléfonos volteándose se ven bien.
- Originalidad 3: el gesto es nuevo; la categoría no.

---

## 7. Sobremesa — el libro de voces de una persona, grabado por toda la sala

**Frase:** en un cumpleaños de 80, una despedida o un velorio, una tarjeta con QR en cada mesa
invita a los invitados a grabar 30 segundos sobre el homenajeado; las frases aparecen en vivo
proyectadas en la pared, y la familia recibe después un "disco" de voces ordenado por historias.

**Usuario y momento:** la familia de don Héctor en su velorio. Llegan 150 personas que cuentan
anécdotas que la familia nunca escuchó; se dicen en el pasillo y se pierden. El libro de firmas
solo junta nombres. En un cumpleaños de 80, el mismo problema con más alegría.

**Por qué no existe / por qué ahora:** existen "audio guestbooks" (teléfonos antiguos alquilados
para bodas, caros y de un solo uso); no existe la versión colectiva en vivo con QR y sin hardware,
ni el armado posterior por temas. Transcripción + agrupación semántica con un LLM permiten
convertir 150 audios sueltos en capítulos ("su humor", "el taller", "cómo ayudaba a los vecinos").

**Categoría:** #personal-expression.

**Momento demo (20 s):** proyección en la pared de un salón: el retrato de Héctor se va formando
con frases cortas que aparecen al ritmo en que la gente graba ("me prestó plata sin preguntar",
"silbaba tangos arreglando bicicletas"). Corte a la semana siguiente: la nieta abre en su teléfono
el capítulo "El taller" y suenan cuatro voces distintas, una tras otra.

**Servicios AWS y qué tienen de creativo:**
- Amplify Storage (S3) para audios desde el navegador de invitados anónimos (Cognito invitado).
- Transcribe batch + Bedrock para frases destacadas y capítulos.
- AppSync suscripciones para el mural en vivo.
- Lambda que monta el "disco" (lista ordenada) y una página pública con link privado.

**MVP (4 semanas):**
1. Crear evento + tarjetas QR imprimibles.
2. Grabar 30 s sin cuenta.
3. Mural en vivo para proyectar (frases destacadas con moderación de la familia).
4. "Disco" final agrupado por capítulos.

**Riesgos:**
- Impacto: uso en momentos sensibles; diseño y tono deben ser impecables (moderación antes de
  proyectar, nada aparece sin aprobación en un velorio).
- Ya existe: audio guestbooks para bodas; el diferencial (colectivo, en vivo, curado) es real
  pero comunicable con cuidado.
- Costo: 150 audios por evento en Transcribe; ok con créditos.

**Autopuntuación:**
- Impacto 3: emocionalmente alto, frecuencia baja por usuario.
- Ejecución Amplify 4: invitados anónimos + storage + IA + tiempo real.
- Comunicación 5: el retrato formándose en la pared es muy filmable.
- Originalidad 4: se acerca a productos de bodas, pero el armado por capítulos es nuevo.

---

## 8. Poste — reporta una falla de la ciudad en un toque, porque el objeto ya sabe dónde está

**Frase:** stickers QR numerados en luminarias, paraderos y contenedores; el vecino escanea y
toca un solo botón ("no funciona"); el municipio ve un mapa de fallas confirmadas por varios
vecinos, sin formularios ni GPS.

**Usuario y momento:** la vecina que pasa todas las noches por la misma esquina oscura y nunca
reporta porque el portal municipal pide RUT, dirección, foto y categoría. El momento: los 5
segundos esperando la micro bajo la luminaria apagada.

**Por qué no existe / por qué ahora:** FixMyStreet y apps municipales piden formularios; algunas
ciudades pintan códigos en los postes con un teléfono. El objeto con identidad propia elimina la
geolocalización y la categoría: el sticker *es* el formulario. Agrupación de reportes repetidos
con DynamoDB y priorización con IA son baratas.

**Categoría:** #social-good (alternativa: #commercial-potential como SaaS municipal).

**Momento demo (20 s):** tres vecinos distintos escanean el mismo poste a distintas horas, un
toque cada uno. En el panel municipal, el punto del poste pasa de amarillo a rojo ("3
confirmaciones, 2 días"); el técnico lo marca reparado y los tres vecinos reciben "Arreglado,
gracias por avisar".

**Servicios AWS:** AppSync + DynamoDB (conteo y deduplicación), Lambda, Amazon Location para el
mapa, Web Push para el cierre del ciclo, Bedrock para priorizar.

**MVP:** generación de stickers por lote, reporte de un toque, panel con mapa, notificación de
cierre.

**Riesgos:** depende de que un municipio pegue stickers (no demostrable de verdad en 4 semanas);
vandalismo de stickers; ya existen sistemas de reporte urbano.

**Autopuntuación:**
- Impacto 3: real, pero requiere adopción institucional.
- Ejecución Amplify 3: CRUD con mapa; poco diferencial técnico.
- Comunicación 4: el ciclo cerrado se entiende rápido.
- Originalidad 2: la idea del QR en el poste ya circula.

---

## Top 3 argumentado

1. **Estoy Bien (idea 1).** La mejor relación impacto/riesgo: el problema (padres mayores solos)
   lo entiende cualquier jurado en una frase, la interacción es literalmente un toque, y el uso de
   EventBridge Scheduler para detectar la *ausencia* de un evento es un detalle técnico original
   que un juez de AWS va a notar. Construible con holgura en 4 semanas y casi sin costo de IA, lo
   que deja tiempo para pulir diseño, accesibilidad y video.
2. **Puente (idea 2).** El "wow" más fuerte del lote (tres teléfonos iluminándose en tres
   idiomas) y el mejor showcase técnico de Amplify (auth de invitado, streaming, fan-out por
   suscripción, IA). Pierde frente a la 1 por riesgo: latencia, ruido de sala, criollo haitiano no
   soportado como entrada en Transcribe y costo por minuto. Si la semana 1 valida la latencia,
   podría ser la ganadora en #social-good.
3. **La Voz de las Cosas (idea 3).** La más original y la mejor para #personal-expression, una
   categoría probablemente menos competida en serio. La decisión de responder con la voz original
   en lugar de texto generado la saca del cliché de RAG. Su debilidad es que el impacto es menos
   urgente; el caso práctico (calefón, llave de paso) lo compensa.

Observación de diseño: 1, 3 y 4 comparten el mismo patrón de interacción (objeto físico con
identidad → URL sin login → una acción). Si el equipo quiere, ese patrón puede ser la identidad
de producto ("la casa como interfaz") y elegir un solo caso de uso para el MVP.

## La que descartaría

**Poste (idea 8).** Su valor depende de que un municipio pegue stickers en la calle, algo que no
podemos demostrar de verdad en 4 semanas; técnicamente es un CRUD con mapa y la idea del QR en el
poste ya circula. Saca la puntuación más baja en originalidad y ejecución, justo dos de los
cuatro criterios.
