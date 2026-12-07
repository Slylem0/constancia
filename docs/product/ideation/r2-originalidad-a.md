# Ronda 2 de ideación: chequeo de originalidad (A) de las ideas de PM y UX

Autor: subagente investigador · Fecha: 2026-12-07 · Estado: borrador para Pablo

## 1. Pregunta investigada

¿Existen ya productos, startups, apps o proyectos de hackathon (Devpost, AWS Builder Center,
Product Hunt, GitHub, tiendas de apps) que hagan lo mismo, o casi, que las 16 ideas de
`r1-pm.md` y `r1-ux.md`? Para cada idea: 🟢 fresca, 🟡 existe pero con un giro defendible,
🔴 ya hecha. En el top 3 de cada archivo: ¿qué diferenciador concreto haría que un juez de AWS
la vea como nueva?

**Método y límites.** Unas 40 búsquedas web y lecturas de páginas, en inglés y en español. Devpost
devolvió 403 al leer páginas sueltas, así que de varios proyectos de Devpost solo tengo la
descripción del buscador. Casi todas las fichas de tiendas de apps son texto del propio
fabricante: confirman que el producto **dice** hacer algo, no que lo haga bien. Un 🟢 quiere decir
que "no lo encontré", no que "no existe".

---

## 2. Hallazgos clave

