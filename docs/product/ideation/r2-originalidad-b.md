# Ronda 2 de ideación: chequeo de originalidad (B) de las ideas de Codex

Autor: subagente investigador · Fecha: 2026-12-07 · Estado: borrador para Pablo

## 1. Pregunta investigada

¿Existen ya productos, apps o proyectos de hackathon (con énfasis en el AWS Builder Center 2026 y
en proyectos sobre Amplify) que hagan lo mismo, o casi, que las 8 ideas de `r1-codex.md`? Para
cada idea: 🟢 fresca, 🟡 existe pero con un giro defendible, 🔴 ya hecha. Al final, una lista de
temas saturados en el Builder Center para usarla como lista negra.

**Método y límites.** Unas 25 búsquedas y lecturas de páginas, sumadas a lo ya visto en
`r2-originalidad-a.md`.
- Devpost bloquea la lectura directa (403), así que de sus proyectos solo tengo la descripción del
  buscador. Tampoco pude leer la galería del Amazon Nova AI Hackathon (403).
- La pestaña de ganadores del hackathon "Zero to Shipped" del Builder Center no muestra proyectos.
- Las fichas de tiendas de apps son texto del propio fabricante.
- Un 🟢 quiere decir "no lo encontré", no "no existe".

---

## 2. Hallazgos clave

