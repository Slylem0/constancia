# Ronda 3 · Crítica cruzada y protocolos de verificación

## A. Abogado del diablo

Elegí cinco de las candidatas del brief por la consecuencia concreta de una decisión equivocada, la posibilidad de mostrarla en video y el papel que puede jugar Amplify Gen 2. Las observaciones de impacto son hipótesis para probar con usuarios. Los precedentes de las supervivientes provienen de los informes A y B de ronda 2 del repo principal. Acta Espejo sigue pendiente de ese mismo nivel de revisión.

### 1. Constancia · PM

- **Por qué perdería.** El verde del QR mezcla integridad, identidad y aceptación. Una cadena de hashes sin un punto de verificación externo se puede recomputar después de reescribir el historial. Además, dos cuentas pueden confirmar un pago ficticio. Un juez puede tumbar la promesa de «ingreso verificado» con esas dos preguntas.
- **Impacto.** La falta de comprobantes es un problema real. Que un arrendador cambie su decisión al ver el historial, o que el empleador acepte dejar rastro, sigue abierto. Una estadística de informalidad aporta contexto, pero la decisión del receptor es la prueba del producto.
- **Cuatro semanas y video.** Un pago, dos cuentas y un comprobante compartible caben. Un historial significativo, verificación fuerte de identidad y adopción por terceros exceden el piloto. Enseñar un pago discrepante en dos móviles, seguido de la vista reducida que recibe el arrendador. Manipular la base en cámara distrae del punto.
- **Arreglo.** Vincular dos confirmaciones a una versión inmutable de importe y fecha. Una corrección abre otra versión y requiere ambas confirmaciones. Si se conserva el hash, incluir el digest en el comprobante ya exportado para comprobar que sus bytes coinciden con esa copia. Pilotar con una trabajadora, un empleador y un arrendador. Medir si este último lo acepta como evidencia complementaria.

### 2. Acta Espejo · Hermes

- **Por qué perdería.** Un inventario con fotos de entrada y salida se parece a una inspección de alquiler. La sobreimpresión puede destacar sombras o perspectiva. El jurado preguntará qué aporta el sistema cuando precisamente una de las partes se niega a confirmar.
- **Impacto.** Hermes documentó quejas por depósitos y por las condiciones al alquilar. Eso sustenta el problema, pero no demuestra que ambas partes accedan a usar el acta ni que el expediente cambie una devolución.
- **Cuatro semanas y video.** Tres puntos fijos, dos cuentas y dos momentos de captura caben. Un alineador fiable para un piso entero queda fuera. El video funciona si el mismo punto muestra «marca nueva» y «ya estaba», con cada afirmación atribuida y la discrepancia visible en la descarga.
- **Arreglo.** Al entrar, cada persona valida la foto y el punto de captura de cada ítem. Al salir, cada una añade su observación por separado. El acta exporta constancia de las dos versiones o de una respuesta pendiente. El backend impide que una parte edite la observación de la otra o que una edición conserve confirmaciones anteriores. Probarlo con un único relevo real o un simulacro con dos usuarios independientes, identificado como tal.

### 3. Paso de Hoy · Codex

- **Por qué perdería.** Las alertas temporales y los mapas accesibles ya existen. Automatizar una caducidad mejora la vigencia, pero un estado verde basado en una foto puede inducir a tomar otro trayecto impracticable. Una Lambda disparada a tiempo tampoco demuestra que alguien mantenga el dato.
- **Impacto.** Llegar a una entrada bloqueada tiene una consecuencia concreta. La app solo ayuda si una persona consulta el aviso antes de salir y un encargado puede mantener los dos accesos al día.
- **Cuatro semanas y video.** Un recinto y dos puntos sí. Un enrutador accesible o un clasificador de obstáculos general, fuera. El video funciona si la persona ve caducar la última confirmación con un reloj visible y luego ve la reapertura respaldada por una segunda foto.
- **Arreglo.** Mostrar estado puntual, hora de observación y plazo de revisión. La vista consulta el vencimiento con hora del servidor. Scheduler activa el recordatorio y publica la actualización, mientras una condición de versión impide que un evento atrasado caduque un informe reciente. Solo ofrecer una entrada alternativa revisada por el recinto. Probar cuánto tarda la información en llegar a un visitante tras un cambio real.

### 4. Prueba de Mesa · Codex

