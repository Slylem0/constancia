# ADR-002: Arquitectura de Constancia sobre el nuevo Amplify (Gen 3), plan Basic

- Estado: aceptada (Pablo, 2026-12-07)
- Fecha: 2026-12-07

> Depende de ADR-001 (plataforma), que tampoco está aceptado todavía. El diseño detallado está en
> `docs/architecture.md`; este ADR recoge **qué se decide y por qué**. Las capacidades de Gen 3 se
> citan de la guía oficial, consultada el 2026-12-07.
> **[NO CONFIRMADO]** = no está en una fuente primaria. **[INFERENCIA]** = razonamiento nuestro.

## Contexto

Elegimos **Constancia**: un historial de pagos en efectivo que confirman la trabajadora y su
empleadora (testigo), convertido en una constancia con QR que verifica un tercero sin cuenta
(`docs/product/ideation/r1-pm.md`). Hay que fijar la arquitectura antes de aprobar las specs
001–007, que están en borrador. Dos críticas condicionan el diseño:

- **Codex (`r3-codex.md`):** el verde del QR mezcla integridad, identidad y aceptación; una cadena
  de hashes sin ancla externa se puede recalcular; dos cuentas pueden coludirse. El arreglo que
  propone: confirmaciones atadas a una **versión inmutable**, correcciones como versión nueva con
  doble confirmación y un digest en la constancia ya entregada.
- **Originalidad (`r2-originalidad-c.md`):** *Unforged* ya mostró en el Builder Center un libro
  encadenado por hashes con recibos firmados por KMS. La cadena de hashes no puede ser nuestro
  "wow" técnico.

Las restricciones son las de ADR-001: plan Basic con USD 0 y sin overage; backend con pausa a
los 7 días sin uso; 100 BCU-h/mes; 5 vCPU-h/mes compartidas con los builds; sin rate limiting en
el firewall; Bedrock se cobra aparte.

Capacidades de Gen 3 en las que se apoya este ADR (fuentes primarias):

| Capacidad | Fuente |
|---|---|
| Backend = Postgres 17 + Auth (Better Auth gestionado) + Data API compatible con PostgREST; tablas y RLS en migraciones SQL; SDK `@aws-amplifygen3/backend-client-js` | https://docs.aws.amazon.com/amplify/latest/userguide/deploy-backend.md |
| Roles `anon` y `authenticated`; `auth.uid()` (`text`), `auth.email()`, `auth.jwt()`; funciones en `/rest/rpc/<nombre>`; solo el esquema `public` se expone; sin GraphQL ni tiempo real | https://docs.aws.amazon.com/amplify/latest/userguide/backend-data-api.md |
| Patrones de RLS, `security definer` con `search_path = ''`, vistas `security_invoker`, `db lint` | https://docs.aws.amazon.com/amplify/latest/userguide/backend-rls.md |
| Inicio de sesión con enlace mágico y código por correo (`plugins.magicLink`, `plugins.emailOtp`) | https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-passwordless.md |
| Remitente compartido: ~100 correos de Auth al día por cuenta y región; plantillas en español | https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-email.md |
| Cuotas: 5 correos por dirección y minuto; tiempo máximo de consulta de 3 s para `anon` y 8 s para `authenticated`; 500 rps por rama | https://docs.aws.amazon.com/amplify/latest/userguide/quotas-chapter.md |
| Backend local en Docker, `local db lint`, `local gen-types`, Mailpit, clave `hpk_v1.local`; RLS se prueba por la Data API | https://docs.aws.amazon.com/amplify/latest/userguide/backend-local-database.md |
| Adaptador de Next.js (15.5.15+, recomendado 16.2+), ISR y middleware | https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.md |
| Bedrock: modelo fijado, `BEDROCK_MODEL_ID`, permisos solo sobre ese modelo, ejemplo con el AI SDK | https://docs.aws.amazon.com/amplify/latest/userguide/integrations-amazon-bedrock.md |
| Lambda programada con EventBridge Scheduler contra el backend | https://docs.aws.amazon.com/amplify/latest/userguide/backend-lambda-schedule.md |
| Pausa (7 días o BCU agotadas), `backend resume`, `Last used` | https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.md |
| Métricas `AWS/AmplifyGen3` (`Backend5xxErrors`, `BackendThrottledCount`…) y alarmas | https://docs.aws.amazon.com/amplify/latest/userguide/monitoring-with-cloudwatch.md |
| Plan Basic, qué se pausa al agotar cada cuota, Bedrock y CloudWatch fuera del plan | https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md |