1. **En el AWS Builder Center (el ecosistema de los jueces) ya hay proyectos de hackathon de
   septiembre y octubre de 2026 sobre cuidado de mayores, estafas a padres y cartas oficiales.**
   - *ElderLink* convierte notas de voz de cuidadores familiares en "Care Events" citados al
     transcript, con un Care Circle y avisos por SNS. Lo presentaron al hackathon "First Commit"
     de WeMakeDevs y se publicó el 20/09/2026:
     [builder.aws.com/ElderLink](https://builder.aws.com/content/3Jarg4igg2oriKyhzbEraWZTIfA/elderlink-turning-a-caregivers-voice-note-into-a-record-you-can-trust).
   - *Doosri Raay* hace un check-in matinal del padre con una escalera de escalamiento (guardián 1,
     guardián 2, vecino, 112) sobre Step Functions:
     [builder.aws.com/Doosri Raay](https://builder.aws.com/content/3JbQlupOv8TQqXhSzZSA1UTYljR/doosri-raay-we-built-the-outsider-a-scam-app-whose-only-screen-for-the-parent-shows-no-warning).
   - Detectores de estafas sobre Amplify: *ScamTrace*, *Raksha* e *Is this legit?*
     ([1](https://builder.aws.com/content/3JbExjKZXaeWKflU3d9Uf5uTJyz/building-scamtrace-an-ai-powered-scam-detection-platform-on-aws),
     [2](https://builder.aws.com/content/3JaXJDoVJjDmIQnKzN894bvUFUb/raksha),
     [3](https://builder.aws.com/content/3KTjrh8fP3oSp3SgEVKnYgp67Q2/is-this-legit-a-scam-checker-my-parents-can-actually-use)).
   - *Letter Decoder* lee una carta oficial y devuelve primero el plazo:
     [builder.aws.com/Letter Decoder](https://builder.aws.com/content/3KTt3t3CddlEgFw79SfP6AgYEgD/deadline-first-i-built-letter-decoder-a-calm-agent-for-confusing-canadian-letters).
2. **El check-in diario con etiqueta NFC en la nevera ya es un producto.** *Still OK* dice:
   "stick an NFC tag on your fridge and tap your phone"; si no hay check-in, avisa a los contactos
   ([App Store](https://apps.apple.com/us/app/id6758044028)). Zojirushi hace lo mismo con un
   hervidor conectado desde 2001: la *Mimamori Hotline*
   ([Web Japan](https://web-japan.org/trends/11_tech-life/tec180215.html),
   [ITmedia](https://www.itmedia.co.jp/pcuser/spv/2304/20/news077.html)).
3. **La traducción en vivo de sala con QR y sin app está resuelta, y gratis para escuelas.**
   Microsoft Translator tiene conversaciones multidispositivo: código o QR, cada uno en su idioma,
   y una página específica para reuniones de apoderados
   ([Microsoft](https://www.microsoft.com/en-us/translator/education/parent-teacher-conferences/)).
   En pago están Wordly, Palabra, Maestra y Mote
   ([Wordly escuelas](https://www.wordly.ai/school-translation)). En Devpost, *Sanctuary* hace
   subtítulos por QR para iglesias ([Devpost](https://devpost.com/software/sanctuary-m05eq2)).
4. **El presupuesto de oficios a partir de voz y foto ya existe, y uno de ellos funciona dentro de
   WhatsApp.**
   - *PreventivAI*: "describe the job by text, voice or photo and get a branded PDF quote in 90
     seconds", en WhatsApp ([Product Hunt](https://www.producthunt.com/p/preventivai)).
   - *Quoter*: fotos y nota de voz, con presupuesto por partidas
     ([Product Hunt](https://www.producthunt.com/posts/quoter-4)).
   - *CostSnap* ([Google Play](https://play.google.com/store/apps/details?id=com.costsnap)).
5. **Las memorias de voz pegadas a objetos con NFC o QR existen, aunque con poca tracción.**
   - *MatterMark*: etiquetas NFC en objetos, ver la historia sin app; en Product Hunt tiene 1
     seguidor ([Product Hunt](https://www.producthunt.com/products/mattermark-2)).
   - *Kurios*: proyecto universitario con QR y relatos de audio sobre reliquias
     ([UCF](https://communication.ucf.edu/games-and-interactive-media/kurios/)).
   - *TagCraft* y *VoiceTag* hacen etiquetas de voz prácticas
     ([AppleVis](https://applevis.com/apps/ios/lifestyle/tagcraft)).
   - No encontré ninguno con "pregúntale a la casa" que responda con la voz original.
6. **La reparación de alumbrado por QR en el poste ya está desplegada a escala.** Según un caso del
   proveedor Brady, Verona etiquetó 55.000 postes con QR para que el ciudadano pida la reparación
   ([Brady](https://www.brady.eu/case-studies/easy-public-asset-malfunction-reporting)).
7. **Para un historial de ingresos verificable, propiedad de la trabajadora y con el empleador
   como testigo, no encontré un producto igual.**
   - Lo más cercano: *Symplifica*, que formaliza desde el lado del empleador y guarda comprobantes
     ([App Store](https://apps.apple.com/mx/app/id1156939578)).
   - *KabadiWala* da recibos con QR a recolectores informales
     ([builder.aws.com](https://builder.aws.com/content/3KYPJML5fy5g16EkoqRaSwo18S3/i-knew-nothing-about-aws-or-teamwork-until-kabadiwala-happened)).
   - Hay patentes de credenciales firmadas por el empleador
     ([USPTO](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/12028339)).
   - Una propuesta de 2018 de "currículum verificado" para trabajadoras domésticas en India nunca
     se materializó, hasta donde pude ver
     ([YourStory](https://yourstory.com/2018/12/digital-verified-resumes-change-work-life-domestic-workers-whats-stopping-us)).

---

## Clasificación idea por idea

### Ideas de PM (`r1-pm.md`)

| # | Idea | Color | Evidencia principal | Giro defendible / comentario |
|---|---|---|---|---|
| 1 | **Constancia** | 🟢 | Nada igual. Adyacentes: Symplifica ([App Store](https://apps.apple.com/mx/app/id1156939578)), KabadiWala ([builder.aws.com](https://builder.aws.com/content/3KYPJML5fy5g16EkoqRaSwo18S3/i-knew-nothing-about-aws-or-teamwork-until-kabadiwala-happened)). Proyectos de Devpost: PaySlip (prueba de ingreso para empleados de empresas que pagan en privado) y SkillLink (currículum verificado por IA), según el resumen del buscador; no pude abrir las páginas. | Invertir la propiedad: la trabajadora es dueña y el empleador es testigo que co-firma cada pago. Nadie lo hace para el pago en efectivo. |
| 2 | **Relevo** (parte de turno por voz) | 🔴 | ElderLink en el AWS Builder Center ([enlace](https://builder.aws.com/content/3Jarg4igg2oriKyhzbEraWZTIfA/elderlink-turning-a-caregivers-voice-note-into-a-record-you-can-trust)); CareOps Handoff en Devpost ([enlace](https://devpost.com/software/careops-handoff)); apps como Carelen con "voice logging" ([App Store](https://apps.apple.com/is/app/carelen/id6476577991)). | Mismo usuario (familia que se turna), mismo mecanismo (voz → eventos estructurados con cita al audio) y en el ecosistema de los jueces. |
| 3 | **Cotiza en Sitio** | 🔴 | PreventivAI ([Product Hunt](https://www.producthunt.com/p/preventivai)), Quoter ([Product Hunt](https://www.producthunt.com/posts/quoter-4)), CostSnap ([Google Play](https://play.google.com/store/apps/details?id=com.costsnap)); en México, Cotiza Pro con PDF por WhatsApp, sin IA ([App Store](https://apps.apple.com/mx/app/cotiza-pro/id6747967324)). | El catálogo personal de precios que aprende y el botón "Acepto" del cliente son mejoras, no una idea nueva. |
| 4 | **Segunda Llave** | 🟡 | OwlGuardian con "Trusted Contact" ([App Store](https://apps.apple.com/app/id6759304502)); círculo familiar de Trend Micro ScamCheck ([Trend Micro](https://www.trendmicro.com/en_in/forHome/products/trend-micro-check.html)); KinShieldGuard "verify with family" (según la ficha en el buscador; al abrir el enlace dio 404); ScamTrace, Raksha y Doosri Raay en builder.aws.com (hallazgo 1). | Giro: la confirmación la pide a **la persona suplantada** ("Papá recibió esto, ¿es tuyo?"), no a un guardián genérico. No encontré ese bucle exacto. El campo está muy lleno en el Builder Center. |
| 5 | **Carta Clara** | 🔴 | Postera, xPlainly, Explicame, HelpMe UK ([xPlainly](https://play.google.com/store/apps/details?id=app.xplainly), [Explicame](https://apps.apple.com/us/app/-/id6760152819)); Letter Decoder en builder.aws.com ([enlace](https://builder.aws.com/content/3KTt3t3CddlEgFw79SfP6AgYEgD/deadline-first-i-built-letter-decoder-a-calm-agent-for-confusing-canadian-letters)). | El plazo primero, la cuenta atrás y la explicación en tu idioma ya los hacen varios. |
| 6 | **Faltas que Hablan** | 🟢 | Las piezas existen por separado: AttendAI (paper académico, foto de lista manuscrita → Excel) ([IJERT](https://www.ijert.org/attendai-automated-attendance-detection-ijertv15is060109)) y sistemas de alerta temprana sobre datos ya digitales ([EdTech](https://edtechmagazine.com/k12/article/2026/03/ai-attendance-tracking-how-technology-can-help-k-12-districts-combat-chronic-absenteeism-perfcon)). | No encontré la combinación: lista en papel → alerta de abandono explicable → mensaje a la familia. |
| 7 | **Olla Abierta** | 🟡 | PantryLink y Grabme en Devpost (necesidades en tiempo real y mapa con compromisos) ([Grabme](https://devpost.com/software/grabme)); mapa #ParandoLaOlla en Uruguay y despensas comunitarias de Filipinas ([Inquirer](https://newsinfo.inquirer.net/?p=1422657)); lista de necesidades de bancos de alimentos del Reino Unido ([App Store](https://apps.apple.com/in/app/foodbank/id807482869)). | Giro: el parte diario **por voz** de la coordinadora genera un stock tipado y un semáforo, y está hecho para ollas comunes. El mercado de dos lados ya existe. |
| 8 | **Libreta del Fiado** | 🔴 | DhanRakh (foto de libreta manuscrita → OCR) ([blog](https://dhanrakhapp.pages.dev/blog/notebook-scanner-digitize-hisab-kitab-india)); OkCredit ([App Store](https://apps.apple.com/us/app/id1488748286)); Treinta, que dice tener más de 7 M de negocios en LatAm ([App Store](https://apps.apple.com/MX/app/id1644703591)). | Ya lo reconoce el propio PM. |

### Ideas de UX (`r1-ux.md`)

| # | Idea | Color | Evidencia principal | Giro defendible / comentario |
|---|---|---|---|---|
| 1 | **Estoy Bien** | 🔴 | Still OK, con NFC en la nevera y aviso si falta el check-in ([App Store](https://apps.apple.com/us/app/id6758044028)); Zojirushi i-Pot desde 2001 ([Web Japan](https://web-japan.org/trends/11_tech-life/tec180215.html)); Snug ([App Store](https://apps.apple.com/app/id1122758716)); Doosri Raay, con check-in y escalera hasta el vecino sobre Step Functions ([builder.aws.com](https://builder.aws.com/content/3JbQlupOv8TQqXhSzZSA1UTYljR/doosri-raay-we-built-the-outsider-a-scam-app-whose-only-screen-for-the-parent-shows-no-warning)). | "Sin app para la persona mayor" es lo único que no confirmé en Still OK (la ficha no aclara si el toque necesita la app instalada). No basta como novedad. |
| 2 | **Puente** | 🔴 | Microsoft Translator, conversaciones con QR para reuniones de apoderados, cada uno en su idioma y en ambos sentidos ([Microsoft](https://www.microsoft.com/en-us/translator/education/parent-teacher-conferences/)); Wordly para escuelas ([Wordly](https://www.wordly.ai/school-translation)); Sanctuary en Devpost ([enlace](https://devpost.com/software/sanctuary-m05eq2)). | El resumen de acciones (fechas, montos, firmas) por idioma es un añadido, no un producto nuevo. |
| 3 | **La Voz de las Cosas** | 🟡 | MatterMark ([Product Hunt](https://www.producthunt.com/products/mattermark-2)), Kurios ([UCF](https://communication.ucf.edu/games-and-interactive-media/kurios/)), TagCraft y VoiceTag ([AppleVis](https://applevis.com/apps/ios/lifestyle/tagcraft)); Heirloom en Devpost (respuestas citando grabaciones originales, sin objetos) ([enlace](https://devpost.com/software/heirloom-rfb26m)). | Giro: "pregúntale a la casa" responde **reproduciendo el fragmento exacto de la voz original** y mezcla el saber práctico (calefón, llave del gas) con la memoria. Los existentes son álbumes por objeto, sin búsqueda transversal por voz. |
| 4 | **Relevo (QR en el pastillero)** | 🔴 | Lo mismo que PM-2: ElderLink, CareOps Handoff, Carelen. | El QR en el pastillero no cambia el veredicto. |
| 5 | **Lupa de Trámites** | 🟡 | FormFriend en Devpost ("translate and guide users through legal forms") ([enlace](https://devpost.com/software/formfriend)); Help Me Understand, foto → explicación con voz ([App Store](https://apps.apple.com/us/app/-/id6757769888)); PaperPal, prototipo de investigación para personas ciegas ([NSF PAR](https://par.nsf.gov//servlets/purl/10276486)). | Giro: casillas superpuestas **sobre el papel físico** campo a campo, con voz, y caché compartida de "formularios conocidos" (coste marginal ~0). No vi ese overlay en un producto público. |
| 6 | **Pulso** | 🟡 | Botón "huh?" de la U. de Michigan ([UMich](https://michigan.it.umich.edu/news/2018/02/09/the-huh-button)); alerta de confusión de Echo360 ([Inside Higher Ed](https://www.insidehighered.com/index%2ephp/node/56461)); Clarity, prototipo de Stanford ([Stanford](https://hci.stanford.edu/courses/cs147/2014/au/projects/information/clarity/files/paper[clarity])); Hapster ([arXiv](https://arxiv.org/html/2507.05605v1)). | Giro: el gesto de voltear el teléfono, pasivo y anónimo, sincronizado con la diapositiva. No encontré ese gesto. La categoría tiene más de 10 años. |
| 7 | **Sobremesa** | 🟡 | Libros de visitas de audio por QR sin alquilar teléfono (Wedibox) ([Wedibox](https://www.wedibox.com/features/audio-guestbook)); libro de tributo con audio de Memorygram ([Memorygram](https://memoirs.memorygram.com/tributes/memorial)); Storyworth Celebrations con QR en el evento ([Storyworth](https://welcome.storyworth.com/blog/collect-photos-and-stories-at-an-event-with-celebrations)). | Giro: mural **en vivo** proyectado con moderación y "disco" agrupado automáticamente por capítulos temáticos. Lo de grabar por QR ya está hecho. |
| 8 | **Poste** | 🔴 | Verona, 55.000 postes con QR ([Brady](https://www.brady.eu/case-studies/easy-public-asset-malfunction-reporting)); Snap Send Solve con QR en activos públicos ([Snap Send Solve](https://snapsendsolve.com/features/scan-send-solve)); Service Tag de Signify en luminarias ([Signify](https://signify.com/en-us/brands/product-highlights-new/products/technology/service-tag)). | Ya lo reconoce el propio UX. |

---

## Profundización en los top 3

### Top 3 de PM

**1. Constancia (🟢).** Qué hay alrededor y no es igual:
- Symplifica formaliza desde el empleador (contrato, nómina) y la trabajadora solo consulta
  ([App Store](https://apps.apple.com/us/app/id1625346067)).
- ANSES (Argentina) verifica aportes solo para empleo registrado
  ([iProfesional](https://www.iprofesional.com/economia/461353-como-consultar-en-anses-aportes-de-empleadas-domesticas-y-verificar-pagos-del-empleador)).
- KabadiWala emite recibos de entrega con QR, no historiales de ingresos.

Diferenciadores concretos para un juez de AWS (mi interpretación):
- **El libro verificable sin un servicio de ledger.** Hecho: AWS retiró Amazon QLDB el
  31/07/2025 y recomendó migrar a Aurora PostgreSQL; la historia verificable deja de vivir en la
  base de datos ([InfoQ](https://www.infoq.com/news/2024/07/aws-kill-qldb)). Interpretación: "una
  cadena de hashes sobre DynamoDB, recalculada en una Lambda pública, en free tier" responde a un
  hueco que AWS dejó. Es un buen titular para el artículo.
- **La co-firma bilateral como unidad de dato.** Un pago solo cuenta cuando lo confirman las dos
  partes. El certificado muestra cuántos pagos están co-firmados y cuántos son solo declarados.
  Ninguno de los adyacentes hace esa distinción.
- **Divulgación selectiva.** El arrendador ve los agregados (meses, testigos, rango de ingreso),
  no cada pago. Es privacidad desde el diseño y se demuestra con reglas de autorización de AppSync
  y Cognito.
- **El rojo en vivo de la demo.** Alterar un registro en DynamoDB y ver "cadena rota en el pago 41"
  es una prueba técnica, no una promesa del LLM.

**2. Relevo (🔴).** ElderLink es casi la misma idea, publicada en el Builder Center hace 11
semanas. Sus límites declarados: el Care Circle se guarda por dispositivo en el navegador, no hay
sincronización en tiempo real y la versión entregada corre con IA simulada porque no tuvo acceso a
Bedrock ([ElderLink](https://builder.aws.com/content/3Jarg4igg2oriKyhzbEraWZTIfA/elderlink-turning-a-caregivers-voice-note-into-a-record-you-can-trust)).

Si se insiste en esta idea, solo la ve nueva un juez si el foco pasa a algo que ElderLink no tiene:
- (a) el **parte "qué cambió desde tu último turno"** (un diff entre turnos), entregado en vivo por
  suscripción;
- (b) la **página para el médico** con la línea de tiempo de 30 días.

Interpretación: aun así parecerá "ElderLink bien terminado". Recomiendo no apostar por ella.

**3. Cotiza en Sitio (🔴).** PreventivAI ya hace voz o foto → PDF dentro de WhatsApp. Posibles
diferenciadores:
- un catálogo personal de precios que aprende de los presupuestos aceptados;
- un enlace de aceptación con aviso en vivo y estados (enviado, visto, aceptado).

No vi esas dos piezas confirmadas en los productos listados, pero son funciones, no una idea.
Interpretación: un juez lo leerá como "otro Jobber, en español". Como opción "segura" no aporta en
originalidad, que pesa el 25 %.

### Top 3 de UX

**1. Estoy Bien (🔴).** Still OK ya vende el NFC en la nevera y la alerta por ausencia. Doosri
Raay ya está en el Builder Center con check-in matinal y escalamiento hasta el vecino sobre Step
Functions. Detalles que le quedan:
- el uso de EventBridge Scheduler como "detector de silencio" (técnicamente elegante, pero un juez
  que vio Doosri Raay lo verá como una variante);
- un toque sin app ni login para la persona mayor (no confirmé si Still OK exige la app).

Si se quiere salvar, tendría que ir más allá del sí/no: por ejemplo, que el patrón de horas de los
toques detecte deriva (se levanta cada día más tarde) como señal temprana. Es lo que hace
Zojirushi con el hervidor y su gráfico comparativo
([ITmedia](https://www.itmedia.co.jp/pcuser/spv/2304/20/news077.html)), así que tampoco es nuevo.
Recomiendo descartarla como idea principal.

**2. Puente (🔴).** Microsoft Translator cubre gratis el caso exacto (reunión de apoderados, QR,
cada uno en su idioma y en los dos sentidos). Un matiz: en iOS solo admite entrada de texto, sin
voz ([Microsoft](https://www.microsoft.com/en-us/translator/education/parent-teacher-conferences/),
según el resumen del buscador). Wordly y Mote lo venden a distritos escolares. El único hueco
plausible es la **extracción de compromisos** (fechas, montos, firmas) por idioma al cerrar la
sala. Es un añadido, y el riesgo técnico (criollo haitiano no admitido como entrada en Transcribe,
según el propio documento de UX) sigue en pie. Recomiendo descartarla.

**3. La Voz de las Cosas (🟡).** Es la mejor posicionada del lote de UX. Los existentes tienen
poca tracción (MatterMark con 1 seguidor en Product Hunt; Kurios es un proyecto académico) y son
"álbum pegado a un objeto". Diferenciadores concretos para un juez de AWS (interpretación):
- **Responder con el fragmento exacto de la voz original.** Transcribe con marcas de tiempo por
  palabra, Bedrock solo elige qué grabación y qué segmento, y el navegador reproduce de `t=12.3s`
  a `t=19.8s`. No es RAG que genera texto: es recuperación que devuelve una voz humana. No vi eso
  en MatterMark, Kurios ni Heirloom (que cita fuentes, pero sin objetos físicos).
- **Una consulta sobre toda la casa, no un objeto a la vez.** "¿Dónde está la llave del gas?"
  responde con la voz del papá y la foto del sticker. Los existentes exigen escanear el objeto.
- **El saber práctico como caso del primer día.** Calefón, medidor, wifi: da valor antes de que
  haga falta la nostalgia. Un ángulo comercial posible (no validado) es el "manual de la casa en
  voz" cuando se vende o se alquila un inmueble.
- **Permisos por casa** con grupos de Cognito y un modo público explícito para objetos donados.
  Tiene relevancia técnica en Amplify.

---

## 3. Qué significa para nuestro producto (interpretación)

- **Tres ideas sobreviven con originalidad defendible: Constancia (🟢), Faltas que Hablan (🟢) y
  La Voz de las Cosas (🟡 con un giro fuerte).** Segunda Llave (🟡) tiene un giro real (preguntar
  a la persona suplantada), pero compite en un campo saturado dentro del propio Builder Center.
- **Los temas de mayores, cuidadores y estafas a padres están quemados ante este jurado.** En
  septiembre y octubre de 2026 hubo varios proyectos sobre Amplify con esos temas en el Builder
  Center (hallazgo 1). Si el primer filtro es una IA que lee el texto, es probable que los asocie.
- **Cinco de las seis ideas del top 3 de los dos agentes salen 🔴.** Solo se salvan Constancia y
  La Voz de las Cosas. Conviene rehacer el ranking con la originalidad como filtro previo, no como
  uno de cuatro criterios empatados.
- El patrón "objeto físico + URL sin login" que propone UX no es nuevo por sí mismo (Still OK,
  Verona, MatterMark). Solo vale con un giro en lo que pasa después del escaneo.

## 4. Lo que no pudimos confirmar

- El contenido completo de las páginas de Devpost (respondieron 403): CareOps Handoff, PaySlip,
  SkillLink, FormFriend, Grabme, PantryLink y Sanctuary. Las describo según el resumen del
  buscador.
- Si Still OK exige tener la app instalada para el toque NFC, o si funciona con una URL sin app.
- Si KinShieldGuard sigue publicada (su URL de App Store dio 404) y cómo es exactamente su flujo
  de "verificar con la familia".
- Si Microsoft Translator sigue ofreciendo hoy las conversaciones multidispositivo (las páginas
  existen, pero no vi fecha de vigencia).
- Si algún producto de LatAm emite historiales de ingreso co-firmados para trabajo en efectivo.
  Busqué en español e inglés, pero no en portugués (Brasil), así que podría haber algo.
- Para Faltas que Hablan: no busqué en catálogos ministeriales de LatAm (por ejemplo, los SAT de
  Chile, Perú o México) si alguno acepta fotos de listas en papel.
- Las cifras de tracción de los competidores (usuarios, ingresos) son las que declaran los
  fabricantes en sus fichas, sin verificar.