- **Por qué perdería.** GlobalVision ya inspecciona impresión y PageProof aprueba empaques. Si la IA acierta dónde cae el pliegue en un solo envase preparado para el video, el juez verá una prueba anecdótica. La mejora tendría que aparecer en la autorización de la tirada.
- **Impacto.** Una tirada errónea cuesta materiales y tiempo. Falta comprobar que el pliegue se descubre de verdad después de la aprobación plana y que el cliente revisaría una prueba adicional.
- **Cuatro semanas y video.** Una etiqueta, dos fotos y un campo crítico son viables. El giro físico del envase hace legible el problema en segundos. Inferir toda la geometría desde un video libre sería el proyecto entero.
- **Arreglo.** Vincular el arte aprobado y dos fotos de la primera unidad al mismo identificador de prueba. La operaria marca manualmente el recorte de la unión y el cliente devuelve o aprueba esa revisión. Una corrección invalida el permiso de tirada anterior en la app. Añadir visión para sugerir el recorte solo si acorta la revisión. Pedir a una imprenta un ejemplo de retrabajo y usarlo en la prueba.

### 5. Faltas que Hablan · PM

- **Por qué perdería.** Una tabla manuscrita reconocida más un mapa de calor puede parecer una integración de OCR con un umbral. Una columna corrida o un día sin datos puede disparar una falsa alerta. «Detectamos abandono en la semana 3» afirma un resultado que el demo no mide.
- **Impacto.** La detección tardía es un problema documentado. El resultado comprobable en cuatro semanas es que una persona responsable revisa antes una pauta de ausencias, con menos tiempo de recuento. La permanencia escolar requiere otro estudio.
- **Cuatro semanas y video.** Un solo formato, una clase ficticia y dos roles caben. Manuscritos variados, conectividad rural y comunicación con familias complican el piloto. El momento del video es corregir un día faltante y ver desaparecer una alerta antes de que se convierta en acción.
- **Arreglo.** Docente valida la transcripción y orientación confirma el seguimiento sobre esa versión. Los días sin captura quedan como desconocidos y el historial muestra qué fechas dispararon la regla. Usar un formato marcado fácil de revisar, datos sintéticos para el demo y ninguna mensajería a familias en el MVP.

**Fuera de estas cinco.** Sello a Tiempo conserva un flujo original, pero si un selector manual corrige la franja igual de rápido, su mayor novedad es un método de entrada. Turno Espejo tiene una verificación defendible, aunque la integración de voz consume plazo y el video puede parecer traducción en vivo, un tema saturado.

## B. Cuatro ideas nuevas