## Opciones

### A. Front
1. **Next.js (App Router), con verificador estático** — a favor: la documentación de Amplify Gen 3
   para auth en servidor y backend está escrita para Next.js; es lo que mejor conocen los agentes.
   En contra: bundle más pesado.
2. **Astro** — a favor: estático primero, ideal para el verificador. En contra: el área privada
   es muy interactiva y hay menos ejemplos con el SDK.
3. **SvelteKit** — a favor: es ligero. En contra: menos corpus y menos ejemplos oficiales.

### B. Verificador
1. **SSR por token** (`/c/<token>`) — a favor: un enlace limpio y metadatos OG. En contra: gasta
   las vCPU-h compartidas con los builds, se cae si se pausa el SSR y el token acaba en los access
   logs.
2. **Página estática + token en el fragmento** (`/v#t=<token>`) + RPC `anon` + SHA-256 en el
   navegador — a favor: la sirve la CDN y sigue en pie aunque se pausen el SSR o el backend
   (spec 006 AC-10); el token no llega a ningún log; el hash lo calcula el navegador del
   arrendador. En contra: un enlace con `#` y sin vista previa rica.

### C. Escrituras e integridad
1. **Inserciones directas por la Data API con políticas `with check`** — en contra: las
   invariantes (versión vigente, hash visto, otra parte, cuotas) quedan repartidas entre políticas
   difíciles de leer.
2. **Route handlers de Next.js con `service_role`** — en contra: gastan SSR, necesitan IAM de
   acceso total y la integridad depende del código de la app.
3. **Funciones `security definer` en Postgres (RPC) + triggers de inmutabilidad y hash** — a favor:
   cada invariante está en un solo lugar dentro de la base; no gasta SSR; cumple el AC-2 de la
   spec 004 (la base rechaza los UPDATE y DELETE). En contra: hay más SQL que revisar, lo que se
   mitiga con `db lint` y tests por la Data API.

### D. Acceso de la testigo
1. Contraseña — es fricción y se olvida.
2. Enlace mágico — en móvil la sesión puede abrirse en otro navegador (el del correo) y no en el
   interno de WhatsApp.
3. **Código de 6 dígitos por correo (OTP)**, con el enlace mágico como alternativa — la sesión
   queda en la misma pestaña.
4. Passkeys — bien soportadas, pero difíciles de explicar en 10 s a una empleadora; quedan para
   después.

## Decisión

1. **Front:** Next.js ≥ 16.2 (App Router, TypeScript estricto) en Amplify Gen 3, us-east-1.
   Páginas públicas estáticas: landing, `/v` (verificador) y `/unirse`. Área privada en
   componentes de cliente con el SDK. **Un solo route handler** con SSR: `/api/carta` (Bedrock).
   (A1 + B2)
2. **Datos:** Postgres con las tablas `perfil`, `vinculo`, `private.invitacion`, `pago`,
   `version_pago`, `confirmacion`, `constancia` y `private.uso_cuota`, más la vista
   `estado_pago` (`security_invoker`). Los estados se derivan, nunca se guardan. Esquema completo
   en `docs/architecture.md` §3.
3. **Escrituras:** solo por funciones `security definer` en `public` (RPC), con `execute`
   concedido por rol. Las tablas solo se pueden leer, con RLS. (C3)
