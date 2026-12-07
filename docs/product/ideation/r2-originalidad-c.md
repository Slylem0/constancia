# Ronda 2 de ideación: chequeo de originalidad (C) de las ideas de Hermes

Autor: subagente investigador · Fecha: 2026-12-07 · Estado: borrador para Pablo

## 1. Pregunta investigada

¿Existen ya productos, apps o proyectos de hackathon (con énfasis en el AWS Builder Center 2026)
que hagan lo mismo, o casi, que las 8 ideas de `r1-hermes.md`? Para cada idea: 🟢 fresca,
🟡 existe pero con un giro defendible, 🔴 ya hecha. Además, comparar *Unforged* (Builder Center)
con Entrega reversible y Acta Espejo.

**Método y límites.** Unas 15 búsquedas y lecturas de páginas, sumadas a lo ya visto en los
informes A y B. Casi toda la evidencia de apps viene de fichas de App Store y Product Hunt, es
decir, de lo que dice el fabricante. Un 🟢 quiere decir "no lo encontré".

---

## 2. Hallazgos clave

1. **Unforged está en el Builder Center: es un proyecto de "Zero to Shipped" publicado el
   02/10/2026.**
   ([builder.aws.com](https://builder.aws.com/content/3JztvFTHp1kaXp1h1nDiCkKltr4/a-payment-screenshot-is-a-picture-here-is-how-i-made-the-banks-signed-email-the-judge))
   - **Problema:** el vendedor que cobra por UPI solo tiene la captura del comprador, que se
     puede editar o reutilizar.
   - **Flujo:** verifica la firma DKIM del correo de abono del banco contra la clave pública del
     dominio y cruza importe y beneficiario con la captura (leída con Textract). Cada abono se
     reclama una sola vez (Aurora DSQL). Cada recibo lo firma AWS KMS (ECDSA P-256) y se puede
     verificar en el navegador.
   - Los recibos forman un **libro encadenado por hashes**.
   - Es **unilateral**, centrado en el vendedor, y no tiene historial de versiones ni de
     disputas.
   - El mismo día salió *PayProof AI*, verificación de pagos antes de pagar para cuentas por
     pagar, con controles deterministas primero y la IA solo como asesora
     ([builder.aws.com](https://builder.aws.com/content/3JaYKZ4W0MP4MpW7DLAi2Ybjx7h/payproof-ai-building-an-evidence-first-pre-payment-verification-system-on-aws)).
2. **El acta de entrada y salida de un arriendo, comparada y co-firmada por las dos partes, ya
   existe.**
   - *Tenant Trace* promete co-firma de la contraparte ("your landlord or tenant signs, or
     declines with a reason") e informe comparativo
     ([App Store](https://apps.apple.com/app/id6764883731)).
   - Según el resumen del buscador, *SnapHome* ofrece comparación entrada/salida con IA y firma
     digital.
   - *DepositProof* ofrece mediación de descuentos del depósito
     ([App Store](https://apps.apple.com/app/depositproof/id6744071134)).
3. **La aprobación de entregables freelance por versión, con sello de tiempo y hash, ya es una
   categoría.**
   - *Signoff*, "the Approve button for freelancers", obliga a aprobar o pedir cambios
     ([Product Hunt](https://www.producthunt.com/products/signoff-2)).
   - *ProofSent*: enlace, aprobación y prueba con sello de tiempo
     ([Product Hunt](https://www.producthunt.com/products/proofsent-client-approval-timestamped/reviews)).
   - *ProofSnap*: hash SHA-256 de entregables
     ([ProofSnap](https://getproofsnap.com/freelancer-proof-of-delivery.html)).
   - *HashStamp*: libro append-only encadenado ([HashStamp](https://hashstamp.pages.dev/)).
   - Según el resumen del buscador, *Relvo* bloquea el registro tras la aprobación.
4. **Los gestores de garantías con foto del ticket, número de serie, recordatorios y bitácora de
   reclamos se cuentan por decenas.** Por ejemplo, *Valid* con historial de reclamos
   ([App Store](https://apps.apple.com/us/app/-/id6760669094)) y *CoverKeep*, que redacta el correo
   de reclamo ([App Store](https://apps.apple.com/app/id6764136941)).
5. **Los trámites de pasaporte en Colombia y de certificado de bachillerato en México ya tienen
   guía oficial y editorial.**
   - La Cancillería publica requisitos y repite que la cita es gratuita y sin intermediarios
     ([Cancillería](https://cancilleria.gov.co/sala-de-prensa/noticias/conozca-el-proceso-para-sacar-el-pasaporte-recuerde-que-no-necesita-intermediarios)).
   - La DGB/SEP publica manuales de duplicado y autenticación
     ([DGB](https://dgb.sep.gob.mx/storage/recursos/tramites-y-servicios/XsTEKVRmh4-Guia-autenticacion-de-certificado-de-estudios-1.pdf)).
   - Mextudia ya ordena el duplicado por subsistema (DGB, Acuerdo 286, COBACH, Prepa en Línea)
     ([Mextudia](https://mextudia.com/duplicado-certificado-de-bachillerato/?amp=1)).
6. **No encontré una bitácora vecinal de cortes de luz pensada como expediente de reclamo.** Hay
   alertas y mapas de cortes:
   - Nextdoor, con alertas de cortes por barrio
     ([Nextdoor](https://about.nextdoor.com/press-releases/product-news/new-nextdoor-feature-connects-neighbors-nationwide-with-localized-power-outage-alerts-alongside-anticipated-summer-heat));
   - Ting, con sensores ([Ting](https://www.tingfire.com/blog/interactive-power-outage-maps/));
   - LineAlert, para reportar daños a la distribuidora
     ([App Store](https://apps.apple.com/us/app/linealert/id6478661397)).
7. **Tampoco encontré un registro bilateral de "monto prometido contra monto cobrado" en remesas.**
   Monito compara cotizaciones de más de 100 proveedores, que son precios anunciados, no recibos
   confirmados ([Monito](https://www.monito.com/en/about-monito)). Para el proceso creativo,
   *TimeProof* ya hace hash y sello de tiempo por hito (concepto, borrador, revisión, final)
   ([TimeProof](https://timeproof-dapp.pages.dev/ai-authenticity/ai-art-authenticity)).

---

## Clasificación idea por idea

| # | Idea | Color | Evidencia principal | Giro defendible / comentario |
|---|---|---|---|---|
| 1 | **Acta Espejo** | 🔴 | Tenant Trace, co-firma y comparación ([App Store](https://apps.apple.com/app/id6764883731)); DepositProof ([App Store](https://apps.apple.com/app/depositproof/id6744071134)); TenantInspect ([App Store](https://apps.apple.com/app/id6450515110)); guía de Matterport sobre fotos con mismo ángulo y secuencia ([Matterport](https://matterport.com/blog/reduce-security-deposit-disputes)). | Aceptar o disputar por ítem con las dos posturas guardadas es apenas más fino que el "firma o rechaza con motivo" de Tenant Trace. La superposición de fotos del mismo ángulo también existe. |
| 2 | **Corte con memoria** | 🟡 | Nextdoor, Ting, LineAlert, apps de las distribuidoras (hallazgo 6). | Giro: **expediente colectivo con grados de corroboración y folios oficiales** para reclamar, no un mapa de "hay corte". No lo encontré. Riesgo: una comunidad pequeña tiene que alimentarlo. |
| 3 | **El folio antes de la fila** | 🔴 | Guías oficiales de la Cancillería y campañas contra tramitadores ([Cancillería](https://cancilleria.gov.co/sala-de-prensa/noticias/las-citas-para-nuestros-tramites-son-gratuitas-y-no-requieren-intermediarios-el-mensaje-de-la-cancilleria-los-ciudadanos-dentro-y-fuera-del-pais)). | Una checklist y una guía de una sede ya existen. El registro de fallos del portal es un añadido. El propio Hermes la puntúa 3/5. |
| 4 | **Ruta de certificado** | 🔴 | Manuales de la DGB/SEP ([DGB](https://dgb.sep.gob.mx/storage/recursos/2023/10/MrDsfcrMYV-MANUAL-PARA-LA-EMISION-DE-DUPLICADOS-DE-CERTIFICADOS-DE-TERMINACION-DE-ESTUDIOS-EMITIDOS-DE-PERIODOS-ANTERIORES-AL-CICLO-ESCOLAR.pdf)); Mextudia por subsistema ([Mextudia](https://mextudia.com/duplicado-certificado-de-bachillerato/?amp=1)). | La fecha de verificación por paso y el botón "ruta desactualizada" son funciones de un gestor de contenidos, no una idea nueva. Además cae en el tema saturado de "trámites y cartas oficiales" (informe B). |
| 5 | **Ticket a tiempo** | 🔴 | Valid, CoverKeep, Warrantly, WarrantyVault y otras decenas (hallazgo 4). | Ya lo reconoce Hermes (originalidad 2/5). |
| 6 | **Entrega reversible** | 🔴 | Signoff ([Product Hunt](https://www.producthunt.com/products/signoff-2)), ProofSent, ProofSnap, HashStamp (hallazgo 3); en el Builder Center, Unforged usa el mismo patrón de recibo verificable más libro encadenado. | Acuse por versión, hash, aprobar o pedir cambios y cronología exportable: todo está publicado. |
| 7 | **Taller de origen** | 🟡 | TimeProof, hash por hito ([TimeProof](https://timeproof-dapp.pages.dev/ai-authenticity/ai-art-authenticity)); timelapse de Procreate; Artwork Archive ([Artwork Archive](https://www.artworkarchive.com/blog/artists-keep-detailed-notes-they-re-more-important-than-you-think)). | Giro: **revelación gradual expresiva** (decisiones de diseño narradas y vista para seguidores), no una prueba legal. Es débil: un artículo advierte que los agentes de IA ya pueden falsificar procesos trazo a trazo ([explainx](https://explainx.ai/blog/ai-agents-hand-drawing-fake-timelapse-proof-2026)). |
| 8 | **Lo que llega a casa** | 🟡 | Monito y Wise comparan cotizaciones (hallazgo 7). No encontré registro de lo realmente recibido confirmado por el receptor. | Giro: la cifra **la confirma el receptor**, no el proveedor. Hay hueco, pero los datos solo valen con volumen y el propio Hermes la descarta. |

---

## Comparación pedida: Unforged contra Entrega reversible y Acta Espejo

| Dimensión | Unforged (Builder Center, 02/10/2026) | Entrega reversible | Acta Espejo |
|---|---|---|---|
| Qué se prueba | Que un pago existió (correo del banco con firma DKIM) | Que una versión se entregó y se aceptó o devolvió | Estado de un objeto a la entrada y a la salida |
| Raíz de confianza | **Externa y criptográfica**: la clave DKIM del banco, publicada en su DNS | Interna: hash del archivo y acuse de la otra parte | Interna: dos fotos y la postura de cada parte |
| Partes | Unilateral (vendedor); el comprador solo puede verificar el recibo | Bilateral (freelance y cliente) | Bilateral (inquilina y arrendador) |
| Integridad | Reclamar una sola vez (Aurora DSQL) + recibo firmado con KMS + libro encadenado | Registro append-only lógico + hash por versión | Historial de desacuerdo por ítem |
| Disputas e historial | No los tiene | Sí (la diferencia queda visible) | Sí (las dos posturas, sin veredicto) |
| Competencia fuera de AWS | Poca vista | Mucha (Signoff, ProofSent, ProofSnap, HashStamp) | Mucha (Tenant Trace, DepositProof) |

**Lectura (interpretación).**
- **Patrón compartido.** Unforged ya mostró en el Builder Center el patrón "evidencia específica →
  recibo verificable → libro encadenado". Entrega reversible repite ese patrón técnico sin la
  parte fuerte de Unforged (la raíz de confianza externa, el DKIM). Encima entra en una categoría
  de productos ya poblada. Ante un juez que haya visto Unforged, se lee como una versión más débil.
- **Acta Espejo se diferencia de Unforged**: es bilateral y guarda el desacuerdo. Pero esa
  diferencia la cubren Tenant Trace y similares fuera de AWS.
- **Efecto sobre Constancia (informe A).** La "cadena de hashes verificable en el navegador" ya no
  es novedad técnica en el Builder Center, porque Unforged la tiene, y además con firma KMS. Lo
  que sigue siendo propio de Constancia es lo que Unforged no hace:
  - **co-firma bilateral** de cada pago;
  - **historial longitudinal** de meses de pagos, convertido en un certificado de ingresos;
  - **divulgación selectiva** al verificador.
  Si se elige Constancia, el artículo debería citar Unforged y explicar en qué se diferencia, en
  lugar de presentar la cadena de hashes como el "wow" técnico.
- **Idea derivada, no validada.** Unforged sugiere un ángulo: usar una **raíz de confianza
  externa** cuando exista. Por ejemplo, un pago por Yape o Pix que llega con correo firmado del
  banco podría subir el nivel de verificación de un pago en Constancia. Habría que comprobar si
  esos bancos firman con DKIM sus avisos de abono; no lo verifiqué.

## 3. Qué significa para nuestro producto (interpretación)

- Ninguna idea de Hermes sale 🟢. Las tres 🟡 (Corte con memoria, Taller de origen y Lo que llega
  a casa) tienen giros reales, pero el impacto de cada una depende de que muchas personas aporten
  datos, cosa difícil de demostrar en 4 semanas.
- El top 3 de Hermes (Acta Espejo, Entrega reversible, Corte con memoria) cae en dos de tres: las
  dos primeras salen 🔴. Si alguna sobrevive, es Corte con memoria.
- Hay un **tema saturado nuevo para la lista negra** del informe B: *verificación de pagos y de
  evidencias con hashes o recibos firmados* (Unforged, PayProof AI).
- La conclusión de los tres informes se mantiene. Lo que resiste es un **protocolo entre personas
  que garantiza la arquitectura**, en un dominio que el Builder Center no ha tocado. Con lo visto,
  los mejores candidatos son Constancia, Paso de Hoy y La Voz de las Cosas. A Constancia ahora le
  hace falta un diferenciador frente a Unforged.

## 4. Lo que no pudimos confirmar

- El funcionamiento real de Tenant Trace, SnapHome, Signoff, Relvo y ProofSent más allá de sus
  fichas. No pude confirmar la URL de SnapHome.
- Si Unforged ganó algo en Zero to Shipped (la pestaña de ganadores estaba vacía cuando la
  consulté).
- Si existen en Chile herramientas ciudadanas de bitácora de cortes vinculadas a reclamos ante la
  SEC (Superintendencia de Electricidad y Combustibles). No busqué en el sitio de la SEC.
- Si los bancos de Perú o Brasil firman con DKIM los avisos de abono (relevante para la idea
  derivada).
- No revisé Devpost ni GitHub a fondo para estas 8 ideas; la búsqueda se centró en el Builder
  Center, las tiendas de apps y Product Hunt.
