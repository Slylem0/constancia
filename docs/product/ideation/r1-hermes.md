# Ronda 1 · Ocho ideas desde quejas observables

Corte: 7 de diciembre de 2026. Los hilos son **relatos de usuarios**, no estadísticas de incidencia ni prueba de que una empresa haya incumplido. Las ocho son hipótesis de producto, no afirmaciones de que «no existe nada igual». Geografía única para el MVP de cada una; validación con usuarios antes de elegir. En AWS, diseño tentativo **Gen 2** según el brief: Auth/Cognito, Data/AppSync+DynamoDB y, solo cuando aporta, Storage/S3 o Functions/Lambda. La página oficial del concurso enlaza **nuevo Amplify/Gen 3** (PostgreSQL, Auth, API, plan Basic USD 0); resolver elegibilidad y equivalencias técnicas antes de aprobar una spec.[1][9][11] Basic no cubre automáticamente S3/Bedrock y puede pausar recursos al agotar cuotas: **ningún MVP depende de Bedrock, OCR de pago ni de servicios que no hayamos presupuestado**.[11][20]

## 1. Acta Espejo — la vivienda recuerda cómo se entregó

- **Usuario y momento:** inquilina en Santiago, teléfono en mano al recibir las llaves; meses después el propietario retiene la garantía y ambos recuerdan distinto el estado de una pared. Una persona cuenta que no le responden tras abandonar el departamento; otra relata que documentó incluso manchas y aun así discutió el depósito. **Dolor observado:** falta un inventario bilateral fácil de comparar, no «falta una app de contratos».[49][51]
- **Por qué no existe ya / por qué ahora:** hay fotos, actas de corredoras y gestores de arriendo; no afirmamos ser el primer inventario. Hipótesis: una línea de tiempo **por el mismo objeto y ángulo**, con ambas partes aceptando o disputando cada diferencia, resuelve mejor la conversación que una carpeta de fotos. Móviles con cámara y enlaces temporales hacen viable el doble registro; no otorga validez jurídica automática.
- **Categoría:** `#daily-life-enhancement`.
- **Momento demo (20 s):** seleccionar «muro cocina, entrada» → superponer con «salida» → la única nueva marca queda resaltada; inquilina y arrendador dejan cada uno su observación y descargan el acta con ambas posturas, sin veredicto falso.
- **AWS creativo:** Amplify Auth separa las dos identidades; Data/AppSync conserva estados y anotaciones contrapuestas en un mismo ítem; S3 privado guarda las dos fotos con acceso temporal. El diferencial técnico es el **historial de desacuerdo trazable**, no subir imágenes.
- **MVP (4 semanas):** (1) invitación bilateral; (2) inventario de hasta 12 espacios/objetos; (3) dos fotos comparables por objeto; (4) aceptación/disputa por ítem; (5) exportación de acta cronológica. Sin pagos ni arbitraje.
- **Riesgos:** privacidad del interior y consentimiento de ambas partes; fotos mal encuadradas; S3 fuera del plan Amplify Basic; inventarios existentes. Limitar tamaño, retención y acceso; no prometer recuperación de dinero.
- **Autopuntuación:** impacto **4/5** — pérdida monetaria concreta; técnica Amplify **4/5** — colaboración y permisos reales; comunicación **5/5** — superposición comprensible en 20 s; originalidad **3/5** — actas existentes, novedad en divergencias bilaterales.

## 2. Corte con memoria — del apagón aislado a una cronología vecinal