4. **Hash:** se calcula en un trigger `BEFORE INSERT` de `version_pago`, como SHA-256 de un JSON
   RFC 8785 **con todos los valores como strings**, el mismo texto en SQL y en TypeScript,
   encadenado por vínculo (`GENESIS` al inicio). La cadena se serializa bloqueando la fila del
   vínculo y con `unique (vinculo_id, seq)` y `unique (vinculo_id, hash_anterior)`. No hace falta
   `pgcrypto`: `sha256()` y `gen_random_uuid()` son nativas.
5. **Constancia:** el contenido agregado y congelado es un texto JCS. La base **recalcula los
   agregados y el digest** antes de aceptarlo, así que el cliente no puede inflarlo. El token tiene
   ≥ 240 bits y solo se guarda su hash. El verificador (`anon`) solo puede llamar a
   `ver_constancia(token)`.
6. **Qué aporta el hash (cómo lo contamos):** ata las dos confirmaciones a los mismos bytes,
   detecta ediciones silenciosas y, sobre todo, el **digest impreso en manos del arrendador** es el
   ancla externa. No decimos "inmutable" ni "blockchain". Citamos *Unforged* y explicamos que lo
   nuestro es el protocolo bilateral por versión y la divulgación selectiva, no la cadena.
7. **Auth:** solo sin contraseña en `production` (`emailOtp` como principal y `magicLink` como
   alternativa), con el remitente compartido. La invitación **no es un correo nuestro**: es un
   enlace que la trabajadora comparte por WhatsApp (spec 001). Las cuotas antiabuso van en
   Postgres, porque Basic no tiene rate limiting en el firewall. (D3)
8. **IA:** una sola función con Bedrock, con el modelo **Amazon Nova Lite** fijado en la
   integración. Propuesta: **carta de referencia** a partir del contenido congelado de una
   constancia. El modelo escribe texto con marcadores y el código pone las cifras; se rechaza
   cualquier dígito. Lleva cuota de 3 por usuario y día y 100 al día en total, un interruptor
   `AI_ENABLED`, una plantilla determinista de respaldo y AWS Budget con alertas en USD 1 y 5.
   (Ver la decisión pendiente D4: la spec 007 propone leer capturas.)
9. **Fiabilidad:** latido diario con EventBridge Scheduler → Lambda (patrón oficial), que llama a
   `rpc/latido` como `anon` y hace de canario sobre la constancia demo, con una alarma por correo.
   De respaldo, un cron de GitHub Actions cada 3 días. Guardia humana los lunes hasta el 28 feb.
   Despliegues por CLI, sin despliegue automático por rama de Git, y congelación de `production`
   desde el 15 ene. Desarrollo contra el backend local para no gastar BCU-h.
10. **Pruebas:** `npm run check` (lint + typecheck + unit, sin Docker) es el gate de toda entrega.
    `npm run check:full` (+ `db lint`, tests de RLS y RPC por la Data API local, E2E con Playwright)
    es obligatorio si se tocan migraciones, funciones SQL, auth o `src/app/api/`. Comandos en
    `docs/architecture.md` §8.

## Consecuencias

**Ganamos**
- La integridad no depende del código de la app: está en migraciones SQL revisables, que son lo
  que Gen 3 quiere mostrar ("ejecución técnica en Amplify").
- El verificador sobrevive a la pausa del SSR y responde con dignidad a la pausa del backend.
- Casi nada gasta cómputo SSR: queda margen para builds.
- Mínimo privilegio: el verificador y el latido usan `anon`; nadie usa `service_role` en
  producción; Bedrock solo puede invocar un modelo; no hay secretos en el repo, porque no hacen
  falta (la clave publicable no es secreta).
- Las specs 001–006 tienen un camino directo a tests: cada AC de seguridad se prueba como usuario
  A, usuario B o anónimo contra la Data API local.

**Cuesta o queda pendiente**
- Más SQL (funciones, triggers y políticas). Riesgo de errores sutiles; se mitiga con `db lint
  --fail-on error` y tests por rol.