1. **"Foto de referencia de un espacio listo → qué falta ahora" ya es un proyecto de Devpost.**
   *CheckBack* convierte una foto de referencia en un estándar visual reutilizable y marca lo que
   falta comparando con una captura nueva mediante un modelo de visión. También pide una mejor
   captura si la imagen es ambigua ([Devpost](https://devpost.com/software/checkback), según el
   resumen del buscador). El mismo patrón aparece en *OrderLens* (bandeja contra pedido) y
   *KitProof* ([Devpost](https://devpost.com/software/orderlens),
   [Devpost](https://devpost.com/software/kitproof)). Afecta de lleno a **Último Atril**.
2. **Buscar por foto en qué cajón está una pieza ya es una app.** *WhichDrawer* deja fotografiar
   objetos, asignarlos a cajones y buscar "por nombre o por una foto del objeto" con búsqueda de
   imagen por IA ([App Store](https://apps.apple.com/app/whichdrawer/id6757281867)). Para espacios
   compartidos, *LogInvent* (NYU Abu Dhabi) etiqueta contenedores con fotos de estado
   ([NYUAD](https://nyuad.io/en/projects/log-invent)). Afecta a **Cajón Común**.
3. **Convertir un sonido en aviso visual en otro dispositivo, para personas sordas, ya existe.**
   *Visualfy Home* reconoce sonidos como el timbre y los envía como alertas visuales o vibratorias
   a móviles, bombillas o pulseras conectadas
   ([App Store](https://apps.apple.com/es/app/visualfy/id1239331584?l=en-GB)). iOS trae
   Reconocimiento de sonidos ([Apple](https://support.apple.com/guide/iphone/use-sound-recognition-iphf2dc33312/ios)).
   En el Builder Center hay varios proyectos para personas sordas (hallazgo 7). Afecta a
   **Timbre Prestado**.
4. **El estado en tiempo real de accesos para silla de ruedas existe en transporte, pero sin
   caducidad.**
   - El MTA publica el estado de ascensores en vivo, con alertas y un feed para desarrolladores
     ([MTA](https://www.mta.info/elevator-escalator-status)).
   - Usuarios y la prensa dicen que esos datos a menudo están incompletos o desactualizados
     ([amNY](https://www.amny.com/opinion/editorial/disabled-mta-riders-stranded-by-lack-of-access-1.13615262)).
   - No encontré un mecanismo donde el estado **caduque a "sin confirmar"** y la reapertura exija
     evidencia. Ese es el giro de **Paso de Hoy**.
5. **La inspección automática de la impresión contra el arte aprobado es una industria madura,
   pero en plano.** GlobalVision escanea muestras impresas y las compara píxel a píxel con el
   original ([GlobalVision](https://globalvision.co/print-inspection/)). Usa escáneres
   certificados, no fotos del envase ya armado. No encontré herramientas que verifiquen **qué texto
   cae en la unión o pliegue** del objeto fabricado. Ese es el giro de **Prueba de Mesa**.
6. **Practicar ritmo con medición de tiempos existe; usar el gesto grabado del docente como
   plantilla compartible no lo encontré.**
   - *DrumCoach* (GitHub) mide tiempos por micrófono en el navegador, sin cuentas ni enlaces
     ([GitHub](https://github.com/nigelfds/drumcoach)).
   - *Metronome Hero* compara tiempos en grupo en vivo, según el resumen del buscador.
   - Afecta a **Patio a Compás**.
7. **En el Builder Center de 2026 hay muchos proyectos sobre Amplify en temas sociales
   "obvios".** Mayores y cuidadores, estafas, cartas oficiales, lengua de señas y sordera,
   traducción de clases, tutores educativos (detalle en la sección final). No vi ninguno sobre
   teatro, imprentas, panaderías, ritmo, reparación comunitaria ni barreras de accesibilidad
   física. Eso favorece a las ideas de Codex en originalidad, aunque no garantiza que no existan.

---

## Clasificación idea por idea

| # | Idea | Color | Evidencia principal | Giro defendible / comentario |
|---|---|---|---|---|
| 1 | **Cajón Común** | 🔴 | WhichDrawer, foto → cajón ([App Store](https://apps.apple.com/app/whichdrawer/id6757281867)); Workshop AI ([App Store](https://apps.apple.com/us/app/-/id6755446543)); Store & Forget ([Product Hunt](https://www.producthunt.com/products/store-forget)); LogInvent para espacios compartidos ([NYUAD](https://nyuad.io/en/projects/log-invent)). | El momento demo (la foto lleva al cajón B2) ya lo hace WhichDrawer. Lo que queda (stock compartido entre mesas, reserva con escritura condicional, cotejo de medida) son funciones. Ningún resultado combina **piezas donadas sin referencia** + **taller comunitario**, pero no basta para que un juez lo vea nuevo. |
| 2 | **Último Atril** | 🔴 | CheckBack ([Devpost](https://devpost.com/software/checkback)), OrderLens ([Devpost](https://devpost.com/software/orderlens)), KitProof ([Devpost](https://devpost.com/software/kitproof)), Assembly Audit ([Devpost](https://devpost.com/software/aerotoxs)). En teatro, PropDrop solo organiza fotos ([App Store](https://apps.apple.com/ca/app/propdrop/id1565884910)). | El mecanismo (foto de referencia contra foto actual → lista de faltantes) está hecho y documentado en hackathons. El contexto teatral es nuevo; el mecanismo no. |
| 3 | **Paso de Hoy** | 🟡 | Estado de ascensores del MTA ([MTA](https://www.mta.info/elevator-escalator-status)); Wheely NYC y Transit ([Medium](https://medium.com/transit-new-york/theres-not-an-app-for-that-83fbdadedd7b)); mapas colaborativos como AccessNow ([App Store](https://apps.apple.com/app/accessnow/id1485306841)) y Project Sidewalk (citado por Codex). | Giro: **el estado caduca**. Con EventBridge Scheduler, el aviso pasa a "sin confirmar" si nadie revisa, y reabrir exige una segunda evidencia fotográfica. Responde al problema documentado de datos desactualizados y no lo encontré implementado. |
| 4 | **Sello a Tiempo** | 🟢 | Apps de franjas de recogida (Zapiet, Bloom y otras en Shopify) ([Shopify](https://apps.shopify.com/bloom-pickup-and-delivery)); avisos de pedido listo por SMS ([TablesReady](https://www.tablesready.com/industry/bakery-order-ready-notification-app/)). Nada que parta de la **foto del cartel corregido a mano** para reconciliar reservas. | Fresca en el flujo, pero el impacto es bajo y un selector de horario resuelve casi lo mismo (lo dice el propio Codex). Originalidad alta, valor dudoso. |
| 5 | **Patio a Compás** | 🟡 | DrumCoach ([GitHub](https://github.com/nigelfds/drumcoach)); GrooveSteps ([DEV](https://dev.to/joseph_anady_214bacedf939/building-a-real-time-offline-drum-trainer-in-the-browser-with-web-audio-and-web-midi-5clk)); Metronome Hero con Band Sync (según el resumen del buscador). | Giro: la referencia es **la interpretación grabada de la docente**, con sus variaciones, compartida por enlace. No es un metrónomo ni una partitura. Además clasifica dos timbres (mesa y palma) en el navegador. |
| 6 | **Prueba de Mesa** | 🟡 | GlobalVision, inspección de la impresión contra el arte ([GlobalVision](https://globalvision.co/print-inspection/)); PageProof y Approval Studio para aprobar empaques ([PageProof](https://pageproof.com/packaging-approval-software)); guías que dicen que una prueba plana no muestra cómo se comporta el pliegue ([4over4](https://v2.4over4.com/guide/how-to-check-a-packaging-print-proof-before-approval)). | Giro: la evidencia es **la primera unidad fabricada, fotografiada girando**, y la IA detecta qué texto queda en la unión. La aprobación del cliente queda ligada a esa versión. La inspección industrial existe (cara, con escáner y en plano). |
| 7 | **Turno Espejo** | 🟡 | Soniox para traspasos de turno de enfermería en más de 60 idiomas ([Soniox](https://soniox.com/soniox-app/for/nurses-shift-handoff-transcription)); Shift Voice, voz → tareas, solo en inglés ([App Store](https://apps.apple.com/us/app/shift-voice/id6760601078)); un blog de proveedor recomienda la relectura de cifras por traductor ([Felo](https://felo.me/blog/voice-translation-app-work-and-study)). | Giro: **relectura cerrada entre dos idiomas**. La receptora repite lo que entendió, el sistema compara campos de forma determinista y bloquea la publicación si hay discrepancia. No vi ningún producto que lo haga. La práctica de relectura es antigua (aviación, salud); la novedad es automatizarla en dos idiomas. |
| 8 | **Timbre Prestado** | 🔴 | Visualfy Home ([App Store](https://apps.apple.com/es/app/visualfy/id1239331584?l=en-GB)); Sound Alert/Braci ([App Store](https://apps.apple.com/us/app/sound-alert/id1126014754)); Reconocimiento de sonidos de iOS ([Apple](https://support.apple.com/guide/iphone/use-sound-recognition-iphf2dc33312/ios)); Bridge en el Builder Center, para visitantes sordos en mostradores ([builder.aws.com](https://builder.aws.com/content/3Jb01b48pYvG3HMBAFFr0Vj678F/bridge-a-serverless-communication-tool-for-deaf-visitors-at-service-counters)). | Detectar un sonido y relevarlo a otro dispositivo ya existe. La confirmación de recepción es una función. Coincide con el descarte del propio Codex. |

---

## 3. Qué significa para nuestro producto (interpretación)

- **El top 3 de Codex cae con fuerza:** sus ideas 1 y 2 (Cajón Común y Último Atril) salen 🔴,
  porque el momento "wow" de cada una ya está construido (WhichDrawer, CheckBack). Solo **Paso de
  Hoy** sobrevive, y es la mejor de este archivo. El giro (estado que caduca + evidencia para
  reabrir) es arquitectónico: lo hace EventBridge Scheduler, no la IA. Un juez de AWS lo puede
  reconocer como uso creativo del servicio.
- **Las 🟡 más defendibles de este lote son Turno Espejo y Prueba de Mesa.** Las dos tienen un
  mecanismo de verificación que no es un "wrapper de LLM": un diff determinista de campos y una
  versión congelada ligada a la evidencia física. Sus usuarios son de nicho (cooperativa de
  escenografía, imprenta rápida), lo que puede costar puntos de impacto.
- **Patrón común con Constancia (informe A):** las ideas que mejor resisten tienen un
  **protocolo de verificación entre personas** respaldado por la arquitectura (co-firma, doble
  confirmación, caducidad). Con la IA solo como ayuda, son difíciles de copiar en un fin de semana
  de hackathon y se alejan de los temas saturados.
- Sello a Tiempo es 🟢, pero originalidad sin dolor fuerte no gana: el impacto vale el 25 %.

## 4. Lo que no pudimos confirmar

- El contenido completo de CheckBack, OrderLens, KitProof y demás proyectos de Devpost (403).
  Tampoco su fecha ni de qué hackathon son.
- Los proyectos y ganadores del Amazon Nova AI Hackathon (feb–mar 2026) y de "Zero to Shipped"
  (sep–oct 2026): la galería y la pestaña de ganadores no se pudieron leer o estaban vacías.
- Si Visualfy Home funciona entre salas distintas con el micrófono en otra habitación (la ficha no
  lo aclara).
- Si Metronome Hero permite grabar la interpretación de un docente como plantilla (solo vi el
  resumen del buscador).
- Herramientas de pruebas de empaque que acepten fotos de móvil del envase armado: no encontré
  ninguna, pero no revisé a fondo los catálogos de Esko ni de PageProof.

---

## Lista negra: temas saturados en el AWS Builder Center (2026)

Temas en los que ya vi varios proyectos publicados en el Builder Center, casi todos con Amplify
Hosting y Bedrock. Si una idea cae aquí, el primer filtro (una IA que lee el texto) probablemente
la asocie con trabajos anteriores. Solo listo lo que vi con enlace; no es un censo completo.

| Tema | Proyectos vistos en el Builder Center (2026) |
|---|---|
| **Cuidado de mayores y cuidadores familiares; notas de voz → registro de cuidados** | ElderLink ([enlace](https://builder.aws.com/content/3Jarg4igg2oriKyhzbEraWZTIfA/elderlink-turning-a-caregivers-voice-note-into-a-record-you-can-trust)), CogniTrace, compañero de voz para demencia ([enlace](https://builder.aws.com/content/3JaVNCFIVc480lf2EFvF7ZqW5gT/cognitrace-a-voice-first-ai-companion-for-cognitive-care-for-dementia-patients)) |
| **Check-in diario de mayores que viven solos y escalamiento a familia y vecinos** | Doosri Raay ([enlace](https://builder.aws.com/content/3JbQlupOv8TQqXhSzZSA1UTYljR/doosri-raay-we-built-the-outsider-a-scam-app-whose-only-screen-for-the-parent-shows-no-warning)) |
| **Estafas a padres y mayores; detector de mensajes o capturas sospechosas** | ScamTrace ([enlace](https://builder.aws.com/content/3JbExjKZXaeWKflU3d9Uf5uTJyz/building-scamtrace-an-ai-powered-scam-detection-platform-on-aws)), Raksha ([enlace](https://builder.aws.com/content/3JaXJDoVJjDmIQnKzN894bvUFUb/raksha)), Is this legit? ([enlace](https://builder.aws.com/content/3KTjrh8fP3oSp3SgEVKnYgp67Q2/is-this-legit-a-scam-checker-my-parents-can-actually-use)), Doosri Raay |
| **Cartas oficiales y avisos públicos explicados en lenguaje simple** | Letter Decoder ([enlace](https://builder.aws.com/content/3KTt3t3CddlEgFw79SfP6AgYEgD/deadline-first-i-built-letter-decoder-a-calm-agent-for-confusing-canadian-letters)), Notice, Made Simple, avisos cívicos en bengalí y telugu ([enlace](https://builder.aws.com/content/3JZzl9VBUolKkJ1ybEo4IXlPpTi/notice-made-simple)) |
| **Lengua de señas y personas sordas** | SignSafe AI ([enlace](https://builder.aws.com/content/3JYQfCbqHM8gtkQJsqxBDxFpAz7/building-signsafe-ai-cloud-native-trilingual-isl-tutor-and-disaster-rescue-with-aws)), Bridge ([enlace](https://builder.aws.com/content/3Jb01b48pYvG3HMBAFFr0Vj678F/bridge-a-serverless-communication-tool-for-deaf-visitors-at-service-counters)), SignBridge AI ([enlace](https://builder.aws.com/content/3JakWfSCBkGowr3G7mIROI3bfaM/signbridge-ai-real-time-sign-language-communication-companion)) |
| **Traducción y transcripción de clases o conversaciones en vivo** | Equalize ([enlace](https://builder.aws.com/content/3JavB4wlRASfygXs7IWkjb1ghPY/equalize-breaking-down-language-barriers-in-education-with-aws)), VoxBuddy ([enlace](https://builder.aws.com/content/3JathTiWTE9ixfapTbiOF95tTMY/building-voxbuddy-with-aws-real-time-conversational-ai-and-speech-translation)) |
| **Tutores y plataformas educativas con IA** | STEM-Connect ([enlace](https://builder.aws.com/content/3IZP2SHqL2CbHif2BhFHnpJXU6z/weekend-showcase-challenge-stem-connect)), Back Bench AI ([enlace](https://builder.aws.com/content/3HtJlIZi6TdGRMEhS1KCNUlFYow/weekend-creative-challenge-back-bench-ai)), SignSafe (tutor de señas) |
| **Productividad personal y priorización de tareas** | DeadlineForge AI ([enlace](https://builder.aws.com/content/3HGVcMcmoTpLttdcDjrBAwS6dbZ/weekend-annoying-task-challenge-deadline-forge-ai)) |
| **Generadores de ideas o historias con IA** | HackSprint AI ([enlace](https://builder.aws.com/content/3HuzOm4BmGTIFmxhm7YFJA5HCQo/weekend-creative-challenge-hack-sprint-ai)), PlotTwist ([enlace](https://builder.aws.com/content/3Htsy4peRGUEpfnbge8WCmVTIpq/weekend-creative-challenge-plot-twist)) |
| **Auditoría de accesibilidad web (WCAG)** | AuraAudit ([enlace](https://builder.aws.com/content/3IX5Wgy2wg1QfCKIlgUMp75R1Em/weekend-showcase-challenge-aura-audit)) |
| **Trabajadores informales con recibos o comprobantes por QR** (adyacente; un solo caso) | KabadiWala ([enlace](https://builder.aws.com/content/3KYPJML5fy5g16EkoqRaSwo18S3/i-knew-nothing-about-aws-or-teamwork-until-kabadiwala-happened)) |

Fuera del Builder Center, pero muy repetidos en Devpost y tiendas de apps:
- "foto de referencia → qué falta" (CheckBack, OrderLens, KitProof);
- check-in diario para quien vive solo (decenas de apps: Still OK, Snug, I'm Alive, Corlo);
- explicadores de cartas (Postera, xPlainly, Explicame).

**Contexto de los hackathons vistos.**
- First Commit (WeMakeDevs × AWS, 17–20/09/2026) pedía publicar el write-up en el Builder Center
  ([WeMakeDevs](https://www.wemakedevs.org/aws/first-commit)). Eso explica la densidad de
  proyectos estudiantiles de septiembre de 2026.
- Zero to Shipped se celebró del 18/09 al 02/10/2026
  ([builder.aws.com](https://builder.aws.com/build/hackathons/e83e84e5-4f4c-383b-bbe9-4a15ac195d55)).
- El Amazon Nova AI Hackathon fue del 02/02 al 16/03/2026
  ([builder.aws.com](https://builder.aws.com/content/38zSJWK4FkDqvJDwnQ0n9nqKvSx/announcing-amazon-nova-ai-hackathon-turn-your-ideas-into-reality)).