- **Usuario y momento:** vecina chilena abre otro reclamo cuando vuelve a cortarse la luz y necesita demostrar secuencia, horarios y números anteriores. Una persona perdió un televisor tras más de una semana sin electricidad; otra cuenta tres días sin servicio por un poste dañado. **Dolor observado:** incidentes y respuestas quedan dispersos.[26][31]
- **Por qué no existe ya / por qué ahora:** distribuidoras y autoridades aceptan reclamos, pero la hipótesis es una **bitácora portable entre vecinos** del mismo tramo con procedencia y versiones, no otra app para notificar «hay corte». No suplanta mediciones oficiales ni deduce responsables.
- **Categoría:** `#social-good`.
- **Momento demo:** dos vecinos agregan «sin luz» y folios propios; la pantalla alinea intervalos coincidentes, separa lo no corroborado y genera un PDF de hechos/folios para que cada persona pueda usarlo en sus canales oficiales.
- **AWS creativo:** Data/AppSync modela incidentes y confirmaciones independientes; subscriptions muestran corroboración en vivo; Auth reduce vandalismo sin publicar direcciones; Lambda **solo si entra en cuota** agrupa intervalos con reglas deterministas, alternativamente en cliente.
- **MVP:** (1) registro por sector amplio, nunca domicilio exacto; (2) inicio/fin manual; (3) folio y respuesta del proveedor; (4) confirmación vecinal marcada como no verificada; (5) exportación personal con fuentes.
- **Riesgos:** rumores, falsos positivos, privacidad geográfica; no inferir daños ni compensación. Medir usuarios que logran reconstruir su historial, no «apagones evitados»; validar diferencia frente a canales de la distribuidora.
- **Autopuntuación:** impacto **4/5** — reclamación frustrada repetida; técnica **4/5** — realtime con trazabilidad; comunicación **4/5** — línea de tiempo antes/después; originalidad **4/5** — archivo colectivo con grados de corroboración en lugar de mapa de cortes.

## 3. El folio antes de la fila — preparación honesta del pasaporte

- **Usuario y momento:** persona en Colombia que intenta sacar cita de pasaporte; refresca el portal durante días y considera pagar un tramitador sin saber si servirá. Hay relatos de intentos repetidos sin cupo y del miedo a pagar antes de saber si habrá cita.[40][41]
- **Por qué no existe ya / por qué ahora:** existen portales oficiales y tutoriales; **no** construir un bot cazacitas (puede saturar servicios y privilegiar a unos). Hipótesis: checklist local y registro compartible de intentos/errores verificables reducen viajes perdidos y dependencia de intermediarios. Manual editorial: una sede y una versión del trámite, con fecha de revisión.
- **Categoría:** `#daily-life-enhancement`.
- **Momento demo:** antes de abrir la web oficial, la usuaria marca requisitos, ensaya el formulario con datos ficticios y detecta «falta comprobante»; al fallar el portal, guarda hora y mensaje, sin comprar una cita ni entregar credenciales.
- **AWS creativo:** Amplify Hosting publica guía versionada; Auth + Data guardan solo progreso opcional y eventos de fallo anonimizados; un enlace público lleva **al portal oficial**, no a un clon. Comparar el checklist con reportes de error sin almacenar números de pasaporte.
- **MVP:** (1) guía para **una sola sede** con enlaces oficiales y fecha; (2) simulación sin PII real; (3) checklist offline en navegador; (4) registro voluntario de intentos y fallo; (5) aviso visible «disponibilidad no garantizada».
- **Riesgos:** reglas cambiantes, accesibilidad, mantenimiento manual, prometer cupos sin poder obtenerlos; una guía estática podría resolver tanto como la app. Descarta automatización de login y scraping.
- **Autopuntuación:** impacto **3/5** — reduce fricción, no crea turnos; técnica **3/5** — uso de Amplify relativamente sencillo; comunicación **4/5** — error antes de perder la mañana; originalidad **3/5** — guías previas abundan, honestidad anti-bot diferenciadora limitada.

## 4. Ruta de certificado — qué oficina responde por este documento