- Un enlace con `#` en lugar de una URL "bonita", y sin vista previa rica en WhatsApp.
- La Lambda del latido vive fuera de Amplify (plantilla SAM): es infraestructura propia mínima,
  documentada por Amplify como patrón.
- Colusión entre dos cuentas: no tiene solución técnica. Se declara en la vista del verificador.
- `amplify_admin` puede desactivar los triggers. Es un límite declarado; lo cubre el digest impreso.

**Costo mensual estimado** (detalle en `docs/architecture.md` §9):

| Servicio | Uso estimado | Límite gratuito | Costo/mes |
|---|---|---|---|
| Amplify Basic (CDN, SSR, Postgres, Auth, Data API) | < 50 k peticiones, 10–60 BCU-h, < 0,1 GB | 1 M peticiones, 100 BCU-h, 5 vCPU-h, 2 GB-mes | USD 0 |
| Bedrock, Nova Lite | ~300 cartas | Sin free tier | ≈ USD 0,07 (tope ≈ USD 0,75) |
| Lambda + EventBridge Scheduler | ~30 invocaciones | 1 M y 14 M | USD 0 |
| CloudWatch (logs y 4 alarmas), Budgets | < 1 GB | 5 GB, 10 alarmas, Budgets gratis | USD 0 |
| SNS (correos de alarma) | < 20 | [NO CONFIRMADO] | < USD 0,01 |
| **Total** | | | **≈ USD 0,07; peor caso < USD 1** |

### Decisiones que necesitan aprobación de Pablo

| # | Pregunta | Recomendación |
|---|---|---|
| D1 | Next.js con el verificador **estático** y el token en `#`, en vez de SSR (la página por SSR que pedía el brief) | Aprobar |
| D2 | Escrituras solo por RPC `security definer`; hash en un trigger; JCS con valores string | Aprobar |
| D3 | ¿Firma Ed25519 del contenido de la constancia (clave como secreto de Amplify) para verificar sin conexión al backend? La spec 004 la excluye | **No** en el MVP; reconsiderar el 1 ene si 001–006 están en verde |
| D4 | Uso de Bedrock: **carta de referencia** (brief del arquitecto) o **lectura de capturas** (spec 007). Solo uno | Carta: no toca el flujo de integridad, solo texto, más barata y sin set de evaluación de imágenes |
| D5 | Auth solo sin contraseña en `production` (código + enlace mágico) | Aprobar |
| D6 | Remitente compartido (~100 correos/día) en vez de SMTP propio (SES requiere dominio y sale del sandbox; añade costo y trámites) | Remitente compartido |
| D7 | Despliegue por CLI (sin Git automático por rama) y congelación de `production` el 15 ene | Aprobar |
| D8 | Keep-alive con Lambda + Scheduler en la cuenta y cron de GitHub de respaldo | Aprobar |
| D9 | Dividir el gate en `check` (sin Docker) y `check:full` (obligatorio en cambios de BD, auth o API) | Aprobar |

### Pendiente antes de pasar a "aceptada"
- [ ] ADR-001 aceptado; actualizar `AGENTS.md`, que todavía dice Gen 2 (lo hace el orquestador).
- [ ] Spike de 1 día: app desechable (Basic admite 2 backends). Medir cuántas vCPU-h gasta un
      build de Next.js; ver si una llamada `anon` actualiza `Last used`; ver con qué capacidad
      mínima corre el backend despierto; comprobar `generateObject` con Nova Lite; ver si los
      tests locales pueden obtener tokens sin contraseña.
- [ ] Comprobar que los archivos estáticos se siguen sirviendo con el SSR pausado.
- [ ] Ajustes en las specs (los hace el PM): spec 001, la duda de los correos está resuelta (sí
      hay remitente en Basic); spec 004, quitar `pgcrypto` como requisito; spec 002 AC-3, añadir
      `zona_horaria` al `perfil`; specs 006 y 005, enlace con el formato `/v#t=<token>`.
- [ ] Resolver D1–D9.
