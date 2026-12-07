# Ronda 1 de ideación · Capacidad técnica nueva

Las ocho propuestas son hipótesis de producto. Los precedentes sirven para delimitar qué habría que demostrar como original. Cada demo culmina en una acción que el usuario puede confirmar.

**Alcance común.** Una sede, un catálogo o un grupo piloto por idea. Amplify Hosting publica la app y un recorrido interactivo con datos de muestra identificados como tales. Amplify Gen 2 define el backend de cada MVP. Cognito controla las escrituras y separa los equipos. AppSync y DynamoDB guardan el estado operativo. Para las ideas visuales compatibles, la generación estructurada va por Amplify AI Kit con el modelo disponible que pase la prueba de dos imágenes. Las llamadas especializadas a Bedrock van desde Lambda.

**Supuesto de costo.** USD 0 de desembolso durante la entrega y el juicio, condicionado a las cuotas y créditos vigentes de la cuenta. Bedrock se cobra por uso. Antes de elegir una idea que lo use, comprobar acceso al modelo en la región y saldo hasta el fin del juicio. Para estimar el piloto, fijar 100 análisis generativos al mes por app, con imágenes de hasta 512 px y respuestas cortas. La búsqueda vectorial y la voz tienen sus propios límites. Un piloto de Paso de Hoy con 100 revisiones mensuales queda por debajo de la cuota publicada de Scheduler, si la cuenta tiene margen disponible. El backend controla el cupo antes de llamar al modelo, incluidas las repeticiones. Los visitantes anónimos usan ejemplos precalculados y la inferencia en vivo queda para cuentas de piloto. Medir también compilaciones, transferencia, almacenamiento y operaciones de AppSync. [AWS Free Tier](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html) · [Precios de Amplify](https://aws.amazon.com/amplify/pricing/) · [Modelos de Amplify AI Kit](https://docs.amplify.aws/react/ai/concepts/models/) · [Precios de Bedrock](https://aws.amazon.com/bedrock/pricing/) · [Precios de EventBridge Scheduler](https://aws.amazon.com/eventbridge/pricing/)

## 1. Cajón Común · El repuesto ya está en algún cajón

**Usuario y momento.** A una voluntaria de un taller comunitario de Bogotá le llega una mochila con el cursor roto. Le quedan diez minutos y hay tres cajas de cursores donados sin referencia comercial.

**Por qué ahora.** Nova Multimodal Embeddings (octubre de 2025) permite indexar las piezas con una foto y encontrar candidatas desde un recorte de la cremallera. Lens ya encuentra productos parecidos y datos de compra. Aquí la búsqueda termina en un cajón, con existencias compartidas y una medida que la voluntaria debe cotejar. [Nova Multimodal Embeddings](https://aws.amazon.com/blogs/aws/amazon-nova-multimodal-embeddings-now-available-in-amazon-bedrock/) · [Google Lens](https://blog.google/products-and-platforms/products/shopping/visual-search-lens-shopping/)

**Categoría.** `#social-good`

**Demo, 20 segundos.** 0–5 s, la cámara enfoca el cierre roto. 5–12 s, aparecen tres fotos y el cajón B2. 12–20 s, la voluntaria coteja la medida con una regla, reserva el cursor y otra mesa ve bajar el stock.

**AWS.** Amplify Storage guarda las fotos. Una Lambda de Gen 2 invoca Bedrock, compara vectores de hasta 50 fichas guardadas en DynamoDB y devuelve tres candidatas. Una escritura condicional evita que dos mesas se queden con la misma unidad. Cupo de 50 altas y 100 búsquedas al mes, cacheando los vectores del catálogo.

**MVP.** Alta de pieza con foto, medida y cajón · búsqueda por foto · cotejo manual y reserva · tablero de existencias por mesa.

**Riesgos.** Cierres visualmente idénticos pueden diferir en perfil o tamaño. El inventario pierde valor si los cajones dejan de actualizarse. Un taller con piezas ya catalogadas obtiene menos beneficio frente a un buscador por referencia. Probar diez cierres distintos de los usados para ajustar el flujo y medir si una pieza compatible aparece entre las tres primeras.

- Impacto 4/5. Puede recuperar reparaciones abandonadas por tiempo de búsqueda.
- Amplify 5/5. Storage, funciones, datos y concurrencia sostienen una sola operación.
- Comunicación 5/5. La pieza sale del cajón que acaba de señalar la app.
- Originalidad 4/5. Combina similitud visual con disponibilidad física y cotejo en banco.

## 2. Último Atril · La foto de referencia encuentra la utilería que falta

**Usuario y momento.** La regidora de un teatro barrial recibe a un voluntario nuevo. A cinco minutos de abrir el telón, este debe preparar una mesa de utilería desde una foto del ensayo.

**Por qué ahora.** Una ruta de visión compara dos fotos y propone una lista de diferencias por zona, con etiquetas definidas por la regidora. Nova 2 Lite, lanzado en diciembre de 2025, admite imágenes. Ya existen fotos, listas de preparación y herramientas de comparación visual como OpenSpace. El hueco es cerrar el relevo con confirmaciones por objeto en equipos que solo tienen teléfonos. [Ficha de Nova 2 Lite](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-2-lite.html) · [Manual de Emerson](https://websites.emerson.edu/emerson-stage-production/wp-content/uploads/sites/8/2014/07/SM-Handbook-2013_final.pdf) · [OpenSpace Capture](https://www.openspace.ai/products/capture/)

**Categoría.** `#workplace-efficiency`

**Demo, 20 segundos.** 0–6 s, se fotografía la mesa. 6–13 s, la app marca «zona izquierda: falta el sobre azul». 13–20 s, el voluntario coloca el sobre y confirma. En otro móvil, la regidora ve la mesa lista.

**AWS.** S3 guarda referencias versionadas por función. Amplify AI Kit devuelve diferencias estructuradas contra tres zonas numeradas. AppSync transmite la confirmación humana a regiduría.

**MVP.** Referencia para una mesa y hasta seis objetos · captura con guía de encuadre · sugerencias por zona · confirmación por objeto y vista de regiduría.

**Riesgos.** La iluminación y los objetos parcialmente ocultos provocan alertas erróneas. Si revisar sugerencias demora más que leer la lista, la regidora volverá al papel. Comparar ambos métodos con un voluntario que desconozca el montaje.

- Impacto 4/5. Reduce el trabajo de un relevo con pocos minutos de margen.
- Amplify 5/5. Visión, permisos, archivos versionados y suscripciones intervienen en el relevo.
- Comunicación 5/5. Falta un objeto físico y su reposición cambia el estado en dos móviles.
- Originalidad 4/5. Convierte una foto habitual de utilería en una revisión de escena compartida.

## 3. Paso de Hoy · Una barrera con hora de revisión y evidencia en ambos sentidos

**Usuario y momento.** Una persona usuaria de silla de ruedas va al centro cultural de su barrio y necesita saber si el vado de la entrada sigue bloqueado por el montaje de una feria de esa mañana.

**Por qué ahora.** Un modelo visual reciente puede usar las fotos de referencia y del momento para proponer qué cambió en ese vado. Un responsable del recinto confirma el estado. Project Sidewalk ya admite barreras temporales. La hipótesis distinta es un ciclo completo de aviso, revisión programada y reapertura con una segunda evidencia en un solo recinto. [Project Sidewalk](https://makeabilitylab.cs.washington.edu/media/publications/Li_INeverRealizedSidewalksWereABigDealACaseStudyOfACommunityDrivenSidewalkAuditUsingProjectSidewalk_CHI2024.pdf) · [Nova 2 Lite](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-2-lite.html)

**Categoría.** `#social-good`

**Demo, 20 segundos.** 0–6 s, un encargado fotografía una valla en el vado. 6–13 s, confirma el aviso y en otro teléfono aparece la entrada alternativa verificada por el recinto. 13–20 s, el tablero recibe la segunda foto y vuelve a publicar la entrada original tras la confirmación.

**AWS.** Amplify Storage guarda recortes del vado y AI Kit propone el cambio. EventBridge Scheduler despierta una Lambda al vencer la revisión. AppSync publica el estado vigente, que pasa a «sin confirmar» si nadie revisa. Usar un plano propio de dos accesos para el MVP.

**MVP.** Plano con dos accesos · aviso fotográfico con revisión humana · revisión programada y estado caducado · publicación o reapertura confirmada.

**Riesgos.** Una foto no demuestra que todo el paso sea accesible. Un recinto sin responsable de turno acumulará avisos caducados. Hay solapamiento con mapas comunitarios y avisos de incidencias. Medir el tiempo entre el aviso del encargado y el cambio visible para el visitante.

- Impacto 5/5. Evita un desvío o un viaje perdido cuando hay evidencia vigente.
- Amplify 5/5. Integra fotos, estado en vivo y un cambio programado que afecta la interfaz.
- Comunicación 5/5. La misma entrada cambia en dos teléfonos ante una barrera visible.
- Originalidad 4/5. La fecha de revisión modifica la confianza pública y exige evidencia para reabrir.

## 4. Sello a Tiempo · Del cartel del día a un acuerdo de recogida

**Usuario y momento.** El encargado de una panadería de barrio cambia el horario de una tanda y escribe «recoger 17:30–18:00» sobre el cartel. Una clienta que ya reservó sigue viendo la hora anterior.

**Por qué ahora.** La comparación multimodal de dos versiones del cartel puede proponer qué cambió, aun cuando la hora esté tachada y corregida a mano. Ya existen OCR de carteles y tiendas con franjas de recogida. La diferencia es reconciliar las reservas afectadas usando la foto que el panadero ya toma para anunciar el cambio. [Google Lens en Chrome](https://www.google.com/chrome/features/google-lens/) · [Nova 2 Lite](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-2-lite.html)

**Categoría.** `#commercial-potential`

**Demo, 20 segundos.** 0–6 s, se fotografía la hora corregida. 6–13 s, el encargado valida la lectura y ve dos reservas afectadas. 13–20 s, una clienta acepta la nueva franja y el tablero actualiza la capacidad.

**AWS.** S3 conserva la versión del cartel. AI Kit genera un cambio de hora editable. AppSync publica la nueva versión a los clientes afectados. Una escritura condicional en DynamoDB adjudica el último cupo de una franja.

**MVP.** Un producto y dos franjas · extracción y confirmación de la hora · reservas con capacidad limitada · aceptar o liberar una reserva tras el cambio.

**Riesgos.** El OCR puede confundir horas manuscritas. Alguien puede enterarse tarde si no vuelve a abrir su reserva. Un comercio con punto de venta integrado ya puede resolver parte del flujo. Comparar tiempo y errores frente a editar la franja con un selector, que también sirve de respaldo.

- Impacto 3/5. Reduce recogidas fallidas en comercios que venden por tandas.
- Amplify 5/5. La actualización, la concurrencia y el acceso privado forman parte del resultado.
- Comunicación 4/5. El cambio manuscrito se convierte en una decisión de cliente visible.
- Originalidad 3/5. La reconciliación aporta más novedad que capturar el cartel.

## 5. Patio a Compás · Un patrón de golpes que se enseña por enlace

**Usuario y momento.** Una tallerista de percusión en Cali quiere que su grupo practique el patrón del ensayo en casa. Su audio de WhatsApp muestra cómo suena, pero el alumno necesita descubrir en qué golpe se adelanta.

**Por qué ahora.** Web Audio captura la señal y un modelo pequeño en ONNX con WebGPU clasifica dos timbres localmente a partir de ejemplos de la sesión. La disponibilidad de WebGPU se amplió en 2025. Ableton Note ya captura ideas y corrige tiempos. Aquí se comparte un ejercicio que compara cada intento con el pulso real de la tallerista, incluidas sus variaciones. [WebGPU en navegadores](https://web.dev/blog/webgpu-supported-major-browsers) · [Ableton Note](https://www.ableton.com/en/note/)

**Categoría.** `#personal-expression`

**Demo, 20 segundos.** 0–6 s, la tallerista toca cuatro golpes en mesa y palma. 6–13 s, el alumno abre el enlace, los repite y ve qué golpe adelantó. 13–20 s, lo corrige y ambas líneas de tiempo coinciden.

**AWS.** Amplify Data guarda la plantilla de tiempos y timbres, con acceso de grupo vía Cognito. Storage conserva un clip de referencia autorizado. La ejecución local evita transferir los intentos de los alumnos e incurre en cero llamadas IA por práctica.

**MVP.** Captura de cuatro u ocho golpes · enlace de práctica de grupo · comparación de ataques y timbre para dos sonidos · reproducción alternada del ejemplo y del intento local.

**Riesgos.** Ruido, ganancia automática y dispositivos lentos pueden distorsionar la evaluación. Limitar a voz ausente y una persona por toma, con detección temporal simple cuando falte WebGPU. Hay herramientas de educación musical que podrían ofrecer una medición equivalente. Probar con dos micrófonos y distinguir un adelanto intencional de 150 ms.

- Impacto 4/5. Da retroalimentación durante la práctica entre ensayos.
- Amplify 3/5. Comparte y protege ejercicios que se procesan principalmente en el navegador.
- Comunicación 5/5. Un error de ritmo se oye, se ve y se corrige en segundos.
- Originalidad 4/5. Usa el gesto grabado del docente como referencia transferible.

## 6. Prueba de Mesa · La imprenta y el cliente aprueban el mismo pliegue

**Usuario y momento.** Una operaria de una imprenta rápida termina la primera prueba de una etiqueta envolvente. El cliente aprobó un PDF plano y aún debe verificar qué texto termina junto a la unión.

**Por qué ahora.** La visión multimodal puede sugerir dónde reaparecen dos textos marcados al pasar del arte plano a fotos del envase real. Los generadores de mockups ya predicen la apariencia en productos de catálogo. Aquí la primera unidad fabricada es la evidencia que viaja al cliente, incluido un caso dudoso para revisión manual. [Printful Design Maker](https://www.printful.com/design-maker) · [Nova 2 Lite](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-2-lite.html)

**Categoría.** `#commercial-potential`

**Demo, 20 segundos.** 0–6 s, se muestra el arte y se gira el envase de prueba. 6–13 s, la app propone que el teléfono de contacto cae en la unión. 13–20 s, el cliente marca ese recorte para corregir y se congela la versión observada.

**AWS.** S3 conserva arte y evidencias de una revisión. AI Kit genera observaciones por vista. AppSync y DynamoDB vinculan cada aprobación o devolución a la versión exacta que se mostró.

**MVP.** Una etiqueta y dos vistas guiadas · selección de dos textos a verificar · comparación con recortes y corrección manual · aprobación o devolución con versión.

**Riesgos.** Reflejos y bordes curvos degradan la lectura. La aprobación debe tener significado para la imprenta y autoridad clara. El flujo de pruebas digitales ya existe. Validar con una operaria si la foto comentada evita una repetición o una llamada.

- Impacto 4/5. Puede detener una tirada antes de repetir una prueba mal interpretada.
- Amplify 4/5. Cada decisión tiene arte, fotos y versión consultable por ambas partes.
- Comunicación 5/5. El giro del envase revela un defecto que el PDF oculta.
- Originalidad 4/5. Usa el objeto fabricado para comprobar una decisión de diseño plana.

## 7. Turno Espejo · Una entrega oral que pide confirmar la cifra antes de circular

**Usuario y momento.** En una cooperativa de escenografía, la encargada de salida entrega trabajo a una colega lusohablante. Le dicta «dos paneles para hoy, doce para el jueves» antes de irse.

**Por qué ahora.** Nova 2 Sonic, disponible desde diciembre de 2025, ofrece voz bidireccional con español y portugués, ajuste de pausas y llamadas a herramientas. Ya existe traducción hablada. El flujo propone una tarjeta bilingüe editable y pide confirmar en voz la cifra que la receptora entendió antes de publicar. [Nova 2 Sonic](https://aws.amazon.com/about-aws/whats-new/2025/12/amazon-nova-2-sonic-real-time-conversational-ai/) · [Traducción en vivo de Google](https://glasses.google/)

**Categoría.** `#workplace-efficiency`

**Demo, 20 segundos.** 0–6 s, se dicta el encargo. 6–13 s, la segunda persona dice «duas» para el jueves y la tarjeta marca la discrepancia. 13–20 s, la corrige a doce, ambos confirman y aparece la orden común.

**AWS.** Cognito autoriza las dos cuentas. El navegador envía a una Lambda un clip por turno. La Lambda abre un stream bidireccional breve a Bedrock Nova 2 Sonic, envía el audio en fragmentos y recibe mediante una llamada a herramienta los campos propuestos. La persona puede corregirlos en la pantalla. AppSync publica solo después de las dos confirmaciones. Tope de 40 intercambios de dos turnos cortos al mes.

**MVP.** Dos roles · grabación por turnos y tarjeta de cantidad, objeto y fecha · comparación determinista de campos · doble confirmación y registro compartido.

**Riesgos.** La ruta por clips requiere probar primero formatos, latencia y cierre del stream con el modelo. Una tarjeta manual permite terminar el relevo si falla la voz. El modelo puede oír mal un número, así que ambos revisan el valor antes de firmarlo. Comparar con una nota bilingüe editable para comprobar si la voz ahorra tiempo.

- Impacto 4/5. Una cifra mal entendida puede costar un turno de trabajo.
- Amplify 3/5. El estado compartido está en Gen 2 y la voz requiere integración especial.
- Comunicación 4/5. Se entiende la discrepancia si ambos números aparecen subtitulados.
- Originalidad 4/5. El dato operativo se verifica entre personas en dos idiomas.

## 8. Timbre Prestado · La señal de una sala aparece en la pantalla de otra

**Usuario y momento.** Una integrante sorda de un colectivo audiovisual espera en el vestuario. La campanilla que indica que puede entrar a grabar suena únicamente en la sala técnica.

**Por qué ahora.** Con Web Audio y un modelo pequeño de audio en navegador, el equipo calibra la señal en el portátil de la sala y publica solo eventos, sin transmitir el micrófono. WebGPU amplía las opciones de ejecución en equipos compatibles. iPhone ya reconoce sonidos personalizados. El producto tendría que diferenciarse por relé entre salas, señal física existente y confirmación del destinatario. [WebGPU en navegadores](https://web.dev/blog/webgpu-supported-major-browsers) · [Reconocimiento de sonidos de Apple](https://support.apple.com/guide/iphone/use-sound-recognition-iphf2dc33312/ios)

**Categoría.** `#social-good`

**Demo, 20 segundos.** 0–6 s, suena la campanilla de la sala técnica. 6–12 s, el móvil del vestuario muestra «Puedes entrar». 12–20 s, la destinataria confirma y producción ve quién recibió el aviso.

**AWS.** Cognito empareja dos roles. AppSync distribuye la detección y la confirmación. DynamoDB conserva la última señal por sesión para mostrarla al reconectar. El análisis de audio corre en la pestaña emisora.

**MVP.** Calibrar una campanilla · unir dos pantallas de un equipo · enviar aviso en primer plano con botón manual de respaldo · confirmar recepción.

**Riesgos.** La pestaña de captura debe seguir activa. Un timbre parecido puede producir falsos positivos. Un botón manual puede resolver lo mismo a menor esfuerzo. Acotar a avisos de coordinación y probar con el colectivo si reutilizar la campanilla realmente evita pedir una segunda acción al operador.

- Impacto 3/5. Mejora una coordinación puntual en espacios que ya usan señales sonoras.
- Amplify 4/5. El valor de nube está en confirmación, permisos y recuperación de estado.
- Comunicación 5/5. La señal cruza de una sala a otra y vuelve una confirmación.
- Originalidad 3/5. El relé aporta valor sobre detectores existentes, con sustitutos sencillos.

## Top 3

1. **Cajón Común.** La capacidad de 2025 enlaza directamente el problema con el resultado físico. Es la mejor apuesta para cuatro semanas si un taller puede prestar sus cajas. La primera prueba debería medir candidatos compatibles entre los tres primeros y tiempo hasta encontrar la pieza, comparado con buscar a mano.
2. **Paso de Hoy.** Tiene la consecuencia humana más clara y la caducidad hace que AWS intervenga después de la foto. Depende de conseguir un recinto y una persona que pueda verificar ambos accesos durante el piloto. Con ese compromiso, la demo enseña el ciclo completo sin construir un mapa de ciudad.
3. **Último Atril.** Tiene el alcance más controlable y es fácil repetir la toma con iluminación distinta. Priorizaría esta idea si el taller o el recinto no se consiguen durante la primera semana. La prueba decisiva es que un voluntario reponga correctamente una mesa antes que con la lista habitual.

**Descartaría Timbre Prestado.** La confirmación entre salas es demostrable, pero el destinatario aún depende de dos pantallas activas y de una detección fiable. El operador puede enviar el mismo aviso con un botón. Preferiría invertir la ronda de validación en una idea donde la capacidad nueva elimine una tarea que el equipo ya hace a mano.