- **Usuario y momento:** egresada mexicana descubre en la reinscripción que su certificado de bachillerato antiguo no pasa por un cambio de formato; otra persona teme perder su titulación porque el documento expedido por su preparatoria no aparece como válido. **Dolor observado:** no sabe quién emite duplicado, actualiza o verifica, ni qué evidencia conservar.[36][35]
- **Por qué no existe ya / por qué ahora:** SEP y subsistemas tienen trámites propios; no sustituimos su verificación. La oportunidad a contrastar es un **árbol de decisiones explicable por emisor/estado/año** que muestra de dónde salió cada paso y cuándo se comprobó; la digitalización parcial hace posible enlazar fuentes, no emitir certificados.
- **Categoría:** `#social-good`.
- **Momento demo:** elegir «bachillerato», «emisor», «documento antiguo sin QR» → aparece la ruta «primero verifica este registro; si falla, consulta esta oficina» con enlaces y casillas de evidencia, frente a un resultado genérico de buscador.
- **AWS creativo:** Amplify Hosting sirve rutas editoriales versionadas; Data/AppSync registra correcciones propuestas con revisión humana y muestra la fecha de vigencia; Auth da acceso de edición solo a mantenedores. Nada de pasar un certificado personal a un LLM.
- **MVP:** (1) dos subsistemas de **un estado mexicano**; (2) preguntas de clasificación; (3) ruta con enlace oficial por paso; (4) checklist local; (5) botón «ruta desactualizada» moderado.
- **Riesgos:** procedimiento equivocado puede afectar estudios; revisar con oficina o asesor antes de recomendar; no pedir CURP ni almacenar certificados; rutas ya documentadas en gobiernos. No automatiza trámites ni certifica autenticidad.
- **Autopuntuación:** impacto **4/5** — una inscripción puede estar en juego; técnica **3/5** — datos versionados, escasa complejidad cloud; comunicación **5/5** — caos → dos pasos concretos; originalidad **3/5** — árbol de trámites existe, diferencial sería mantenimiento y procedencia.

## 5. Ticket a tiempo — garantía antes de perder el comprobante

- **Usuario y momento:** comprador mexicano encuentra un aparato defectuoso y busca el ticket; un relato pregunta qué hacer tras perderlo, otro describe la pérdida del comprobante de una compra en tienda. **Dolor observado:** prueba de compra dispersa cuando se necesita, no deseo de otro escáner universal.[38][39]
- **Por qué no existe ya / por qué ahora:** fotos de galería, correo y apps de garantía ya almacenan recibos. Hipótesis más estrecha: registrar **antes** de la falla el comprobante, número de serie y condiciones de la tienda, y construir un expediente de solicitud con fecha y respuesta; no afirmar un derecho legal concreto.
- **Categoría:** `#commercial-potential`.
- **Momento demo:** elegir licuadora averiada → ver ticket cargado previamente, serie y diálogo «primer contacto / respuesta / siguiente comprobante pendiente» → descargar paquete listo para atención de la tienda. No «la IA aprobó la garantía».
- **AWS creativo:** Auth aísla bienes; S3 privado almacena foto del ticket sin OCR; Data/AppSync relaciona compra, incidente y respuesta con versiones; acceso firmado de corta duración al paquete de exportación.
- **MVP:** (1) alta manual de bien/fecha/tienda/serie; (2) foto de comprobante; (3) recordatorio **local** de fin de garantía ingresado por usuario; (4) bitácora de gestiones; (5) exportación ordenada. Sin interpretación automática de legislación.
- **Riesgos:** ticket ilegible/descolorido, datos financieros visibles, fotos sensibles, apps ya existentes y coste S3; ocultar datos del pago, no prometer que una copia sea aceptada.
- **Autopuntuación:** impacto **3/5** — reduce pérdida de evidencia, no fuerza devolución; técnica **4/5** — permisos y adjuntos privados; comunicación **4/5** — expediente instantáneo; originalidad **2/5** — muchos archivadores de recibos.

## 6. Entrega reversible — prueba de cada hito freelance