**Base común.** Amplify Hosting sirve la demo pública identificada como simulación. Cognito autentica a quienes actúan. Las mutaciones de Amplify Data pasan por AppSync y una Lambda de Gen 2 que valida rol, revisión y transiciones con escrituras condicionales o transacciones en DynamoDB. Los clientes usan una clave de operación para que el reintento de un envío no repita su efecto. El recorrido de muestra funciona con cambios de estado locales. Las cuentas de piloto usan el backend real. Cada MVP cabe en un grupo y hasta 100 operaciones de protocolo iniciadas por usuarios al mes, sin inferencia alojada. Confirmar antes de desplegar cuotas, créditos y vigencia durante el juicio. S3 se factura aparte donde se use. [Precios de Amplify](https://aws.amazon.com/amplify/pricing/) · [Precios de AWS Free Tier y créditos](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier.html) · [Precios de EventBridge Scheduler](https://aws.amazon.com/eventbridge/pricing/)

### 1. Relevo de Riego · Una cama sigue teniendo responsable mientras se negocia el relevo

**Usuario y momento.** A las 16:30, el voluntario de un huerto vecinal en Bogotá avisa que no llegará a regar los semilleros. Dos personas reaccionan al chat y él se va sin saber quién quedó a cargo.

**Por qué ahora y qué falta.** Los huertos ya asignan roles y usan calendarios o chats. La hipótesis es que la entrega explícita de una cama concreta evita un hueco de responsabilidad. Un calendario publica un horario; el protocolo mantiene a la persona original hasta que otra acepta la oferta vigente y muestra «requiere reemplazo» si vence el plazo sin relevo. La originalidad está por validar frente a software de turnos. [Recursos para huertos comunitarios](https://www.lagardencouncil.org/member_resources)

**Categoría.** `#daily-life-enhancement`

**Demo en 20 s.** 0–6 s, Lucía propone ceder el turno y sigue apareciendo como responsable. 6–13 s, dos voluntarios tocan «Acepto» casi al mismo tiempo. 13–20 s, solo uno obtiene el turno y el tablero de la coordinación muestra el relevo. En una oferta vencida de muestra, aparece «requiere reemplazo».

**AWS.** Una transacción cambia responsable y consume la oferta de un solo uso, siempre que la revisión y el plazo sigan vigentes. Scheduler publica el vencimiento vía Lambda y la vista de coordinación refleja el cambio por AppSync. El tiempo del servidor decide si la aceptación llega a tiempo. El vencimiento no acredita que se haya regado.

**MVP.** Turno por cama y responsable · oferta con plazo · aceptación única y estado vencido · tablero y confirmación manual de tarea realizada.

**Riesgos.** Puede ser más rápido escribir por chat y recibir una respuesta explícita. La conexión cerca del huerto puede fallar. Medir cuántos relevos de prueba terminan con un responsable inequívoco antes de la hora límite, frente al chat habitual.

- Impacto 3/5. Ataca un fallo concreto y frecuente solo si el huerto cambia turnos con regularidad.
- Amplify 5/5. Concurrencia, rol, vigencia y cambio de responsable son parte del producto.
- Comunicación 5/5. El clic simultáneo demuestra por qué el tablero tiene una sola respuesta.
- Originalidad 3/5. Los intercambios de turnos son conocidos y el flujo por cama necesita validación.

### 2. Cierre de Fanzine · A imprenta va la edición que vieron quienes contribuyeron

**Usuario y momento.** La editora de un fanzine barrial está enviando el PDF a imprenta. La ilustradora había aprobado la página, pero en la última exportación el crédito cambió de seudónimo a nombre real.

**Por qué ahora y qué falta.** Hay colectivos que revisan la maquetación en Discord y plataformas de aprobación gráfica con versiones. La hipótesis es que un colectivo pequeño necesita una autorización por página que incluya el nombre visible y un manifiesto de las revisiones autorizadas para cerrar la edición. La edición puede cerrarse con una página de reserva ya aprobada si retiran la autorización de la titular. [Flujo editorial de un fanzine independiente](https://note.com/book_cafe_maco/n/nf2a7bd7a0d79?hl=en) · [Aprobación de empaques de PageProof](https://pageproof.com/packaging-approval-software)

**Categoría.** `#personal-expression`

**Demo en 20 s.** 0–6 s, la autora aprueba «Luna» en la página 3. 6–12 s, una edición con su nombre real bloquea la exportación. 12–20 s, la editora elige la página de reserva autorizada y obtiene el manifiesto con los archivos correctos.

**AWS.** S3 privado guarda hasta seis vistas de página comprimidas por edición. La mutación de cierre comprueba en DynamoDB las revisiones aprobadas, los créditos y el estado de la edición antes de crear el manifiesto. Si cerrar y retirar un permiso compiten, cambia el estado de la edición con la operación que se compromete primero. Tras cerrar, cualquier cambio exige reabrir otra edición. El paquete identifica los archivos por digest. El servicio autoriza su propia exportación y no controla copias ya descargadas.

**MVP.** Edición de tres páginas y una reserva · versión de página y crédito · aprobación o retirada por contribuyente · cierre y exportación de archivos con manifiesto.

**Riesgos.** Si cada ajuste genera una tarea, la editora se salta el flujo. El costo de S3 depende también de descargas. El precedente de herramientas de revisión es cercano. Probar una edición con dos contribuyentes y medir cuántos cambios de crédito o contenido se detectan antes de exportar.

- Impacto 4/5. Puede evitar un crédito erróneo o una publicación sin el consentimiento vigente.
- Amplify 5/5. El permiso sobre cada versión determina qué puede exportar el backend.
- Comunicación 5/5. El cambio de nombre bloquea el cierre frente a la cámara.
- Originalidad 4/5. La página de reserva convierte una retirada en una decisión editorial ejecutable.

### 3. Dos Oculares · Dos estimaciones independientes antes de ver la del otro

**Usuario y momento.** En una salida de un club de astronomía aficionada, dos observadores comparan el brillo aparente de una estrella variable. La coordinadora quiere saber cuánto difieren sus estimaciones si comentan el número solo después de escribirlo.

**Por qué ahora y qué falta.** AAVSO ya reúne estimaciones amateurs y explica cómo observar con estrellas de comparación. El hueco propuesto es un protocolo de calibración en salida de campo que empareja mediciones del mismo intervalo, las mantiene privadas hasta el cierre y conserva divergencias para la próxima práctica. Cognito y transacciones gestionadas hacen viable construirlo para un club pequeño. [AAVSO, fotometría estelar](https://aavso.org/stellar-photometry/)

**Categoría.** `#social-good`

**Demo en 20 s.** 0–6 s, dos personas observan una carta simulada desde dos pantallas. 6–13 s, ambas registran una estimación. La segunda no puede ver la primera. 13–20 s, se revelan juntas y se marca la diferencia para revisión del club.

**AWS.** DynamoDB guarda una entrada privada por rol. La Lambda de Gen 2 registra cada envío una vez y revela el par mediante una transacción que comprueba ambas participaciones para el mismo objetivo y ventana. La consulta de AppSync muestra antes del cierre solo el estado de cada envío. Las observaciones del piloto son de calibración para el club.

**MVP.** Sesión de un objetivo y dos observadores · captura privada con hora, valor e instrumento · revelación conjunta o sesión incompleta · historial de discrepancias.

**Riesgos.** Dos observaciones cercanas pueden compartir el mismo sesgo. El software no puede comprobar que los participantes no se hablen fuera de la app. Una libreta cerrada funciona en el mismo sitio y hace falta red para enviar. La prueba es que un club remoto complete dos rondas y utilice las diferencias para elegir qué revisar.

- Impacto 3/5. Mejora una práctica de calibración, con un público inicial pequeño.
- Amplify 4/5. El control de acceso previo a la revelación es comprobable.
- Comunicación 4/5. La revelación simultánea se ve bien si se explica la escala en una frase.
- Originalidad 4/5. La comparación a ciegas aporta un flujo distinto al registro individual de observaciones.

### 4. Caja Contada · Dos conteos antes de cerrar la devolución de vasos

**Usuario y momento.** Al terminar un festival barrial, la encargada de devoluciones entrega al proveedor una caja de vasos reutilizables. Ella anotó 48 y el proveedor recibió 46. Ambos necesitan saber qué caja revisar antes de que salga la camioneta.

**Por qué ahora y qué falta.** Los proveedores ya concilian vasos entregados y devueltos, y el RFID ya permite rastrear unidades. La hipótesis es que equipos pequeños con cajas numeradas y dos móviles pueden resolver la discrepancia mientras aún tienen la caja abierta. La novedad potencial es el recuento independiente por caja y la corrección trazable en el punto de traspaso. [Conciliación de cajas de Event Cup Solutions](https://eventcupsolutions.com/faq/) · [Seguimiento RFID de vasos](https://www.brady.co.uk/resourcecenter/case-studies/track-reusable-cups-in-real-time)

**Categoría.** `#commercial-potential`

**Demo en 20 s.** 0–6 s, las dos personas abren la ficha de la caja 07 desde su etiqueta. 6–13 s, aparecen 48 y 46 y se bloquea el cierre. 13–20 s, encuentran dos vasos aún en el mostrador y entregan un recuento coincidente. El acta conserva ambas rondas.

**AWS.** Cognito separa bar y recepción. DynamoDB acepta un reporte por lado y ronda. La mutación de cierre verifica coincidencia y versión bajo una transacción. AppSync publica la divergencia y el acta final, con el original disponible para ambos equipos.

**MVP.** Cajas identificadas por QR o código manual · conteo privado por rol · revelación y apertura de recuento · cierre y exportación de diferencias por caja.

**Riesgos.** Contar dos veces puede costar más que la discrepancia. Un inventario conjunto al entregar puede bastar. Los proveedores grandes ya tienen sistemas de conciliación. Probar con diez cajas y cronometrar el cierre operativo con y sin la app, incluyendo el tiempo de las dos personas.

- Impacto 3/5. Ahorra una búsqueda solo si hay divergencias frecuentes y quedan sin resolver en el traspaso.
- Amplify 4/5. La arquitectura retiene conteos independientes y exige coincidencia para cerrar.
- Comunicación 5/5. Dos números y dos vasos hacen visible la discrepancia.
- Originalidad 3/5. Ya existe la conciliación de reutilizables y el giro se concentra en el momento del recuento.

## C. Ranking final

1. **Constancia.** La co-confirmación puede dar a la trabajadora un comprobante bajo su control, con un impacto mayor si un arrendador acepta usarlo como evidencia complementaria.
2. **Cierre de Fanzine.** El permiso cambia lo que se puede exportar y el equipo puede demostrar el ciclo completo con una edición pequeña.
3. **Acta Espejo.** El desacuerdo visible al entregar la vivienda une daño económico, evidencia física y reglas de acceso en un demo claro.
4. **Paso de Hoy.** Una confirmación caducada cambia una decisión de recorrido, siempre que un recinto se comprometa a mantener el estado.
5. **Prueba de Mesa.** El pliegue ofrece la demo más visual y la aprobación por versión aporta valor si una imprenta demuestra un caso real de retrabajo.

**Descarte entre las nuevas.** Caja Contada. Haría falta demostrar que dos conteos separados reducen el tiempo total de conciliación frente al conteo conjunto, con competidores que ya cubren el cierre de inventario.