- **Usuario y momento:** desarrollador independiente entrega una web aceptada, falta el 50 % final y el cliente no responde; otro describe la dificultad de confiar tras una mala experiencia como freelance. **Dolor observado:** «se entregó» y «se aprobó» quedan en chats y archivos con versiones distintas.[28][29]
- **Por qué no existe ya / por qué ahora:** facturación y firma electrónica ya existen; hipótesis: un **acuse por versión** con cambios solicitados, fecha y estado de aceptación que ambas partes ven antes de entregar archivos editables. No es escrow ni mecanismo de cobro.
- **Categoría:** `#workplace-efficiency`.
- **Momento demo:** cliente marca «revisión 2 aceptada» en un enlace; el freelance ve el hash del entregable, la observación exacta y un acuse descargable. Si rechaza, queda la diferencia visible en vez de borrar el historial.
- **AWS creativo:** Auth + Data/AppSync mantienen un registro append-only lógico de hitos y acuses; Lambda opcional calcula hash de bytes en carga (o Web Crypto local si cuesta); S3 guarda vista previa limitada, nunca el trabajo completo por defecto.
- **MVP:** (1) proyecto/entregables por versión; (2) vista previa y hash local; (3) invitación a cliente; (4) aceptación o cambios específicos; (5) exportación de cronología. Sin facturas ni asesoramiento contractual.
- **Riesgos:** cliente puede negarse a participar; hash no prueba autoría ni aceptación legal, necesidad de consentimiento; competidores de firma/gestión de proyectos. Piloto con dos freelancers y clientes reales antes de escalar.
- **Autopuntuación:** impacto **4/5** — impago o disputa concreta; técnica **4/5** — permisos, versiones y realtime; comunicación **5/5** — acuse visible al instante; originalidad **4/5** — enfoque en discrepancia de versión, no gestor de tareas.

## 7. Taller de origen — mostrar proceso, no «certificar» autoría

- **Usuario y momento:** ilustrador chileno descubre su diseño impreso en ropa sin permiso; una animadora relata que otros niegan que su propia obra sea suya pese a mostrar parte del proceso. **Dolor observado:** bocetos y versiones quedan dispersos cuando alguien exige contexto.[33][62]
- **Por qué no existe ya / por qué ahora:** Pixsy busca usos de imágenes; redes y carpetas permiten publicar el proceso. Hipótesis: **secuencia curada de borrador → decisiones → final**, con cada archivo referenciado por hash, para compartir la historia de creación sin hacer rastreo ni vender una supuesta «prueba legal blockchain». Puede ser también una pieza expresiva para seguidores.[64]
- **Categoría:** `#personal-expression`.
- **Momento demo:** mostrar una obra terminada → deslizar y ver tres decisiones visuales de proceso, fecha de subida y variante final; copiar un enlace público que acredita «este es mi proceso registrado», no «el sistema certifica mi copyright».
- **AWS creativo:** Auth y S3 privado para borradores; Data/AppSync encadena orden, comentarios y hashes; vista pública sirve solo copias seleccionadas y nunca originales editables. La revelación gradual hace expresivo el registro técnico.
- **MVP:** (1) obra con título; (2) hasta cinco etapas con imágenes comprimidas; (3) nota de decisión por etapa; (4) vista comparativa pública opt-in; (5) exportación de ficha con hashes. Sin detección de plagio.
- **Riesgos:** metadatos de subida no prueban creación previa; exposición de borradores facilita copia; costes S3 y alternativas existentes; conseguir permiso de un creador para el video.
- **Autopuntuación:** impacto **3/5** — útil como contexto, no retira copias; técnica **4/5** — separación borradores/público; comunicación **5/5** — revelar proceso funciona visualmente; originalidad **3/5** — portafolios de proceso ya existen.

## 8. Lo que llega a casa — remesa descrita por el receptor

- **Usuario y momento:** hija en México espera una transferencia familiar y la red habitual no permite cobrar por una caída; otra persona compara las cantidades efectivamente recibidas entre apps. **Dolor observado:** la comisión visible no cuenta todo y la disponibilidad del punto receptor puede cambiar.[54][53]
- **Por qué no existe ya / por qué ahora:** Wise y remesadoras muestran precios; la hipótesis específica es una **ficha de corredor y método de cobro** donde remitente y receptor registran juntos monto prometido, monto cobrado, demora y disponibilidad percibida. No hay integración bancaria ni comparador de tasas en tiempo real; no se ofrecen recomendaciones financieras.
- **Categoría:** `#daily-life-enhancement`.
- **Momento demo:** «envío 1: anunciado 8 600 MXN; recibido 8 470; cobro presencial imposible» → dos opciones comparadas solo por **casos ingresados**, con fecha y aviso grande «esto no es una cotización».
- **AWS creativo:** Auth + Data/AppSync enlazan los dos puntos de vista sin exponer nombres/cuentas públicamente; agregados anónimos opcionales solo al haber suficientes casos. Hosting ofrece historial familiar, no intermediación de dinero.
- **MVP:** (1) par remitente/receptor invitado; (2) carga manual de cifras y método; (3) confirmación del monto realmente recibido; (4) historial comparativo propio; (5) incidencias del punto de cobro. Sin transferencias, scraping ni tasas prometidas.
- **Riesgos:** información financiera sensible, muestra sesgada y pequeña, fuertes comparadores establecidos y comportamiento que cambia con el tiempo; no publicar casos individualizables. **Candidata a descarte** si no hay piloto con familias.
- **Autopuntuación:** impacto **4/5** — diferencia de dinero recibido tangible; técnica **3/5** — colaboración simple; comunicación **4/5** — cifra prometida vs recibida; originalidad **2/5** — comparación de remesas ya es un mercado poblado.

## Selección

1. **Acta Espejo:** mejor equilibrio de daño económico concreto, demo visual y estados bilaterales que demuestran trabajo técnico; validar con arrendataria y arrendador antes de construir.
2. **Entrega reversible:** problema monetario y laboral con flujo acotado; un acuse y una discrepancia visibles hacen buen video. Condición: conseguir un cliente dispuesto a completar el ciclo.
3. **Corte con memoria:** caso de bien público con colaboración y corroboración; probar que una comunidad pequeña puede capturar incidentes reales sin inventar fiabilidad de sensores.

**Descartaría «Lo que llega a casa»**: el dolor sí está documentado, pero con cuatro semanas no se puede obtener datos comparables, frescos y representativos ni competir con remesadoras existentes sin introducir riesgo financiero. «Ticket a tiempo» queda como segunda reserva por baja originalidad.

## Sources

[1] https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae/amplify-your-ideas
[9] https://aws.amazon.com/blogs/aws/aws-builds-new-paths-from-idea-to-app-for-developers
[11] https://aws.amazon.com/amplify/pricing
[20] https://aws.amazon.com/bedrock/pricing
[26] https://www.reddit.com/r/chile/comments/1eqfmh3/perdimos_la_tele_con_el_corte_de_luz_dejo_ac%C3%A1_lo
[28] https://www.reddit.com/r/devsarg/comments/182d6rs/consulta_freelance
[29] https://www.reddit.com/r/devsarg/comments/1wg8kc8/la_dificultad_de_confianza_en_argentina
[31] https://www.reddit.com/r/chile/comments/1do7qwx/llevo_sin_luz_3_d%C3%ADas_en_mi_propiedad_por_culpa_de
[33] https://www.reddit.com/r/chile/comments/1paz5bt/un_amigo_dibujante_le_robaron_un_arte_y_lo_usan
[35] https://www.reddit.com/r/mexico/comments/12043j5/ayuda_no_me_puedo_titular_por_certificado_de
[36] https://www.reddit.com/r/mexico/comments/1l4dga5/alguien_m%C3%A1s_ha_tenido_problemas_con_su
[38] https://www.reddit.com/r/mexico/comments/1n2d3xk/compre_algo_muy_caro_en_walmart_pero_no_sirve_y
[39] https://www.reddit.com/r/mexico/comments/1e42tg1/perd%C3%AD_mi_ticket_waltmart
[40] https://www.reddit.com/r/Colombia/comments/1i87tp2/c%C3%B3mo_sacar_el_pasaporte
[41] https://www.reddit.com/r/Colombia/comments/1tc0atp/pasaporte_en_medell%C3%ADn_vale_la_pena_pagar
[49] https://www.reddit.com/r/chile/comments/1jix965/no_me_pagan_el_mes_de_garantia
[51] https://www.reddit.com/r/AskArgentina/comments/1k288vp/en_pleno_2025_no_deber%C3%ADa_ser_muy_sencillo_alquilar
[53] https://www.reddit.com/r/MexicoFinanciero/comments/1shld0i/cu%C3%A1nto_cuesta_enviar_500_d%C3%B3lares_a_m%C3%A9xico_desde
[54] https://www.reddit.com/r/MexicoFinanciero/comments/1cfqvga/remesas
[62] https://www.reddit.com/r/ArtistLounge/comments/1nlrsyf/accused_of_stealing_my_own_artwork
[64] https://pixsy.com/monitor
