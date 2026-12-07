# Arquitectura de Constancia

- Estado: propuesta (acompaña a `docs/decisions/ADR-002-arquitectura-constancia.md`)
- Fecha: 2026-12-07
- Plataforma: nuevo AWS Amplify ("Gen 3"), plan Basic, us-east-1 (ADR-001)

> Fuentes: cada capacidad de Amplify Gen 3 lleva su URL de la guía oficial
> (`docs.aws.amazon.com/amplify/latest/userguide/...`), consultada el 2026-12-07.
> **[NO CONFIRMADO]** = no aparece en fuente primaria; hay que probarlo.
> **[INFERENCIA]** = razonamiento nuestro.
> Specs de referencia: `docs/specs/001`–`007` (en borrador). Los nombres de tablas siguen esas specs.

## 1. Vista general

Constancia es una app Next.js alojada en Amplify con **un backend Amplify** (Postgres 17 + Auth
sobre Better Auth + Data API compatible con PostgREST), más una integración de Bedrock.
— https://docs.aws.amazon.com/amplify/latest/userguide/deploy-backend.md

La regla que ordena todo: **la integridad vive en la base de datos**. Las escrituras pasan por
funciones de Postgres (`/rest/rpc/<nombre>`) que validan cada invariante, y unos triggers impiden
editar o borrar. El servidor Next.js solo hace lo que Postgres no puede: llamar a Bedrock.

```mermaid
flowchart LR
  subgraph Clientes
    T["Trabajadora<br/>(móvil, sesión)"]
    W["Testigo / empleadora<br/>(móvil, sesión por código)"]
    V["Verificador<br/>(arrendador, sin cuenta)"]
  end

  subgraph Amplify["AWS Amplify (Gen 3) · plan Basic · us-east-1"]
    CDN["CDN + firewall gestionado<br/>páginas estáticas: /, /v, /unirse"]
    SSR["Cómputo SSR (Next.js)<br/>solo /api/carta"]
    subgraph BE["Backend Amplify (1 por app)"]
      AUTH["/auth · Better Auth<br/>código por correo (OTP)"]
      API["/rest · Data API (PostgREST)<br/>roles anon / authenticated"]
      PG[("PostgreSQL 17<br/>RLS + triggers + funciones")]
    end
  end

  BR["Amazon Bedrock<br/>modelo fijado (Nova Lite)"]
  KA["EventBridge Scheduler → Lambda<br/>latido diario + canario"]
  CW["CloudWatch alarmas → correo<br/>AWS Budgets USD 1 / 5"]

  T -->|HTTPS| CDN
  W -->|HTTPS| CDN
  V -->|escanea QR| CDN
  T -->|SDK: sesión + RPC| AUTH
  T -->|RPC como authenticated| API
  W -->|RPC como authenticated| API
  V -->|rpc ver_constancia como anon| API
  T -->|POST /api/carta con token| SSR
  SSR -->|como el usuario| API
  SSR -->|InvokeModel solo sobre el modelo fijado| BR
  API --> PG
  AUTH --> PG
  KA -->|rpc latido como anon| API
  KA -->|GET /v demo| CDN
  KA -. errores .-> CW
```

### Piezas y por qué cada una

| Pieza | Para qué | Fuente |
|---|---|---|
| Hosting + CDN + SSR de Next.js | App y páginas públicas. Adaptador oficial para Next.js 15.5.15+ (recomendado 16.2+) | https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.md |
| Postgres 17 gestionado + migraciones SQL | Datos, inmutabilidad y hash | https://docs.aws.amazon.com/amplify/latest/userguide/deploy-backend.md |
| Data API (PostgREST), `/rest` y `/rest/rpc/<fn>` | Lecturas con RLS y escrituras por funciones | https://docs.aws.amazon.com/amplify/latest/userguide/backend-data-api.md |
| Auth (Better Auth gestionado), código por correo | Inicio de sesión sin contraseña para trabajadora y testigo | https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-passwordless.md |
| Integración Bedrock (primera parte) | Carta de referencia (o lectura de capturas, ver §5) | https://docs.aws.amazon.com/amplify/latest/userguide/integrations-amazon-bedrock.md |
| Lambda + EventBridge Scheduler (patrón documentado por Amplify) | Mantener vivo el backend y vigilarlo | https://docs.aws.amazon.com/amplify/latest/userguide/backend-lambda-schedule.md |
| Métricas `AWS/AmplifyGen3` + alarmas de CloudWatch | Monitoreo | https://docs.aws.amazon.com/amplify/latest/userguide/monitoring-with-cloudwatch.md |

No usamos S3 (no se guardan imágenes), ni Aurora DSQL, ni SES (los correos de acceso los manda
Auth; las invitaciones las comparte la trabajadora por WhatsApp).

## 2. Front: Next.js (App Router) con páginas públicas estáticas

**Decisión:** Next.js ≥ 16.2, TypeScript estricto, App Router.

| Criterio | Next.js | Astro | SvelteKit |
|---|---|---|---|
| Soporte en Amplify Gen 3 | Adaptador oficial; ISR, middleware/proxy y ejemplos de auth en servidor escritos **para Next.js** | Adaptador oficial | Adaptador oficial |
| Ejemplos oficiales del backend (sesión en servidor, `next.config.ts`, `createClientFromEnv`) | Sí, específicos | Genéricos | Genéricos |
| Velocidad con agentes (Claude, Codex) | La más alta: es el framework con más corpus y con la doc de Amplify escrita para él | Buena | Media |
| Riesgo | Bundle más grande | App muy interactiva repartida en islas | Menos ejemplos con el SDK de Amplify |

Fuentes: https://docs.aws.amazon.com/amplify/latest/userguide/server-side-rendering-amplify.md ·
https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-server-side.md

**Sobre SSR en la página del verificador: la hacemos estática a propósito.** La página `/v` es un
HTML prerenderizado que sirve la CDN. El token va en el **fragmento** (`/v#t=<token>`), así que
nunca viaja al servidor ni a los access logs. El navegador llama a una sola función,
`rpc/ver_constancia`, como `anon`, y recalcula el SHA-256 con Web Crypto (spec 006, AC-3).
¿Por qué no SSR?

1. El cómputo SSR del plan Basic (5 vCPU-h al mes) **se comparte con los builds**. Si se agota,
   "server-side compute pauses". Una página estática sigue sirviéndose desde la CDN.
   — https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md
   **[INFERENCIA]** Que los archivos estáticos se sigan sirviendo con el cómputo pausado es nuestra
   lectura ("Server-side compute pauses" frente a "Your website stops serving", que solo aplica a la
   CDN). Hay que probarlo.
2. La spec 006 (AC-10) exige que la página cargue aunque el backend esté pausado. Con una página
   estática eso sale gratis.
3. La comprobación del digest en el navegador es más convincente que una hecha en el servidor:
   el arrendador no tiene que fiarse de nuestro servidor para calcular el hash.
4. Es rápida: el HTML llega en la primera petición desde la CDN. La única latencia es la Data API.
   Si el backend está dormido, despierta "in seconds"
   (https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.md), así que la página
   muestra un estado "Comprobando…" con esqueleto.

SSR (route handlers) solo se usa en `/api/carta`, que necesita credenciales de AWS para Bedrock.
El área privada son componentes de cliente que llaman a la Data API con el SDK
`@aws-amplifygen3/backend-client-js`.
— https://docs.aws.amazon.com/amplify/latest/userguide/ssr-amplify-support.md

### Librerías

| Uso | Paquete | Nota |
|---|---|---|
| Backend (auth + datos) | `@aws-amplifygen3/backend-client-js` | SDK oficial |
| Sesión en servidor (solo `/api/carta`) | No hace falta: el cliente manda `Authorization: Bearer <token>` de `backend.auth.token()` y el handler crea el cliente con `webTokenProvider` | Patrón de https://docs.aws.amazon.com/amplify/latest/userguide/backend-lambda.md |
| Validación | `zod` | Formularios, RPC y salida del modelo |
| IA | `ai`, `@ai-sdk/amazon-bedrock`, `@aws-sdk/credential-providers` | El ejemplo oficial de la integración |
| JSON canónico | `canonicalize` (RFC 8785, JCS) | Contenido de la constancia |
| QR | `qrcode` | Constancia imprimible |
| Pruebas | `vitest`, `@playwright/test` | §7 |

### Estructura del repo

```
amplify.jsonc                 # config de app y backend (se commitea)
migrations/                   # SQL con timestamp de 14 dígitos (se commitea)
seed.sql                      # datos de demostración (marcados como tales)
email-templates/              # solo si se aprueba SMTP propio (ver ADR-002, D6)
src/app/(publico)/page.tsx    # landing estática
src/app/v/page.tsx            # verificador estático (lee #t=)
src/app/unirse/page.tsx       # aceptar invitación (lee #i=)
src/app/(app)/...             # área privada (cliente)
src/app/api/carta/route.ts    # único route handler con Bedrock
src/lib/backend.ts            # createClient + tipos generados
src/lib/db.types.ts           # generado por `aws amplifygen3 local gen-types`
src/lib/canonico.ts           # JCS + sha256 (Web Crypto)
src/lib/carta/                # prompt versionado (PDD), esquema zod, plantilla de respaldo
functions/latido/             # Lambda de keep-alive + canario (AWS SAM)
tests/unit · tests/db · tests/e2e · tests/evals
docs/specs/004-vectores.json  # vectores de hash (spec 004, AC-4)
```

Ni `.secrets/`, ni `amplify.local.json`, ni `.amplify/` entran al repo.
— https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.md

## 3. Modelo de datos (migraciones SQL)

### 3.1 Entidades

```mermaid
erDiagram
  perfil ||--o{ vinculo : "trabajadora_id"
  perfil ||--o{ vinculo : "testigo_id"
  vinculo ||--o{ invitacion : ""
  vinculo ||--o{ pago : ""
  pago ||--|{ version_pago : "versiones (1..n)"
  version_pago ||--o{ confirmacion : "máx. 1 por rol"
  perfil ||--o{ constancia : "trabajadora_id"
  constancia }o--o{ vinculo : "testigos incluidos (en el contenido)"
```

- **perfil**: una cuenta de Auth con su nombre visible. Ser trabajadora o testigo depende del
  vínculo, no de la cuenta (spec 001).
- **vinculo**: la relación trabajadora–testigo. Estados: `invitado`, `activo` o `inactivo`.
- **invitacion** (esquema `private`): guarda el hash del token, la caducidad y si ya se usó.
- **pago**: identidad estable, sin importes.
- **version_pago**: importe, moneda, fecha, método, nota, autor y hash. **Nunca se modifica.**
  Una corrección crea la versión n+1. Las confirmaciones de la versión n no cuentan para la n+1
  (spec 003, AC-6).
- **confirmacion**: decisión (`confirma` / `no_reconoce`) de una cuenta sobre **una versión
  concreta**, con el hash que vio. Hay una por rol y versión. La autoría de una versión se guarda
  también como confirmación de su autor (spec 002, AC-1 y spec 003, AC-5).
- **constancia**: contenido agregado y congelado (texto JSON canónico), su digest, la caducidad y
  la revocación. Es lo único que ve el verificador.
- **uso_cuota** (esquema `private`): contadores diarios para limitar el abuso y el gasto en IA.
- **carta** (solo si se aprueba la carta, §6): texto final, modelo y tokens. Lectura solo para la dueña.

El estado del pago (`declarado`, `confirmado`, `en desacuerdo`, `reemplazada`) **no se guarda**:
lo calcula la vista `estado_pago` (spec 003).

### 3.2 Migración base (borrador; la escribe el implementador con TDD)

```sql
-- migrations/20261210000000_esquema_base.sql  (lo crea `aws amplifygen3 local migration create`)
create schema if not exists private;

create table public.perfil (
  user_id    text primary key default auth.uid(),          -- text, igual que auth.uid()
  nombre     text not null check (char_length(nombre) between 1 and 80),
  creado_en  timestamptz not null default now()
);

create table public.vinculo (
  id             uuid primary key default gen_random_uuid(),
  trabajadora_id text not null references public.perfil(user_id),
  testigo_id     text references public.perfil(user_id),
  nombre_visible text not null check (char_length(nombre_visible) between 1 and 60), -- "Sra. Patricia"
  estado         text not null default 'invitado' check (estado in ('invitado','activo','inactivo')),
  creado_en      timestamptz not null default now(),
  aceptado_en    timestamptz,
  ultimo_seq     bigint not null default 0,      -- contador de la cadena (ver 3.3)
  ultimo_hash    text   not null default 'GENESIS',
  check (testigo_id is null or testigo_id <> trabajadora_id)        -- spec 001 AC-4
);
create index on public.vinculo (trabajadora_id);
create index on public.vinculo (testigo_id);

create table private.invitacion (
  token_hash  text primary key,                   -- sha256 hex del token; el token solo va en el enlace
  vinculo_id  uuid not null references public.vinculo(id),
  expira_en   timestamptz not null,               -- now() + 7 días (spec 001 AC-2)
  usada_en    timestamptz
);

create table public.pago (
  id          uuid primary key default gen_random_uuid(),
  vinculo_id  uuid not null references public.vinculo(id),
  declarado_en timestamptz not null default now() -- hora del servidor (spec 002 AC-11)
);

create table public.version_pago (
  id            uuid primary key default gen_random_uuid(),
  pago_id       uuid not null references public.pago(id),
  vinculo_id    uuid not null references public.vinculo(id), -- desnormalizado para la cadena
  numero        int  not null check (numero >= 1),           -- versión del pago
  seq           bigint not null,                             -- posición en la cadena del vínculo
  importe_min   bigint not null check (importe_min > 0),     -- unidad mínima ISO 4217 (céntimos; CLP sin decimales)
  moneda        text not null check (moneda in ('PEN','MXN','COP','CLP','ARS','USD')),
  fecha_pago    date not null,
  metodo        text not null check (metodo in ('efectivo','billetera','transferencia','otro')),
  nota          text check (char_length(nota) <= 140),
  origen        text not null default 'manual' check (origen in ('manual','sugerido_ia')),
  autor_id      text not null,
  creado_en     timestamptz not null default now(),
  hash_anterior text not null,
  hash          text not null,
  unique (pago_id, numero),
  unique (vinculo_id, seq),
  unique (vinculo_id, hash_anterior)            -- cadena lineal (spec 004 AC-8)
);

create table public.confirmacion (
  id           uuid primary key default gen_random_uuid(),
  version_id   uuid not null references public.version_pago(id),
  firmante_id  text not null,
  rol          text not null check (rol in ('trabajadora','testigo')),
  decision     text not null check (decision in ('confirma','no_reconoce')),
  motivo       text check (char_length(motivo) <= 140),
  hash_visto   text not null,                   -- hash de la versión que se le mostró (spec 004 AC-7)
  creado_en    timestamptz not null default now(),
  unique (version_id, rol)                      -- idempotencia (spec 003 AC-4)
);

create table public.constancia (
  id              uuid primary key default gen_random_uuid(),
  trabajadora_id  text not null,
  token_hash      text not null unique,          -- sha256 hex del token del enlace/QR
  contenido       text not null,                 -- JSON canónico RFC 8785, bytes exactos
  digest          text not null check (digest ~ '^[0-9a-f]{64}$'),
  emitida_en      timestamptz not null default now(),
  expira_en       timestamptz not null,
  revocada_en     timestamptz                    -- única columna que cambia, una sola vez
);

create table private.uso_cuota (
  user_id text not null, accion text not null, dia date not null, n int not null default 0,
  primary key (user_id, accion, dia)
);
```

`gen_random_uuid()` y `sha256()` son nativas de PostgreSQL 13+ y 11+. No hace falta `pgcrypto`
(la spec 004 lo menciona como opción).

### 3.3 Hash de versión y cadena por vínculo (spec 004)

**Dónde se calcula:** en un trigger `BEFORE INSERT` de `version_pago`, en la base. No en la app.
Así ningún camino de escritura, incluida una función mal escrita en el futuro, puede guardar una
versión sin su hash.

**Serialización canónica:** JSON RFC 8785 (JCS) **restringido a valores string**, con las claves
en orden fijo (ya ordenadas por código). Al ser todo strings, nos ahorramos el problema de
canonizar números, y el mismo texto se produce igual en SQL (`to_json(text)::text` escapa como
JSON) y en TypeScript (`canonicalize`). Los vectores de `docs/specs/004-vectores.json` prueban
que coinciden.

```text
{"autor_id":"…","creado_en":"2027-01-09T23:00:00.000000Z","fecha_pago":"2027-01-09",
 "hash_anterior":"GENESIS|<hex>","importe_min":"45000","metodo":"efectivo","moneda":"PEN",
 "nota":"…","numero":"1","pago_id":"…","v":"constancia/version_pago/1"}
hash = hex(sha256(utf8(texto)))
```

- `creado_en` se formatea en UTC con microsegundos: `to_char(creado_en at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`.
- Una nota vacía es `""`, nunca `null`.

**Concurrencia (spec 004, AC-8):** el trigger hace `select … from vinculo where id = new.vinculo_id for update`,
toma `ultimo_seq` y `ultimo_hash`, asigna `seq = ultimo_seq + 1` y `hash_anterior = ultimo_hash`,
calcula `hash` y actualiza el vínculo. El bloqueo de fila serializa las escrituras de un mismo
vínculo, y `unique (vinculo_id, seq)` y `unique (vinculo_id, hash_anterior)` lo garantizan aunque
alguien se salte el trigger.

**Inmutabilidad (spec 004, AC-1 y AC-2):**
- `authenticated` y `anon` **no tienen ningún grant** de `insert/update/delete` sobre estas tablas.
- Un trigger `BEFORE UPDATE OR DELETE` en `version_pago` y `confirmacion` lanza una excepción
  siempre. En `constancia` lanza la excepción salvo para el paso `revocada_en: null → now()`.
- Los triggers también se disparan para `amplify_admin`, el dueño de las tablas. Ese rol puede
  desactivarlos (`alter table … disable trigger`): ese es el **límite declarado**. Se detecta con la
  verificación de la cadena y, sobre todo, con el digest impreso.

**Verificación:** `private.verificar_cadena(vinculo_id)` recalcula cada hash en orden de `seq` y
devuelve `('integra', n)` o `('rota', seq)` (spec 004, AC-5 y AC-6). También marca como inválida
una confirmación cuyo `hash_visto` no coincida con el hash recalculado (AC-7).

### 3.4 Qué aporta el hash aquí (sin venderlo como novedad)

*Unforged* (Builder Center, 02/10/2026) ya publicó un libro encadenado por hashes con recibos
firmados por KMS (`docs/product/ideation/r2-originalidad-c.md`). En Constancia la cadena **no es
la novedad**. Cumple tres funciones concretas y modestas:

1. **Une las dos confirmaciones a los mismos bytes.** Cada confirmación guarda el `hash_visto`.
   Si el importe cambia, el hash cambia y la confirmación anterior deja de valer para lo nuevo.
   Esto es lo que pide la crítica de Codex ("dos confirmaciones vinculadas a una versión inmutable").
2. **Detecta ediciones silenciosas** hechas por debajo de la app, por ejemplo con un rol con
   permisos que desactiva el trigger. La verificación señala la versión exacta.
3. **El ancla externa es el digest de la constancia**, impreso y en manos del arrendador
   (specs 005 y 006). Si alguien reescribe la base y recalcula toda la cadena, el contenido que
   sirve el sistema ya no coincide con el código del papel. Esto no es "inmutable": es
   **evidencia de manipulación respecto de copias ya entregadas**. Así lo decimos en el README.

Lo que diferencia a Constancia es el **protocolo**: co-firma bilateral por versión, historial de
meses convertido en constancia, divulgación selectiva y un recuadro de "qué no significa".

### 3.5 Contenido de la constancia y digest (spec 005)

Emisión, sin SSR:
1. El cliente llama a `rpc/preparar_constancia(desde, hasta, vinculos[], vigencia_dias)`, que
   devuelve los agregados en `jsonb`: por mes, el número de pagos confirmados y el total por
   moneda; los testigos con su nombre visible y la fecha de alta; y los contadores de pagos
   declarados y en desacuerdo.
2. El cliente lo serializa con JCS y calcula el SHA-256 con Web Crypto.
3. El cliente llama a `rpc/emitir_constancia(…, contenido text, digest text)`. La función
   **vuelve a calcular los agregados** y exige `contenido::jsonb = agregados` y
   `encode(sha256(convert_to(contenido,'UTF8')),'hex') = digest`. Después genera el token
   (2 × `gen_random_uuid()` en base64url, más de 240 bits aleatorios), guarda solo su hash y devuelve
   el token **una única vez**.

El cliente no puede inflar los números: la base solo acepta el contenido si es igual al que ella
misma calcula. Tampoco puede guardar un digest falso, porque la base lo recalcula sobre los bytes.
El contenido no incluye correos, ids internos ni pagos individuales (spec 005, AC-9).

## 4. Permisos: grants, RLS y funciones

Base, según la guía: RLS activado en cada tabla, ningún grant por defecto, `(select auth.uid())`
en las políticas, columnas de dueño `text` y vistas `security_invoker`. Las funciones `security
definer` llevan `set search_path = ''`, comprueban `auth.uid()` y solo devuelven lo que el llamante
puede ver.
— https://docs.aws.amazon.com/amplify/latest/userguide/backend-rls.md

**Patrón elegido:** las tablas solo se pueden **leer**, con RLS. **Todas las escrituras** pasan
por funciones `security definer` en `public` (expuestas en `/rest/rpc/<nombre>`), con `execute`
concedido solo al rol que las necesita. Así cada invariante (no ser testigo de uno mismo, versión
vigente, hash visto, cuotas…) vive en un único sitio y se prueba ahí. Es el patrón "Public counts
over private rows" de la guía, aplicado a escrituras.
— https://docs.aws.amazon.com/amplify/latest/userguide/backend-data-api-rpc.md

Helper (en `private`, para evitar recursión de políticas):
`private.mis_vinculos() returns setof uuid` devuelve los vínculos donde
`trabajadora_id = auth.uid()` o `testigo_id = auth.uid()`.

### 4.1 Matriz de lectura (RLS)

| Tabla / vista | Trabajadora (authenticated) | Testigo (authenticated) | Verificador (`anon`) |
|---|---|---|---|
| `perfil` | La suya y la de sus testigos (solo `nombre` y `creado_en`) | La suya y la de sus trabajadoras | Nada (sin grant) |
| `vinculo` | Donde `trabajadora_id = uid` | Donde `testigo_id = uid` | Nada |
| `pago`, `version_pago`, `confirmacion` | Las de `vinculo_id in mis_vinculos()` | Igual (solo sus vínculos; spec 001 AC-7) | Nada (spec 006 AC-8) |
| `estado_pago` (vista, `security_invoker = true`) | Hereda lo anterior | Hereda lo anterior | Nada |
| `constancia` | Las suyas (`trabajadora_id = uid`) | Nada | **Nada directo**: solo `rpc/ver_constancia(token)` |
| `private.*` | No expuesto por la Data API | No expuesto | No expuesto |

Ejemplo de política:

```sql
create policy version_pago_select on public.version_pago for select to authenticated
  using (vinculo_id in (select private.mis_vinculos()));
grant select on public.version_pago to authenticated;      -- sin insert/update/delete
```

### 4.2 Funciones (escrituras y lectura anónima)

| Función (`public`) | `execute` a | Qué comprueba |
|---|---|---|
| `crear_perfil(nombre)` | authenticated | Una por cuenta |
| `invitar_testigo(nombre_visible)` → token | authenticated | Cuota: 5 invitaciones/día, máx. 10 vínculos no inactivos |
| `aceptar_invitacion(token)` | authenticated | Token vigente y sin usar; `auth.uid()` distinto de la trabajadora y `auth.email()` distinto de su correo; `(auth.jwt()->>'email_verified')::boolean` es verdadero (spec 001 AC-3 a AC-6) |
| `abandonar_vinculo(vinculo_id)` | authenticated | Solo el testigo; vínculo a `inactivo` (spec 001 AC-8) |
| `registrar_pago(vinculo_id, importe_min, moneda, fecha, metodo, nota, origen)` | authenticated | Vínculo activo; quien llama es la trabajadora; fecha ≤ hoy en `America/Lima` (o zona del perfil); cuota de 60 versiones/día; inserta la versión 1 y la confirmación de la autora (spec 002) |
| `corregir_pago(pago_id, hash_vigente, …)` | authenticated | Quien llama es una de las partes y el vínculo está activo; `hash_vigente` coincide con la versión vigente (AC-9); inserta la versión n+1 y la confirmación de su autor (spec 003 AC-5 y AC-11) |
| `responder_version(version_id, hash_visto, decision, motivo)` | authenticated | Quien llama es la **otra** parte; la versión es la vigente; `hash_visto = hash` (spec 003 AC-2, 3, 4, 8 y 9) |
| `preparar_constancia(…)` / `emitir_constancia(…)` / `revocar_constancia(id)` | authenticated | Solo la dueña; periodo ≤ 12 meses; al menos un pago confirmado (spec 005) |
| `ver_constancia(token)` | **anon**, authenticated | `sha256(token)`; si no existe o está mal formado, devuelve la misma respuesta genérica; si está vencida o revocada, solo la fecha; si está vigente, `contenido`, `digest`, fechas y `cadena_integra` de los vínculos incluidos (spec 006) |
| `latido()` | anon | Devuelve `now()`. Lo usa el keep-alive (§6) |

Límites útiles: las consultas como `anon` se cortan a los **3 s** y como `authenticated` a los
**8 s**. Una lectura devuelve como máximo 1 000 filas.
— https://docs.aws.amazon.com/amplify/latest/userguide/quotas-chapter.md

**Auditoría automática:** `aws amplifygen3 local db lint --schema public,private --fail-on error`
en CI, y `aws amplifygen3 db lint --env preview --fail-on error` tras desplegar. Detecta tablas sin
RLS, vistas sin `security_invoker` y funciones sin `search_path`.
— https://docs.aws.amazon.com/amplify/latest/userguide/backend-local-database.md

## 5. Flujos

### 5.1 Testigo sin fricción: código por correo, enlace por WhatsApp

```mermaid
sequenceDiagram
  participant T as Trabajadora
  participant WA as WhatsApp
  participant W as Testigo (móvil)
  participant A as /auth (Better Auth)
  participant R as /rest/rpc
  T->>R: invitar_testigo("Sra. Patricia")
  R-->>T: token (una vez)
  T->>WA: Compartir https://app/unirse#i=<token>
  WA->>W: abre el enlace (navegador interno)
  W->>W: "Marisol te pide confirmar los pagos que le haces. No es un contrato."
  W->>A: emailOtp.sendVerificationOtp(correo)
  A-->>W: correo con código de 6 dígitos
  W->>A: signIn.emailOtp(correo, código) → crea la cuenta y verifica el correo
  W->>R: crear_perfil(nombre) · aceptar_invitacion(token)
  Note over T,W: Cada pago: T registra → comparte /confirmar#p=<pago_id> → W toca "Confirmo"
  W->>R: responder_version(version_id, hash_visto, 'confirma')
```

- **Código (OTP) antes que enlace mágico.** El enlace mágico abre la sesión en el navegador
  donde se abre el correo, que en un móvil suele ser distinto del navegador interno de WhatsApp
  desde el que llegó la testigo. El código mantiene la sesión en la misma pestaña. Dejamos el
  enlace mágico activado como alternativa.
  — https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-passwordless.md
- **Configuración** (`amplify.jsonc`, entornos `preview` y `production`):

  ```jsonc
  "backend": { "auth": {
    "appName": "Constancia",
    "emailAndPassword": { "enabled": false },
    "plugins": {
      "emailOtp":  { "enabled": true, "expiresIn": 600, "otpLength": 6 },
      "magicLink": { "enabled": true, "expiresIn": 900 }
    }
  } }
  ```

  **[NO CONFIRMADO]** Si los tests locales pueden obtener tokens sin contraseña. La guía crea
  usuarios locales con contraseña (`local backend user create`). Si hace falta, la contraseña se
  activa **solo** en el bloque raíz (local) y `env.production.backend.auth` la desactiva.
  — https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth.md
- **Correo verificado.** El primer inicio de sesión por código verifica la dirección. Esto
  resuelve la duda abierta de la spec 001: el plan Basic sí envía correos de Auth, desde un
  remitente compartido. Los correos salen en español si existe la plantilla o mediante
  `X-AmplifyGen3-Locale: es`.
  — https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-email.md
- **Dos toques por pago.** La testigo abre el enlace (ya tiene sesión), ve "S/ 450 · sáb 9 ene ·
  efectivo" y pulsa "Confirmo". Con varios pendientes aparece "Confirmar los 4": son cuatro llamadas,
  cada una con su `hash_visto`.

**Anti-abuso**

| Riesgo | Control | Dónde |
|---|---|---|
| Ser testigo de uno mismo | `testigo_id <> trabajadora_id`, correo distinto, correo verificado | `check` + `aceptar_invitacion` |
| Adivinar o reutilizar invitaciones | Token de ≥ 128 bits que solo se guarda como hash; un solo uso; caduca a los 7 días | `private.invitacion` |
| Adivinar constancias | Token de ≥ 240 bits en el fragmento; respuesta idéntica para "no existe" y "mal formado" | `ver_constancia` |
| Bombardeo de correos | Built-in: 5 correos por dirección y minuto, 100 por minuto y cliente, ~100 al día por cuenta (remitente compartido) | Auth (cuotas de la guía) |
| Volumen de escrituras | Cuotas diarias por usuario en `private.uso_cuota` (5 invitaciones, 60 versiones, 5 constancias, 3 cartas) | Funciones |
| Inflar la constancia | La base recalcula los agregados y compara (§3.5) | `emitir_constancia` |
| Colusión (testigo falso) | **No se puede impedir.** Se acota y se declara: nombre visible y fecha de alta de cada testigo, recuadro "Qué no significa" (spec 006 AC-2) | Contenido + UI |
| Cuentas a granel | `authenticated` = cualquiera con cuenta. Ninguna política confía solo en el rol; todas exigen pertenecer al vínculo | RLS |

El plan Basic **no tiene reglas de rate limiting en el firewall** (son de Pro). Por eso las cuotas
van en Postgres.
— https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md ·
https://docs.aws.amazon.com/amplify/latest/userguide/quotas-chapter.md

### 5.2 Verificador

`/v#t=<token>` → HTML desde la CDN → `rpc/ver_constancia(token)` como `anon` → el navegador
calcula el SHA-256 de `contenido` y lo compara con `digest` (verde o rojo) → el visitante escribe el
código corto del papel → "Coincide con el papel". Estados: vigente, vencida, revocada, no
encontrada y **servicio en pausa** (cualquier error de red, 5xx o tiempo de espera > 8 s; spec 006
AC-10).

## 6. Bedrock: qué hace y cuánto puede gastar

### 6.1 Uso propuesto: carta de referencia a partir de una constancia emitida

`POST /api/carta { constancia_id }` (route handler, el único SSR con lógica):

1. Lee el token del usuario (`Authorization: Bearer`) y crea el cliente **como ese usuario**
   (RLS: solo puede leer sus constancias).
2. `rpc/consumir_cuota('carta')`: 3 por usuario y día, y un tope global de 100 al día
   (usuario `*`). Si se superan, devuelve 429 y no llama al modelo.
3. Hechos = el `contenido` **congelado** de la constancia, que ya está divulgado a terceros, más el
   código corto. Nunca se usan pagos sueltos ni notas.
4. `generateObject` (AI SDK) con un esquema zod. El modelo **no escribe cifras**: escribe texto con
   marcadores (`{{meses}}`, `{{pagos_confirmados}}`, `{{testigos}}`, `{{periodo}}`, `{{codigo}}`…)
   y el código los sustituye por los valores reales.

   ```ts
   const Carta = z.object({
     asunto: z.string().max(120),
     parrafos: z.array(z.string().max(600)).min(2).max(4),
     cierre: z.string().max(200),
   });
   // Se rechaza si el texto tiene dígitos (/\d/), marcadores desconocidos o
   // marcadores de datos no divulgados. Un reintento; después, plantilla determinista.
   ```
5. Se usan `maxOutputTokens: 700`, `temperature: 0.3` y un tiempo de espera de 10 s. El prompt vive
   versionado en `src/lib/carta/prompt.v1.md` (PDD).
6. Se guarda en `public.carta` (`constancia_id`, texto final, modelo, tokens de entrada y salida)
   para no regenerarla y para medir el costo real.
7. **Modo degradado:** si `AI_ENABLED=false`, se agotó la cuota o falla el modelo, se usa una
   plantilla determinista con los mismos marcadores. La función nunca se queda sin respuesta.

Integración: `aws amplifygen3 integration connect bedrock --name constancia-ia --app constancia
--arn arn:aws:bedrock:us-east-1::foundation-model/amazon.nova-lite-v1:0 --env preview --env production`.
Inyecta `BEDROCK_REGION` y `BEDROCK_MODEL_ID` y concede `bedrock:InvokeModel*` **solo sobre ese
modelo**. Antes hay que invocar el modelo una vez a mano.
— https://docs.aws.amazon.com/amplify/latest/userguide/integrations-amazon-bedrock.md

**[INFERENCIA]** `generateObject` del AI SDK con Nova usa *tool use* de la API Converse. Hay que
comprobarlo en el primer spike; si falla, se usa `generateText` + JSON + `zod.parse`.
— https://ai-sdk.dev/docs/reference/ai-sdk-core/generate-object

**Conflicto con las specs:** la spec 007 propone otro uso de la IA, leer la captura de un Yape.
La arquitectura soporta las dos opciones con los mismos controles (route handler, modelo fijado,
cuota en Postgres, presupuesto). Nova Lite acepta imágenes **[NO CONFIRMADO: costo por imagen]**.
Recomendamos construir **una sola**; la elección es la decisión D4 del ADR-002.

### 6.2 Límites y costo

| Control | Valor |
|---|---|
| Modelo | Un solo modelo fijado: Amazon Nova Lite (Nova Micro como alternativa más barata, solo texto) |
| Tokens | ~1 200 de entrada y ≤ 700 de salida por carta |
| Cuotas | 3 por usuario y día, 100 por día en total, guardadas en Postgres |
| Interruptor | Variable `AI_ENABLED` por entorno (`aws amplifygen3 var set`) |
| Presupuesto | AWS Budget mensual con alertas en USD 1 y USD 5 (gratis) |
| Costo por carta | 1,2 × 0,00006 + 0,7 × 0,00024 ≈ **USD 0,00024** (precios on-demand de ADR-001) |
| Peor caso mensual | 100/día × 31 = 3 100 cartas ≈ **USD 0,75** |

## 7. Fiabilidad durante el juicio (hasta el 28 feb 2027)

### 7.1 Riesgos del plan Basic (de la guía)

| Riesgo | Qué pasa | Fuente |
|---|---|---|
| 7 días sin uso | Se pausa el backend; **una petición no lo reanuda** | https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.md |
| 100 BCU-h/mes agotadas | Pausa; `backend resume` no funciona hasta el día 1 (UTC) | ídem + pricing.md |
| 5 vCPU-h/mes agotadas (SSR + builds) | Se pausa el SSR y se bloquean los builds | https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md |
| 1 M peticiones o 100 GB de CDN | El sitio deja de servirse | ídem |
| Cada rama de Git que se sube crea su propia rama de backend (máx. 10 por cuenta) y un build | Se queman cómputo y ramas | https://docs.aws.amazon.com/amplify/latest/userguide/deploy-backend.md |
| Correos de Auth | ~100 al día por cuenta con el remitente compartido | https://docs.aws.amazon.com/amplify/latest/userguide/backend-auth-email.md |

### 7.2 Mitigaciones

1. **Latido diario (keep-alive).** EventBridge Scheduler (`rate(1 day)`) invoca una Lambda
   (plantilla SAM en `functions/latido/`, patrón oficial). La Lambda:
   - llama a `rpc/latido` **como `anon`, con la clave publicable**, sin IAM sobre Amplify (mínimo
     privilegio; su rol solo tiene permisos de logs);
   - hace un GET a `/v#t=<demo>`, comprueba el HTML y llama a `ver_constancia(<token demo>)`. Si
     algo falla, lanza un error.
   Una alarma de CloudWatch sobre el `Errors` de la Lambda (≥ 1 en 1 día) avisa por correo vía SNS.
   — https://docs.aws.amazon.com/amplify/latest/userguide/backend-lambda-schedule.md
   **[NO CONFIRMADO]** Que una petición `anon` cuente como "used" para el contador de 7 días. Hay
   que probarlo en la primera semana: llamar a `latido` y ver si cambia `Last used` en
   `aws amplifygen3 app get`. Si solo cuenta el tráfico firmado, la Lambda pasa a usar SigV4 con
   `amplifygen3:Connect` **solo** sobre la rama `production`.
   — https://docs.aws.amazon.com/amplify/latest/userguide/backend-lambda.md
2. **Redundancia:** un workflow de GitHub Actions cada 3 días que hace el mismo GET y RPC. GitHub
   desactiva los cron tras 60 días sin actividad en el repo; del 15 ene al 28 feb son 44 días.
   **[INFERENCIA]**
3. **Presupuesto de BCU.** El latido despierta el backend unos 5–6 min al día: ≈ 3 BCU-h/mes como
   máximo. El resto depende del tráfico. **[NO CONFIRMADO]** La capacidad mínima con la que corre un
   backend despierto. Suponiendo 1 BCU, cada visita aislada cuesta ≤ ~8 min. Durante el juicio
   esperamos 10–60 BCU-h/mes. Para no acercarnos a 100: se desarrolla contra el backend **local**
   (no consume BCU), `preview` solo para la prueba previa al despliegue y nada de ramas de Git con
   backend.
4. **Despliegues medidos.** No se conecta Git con despliegue automático por rama. Se despliega
   con `aws amplifygen3 deploy` (preview) y `--env production` (con confirmación humana; lo impone
   el skill). **Congelación de `production` desde el 15 ene**, salvo correcciones críticas. Se mide
   cuántas vCPU-h gasta un build en el primer despliegue.
5. **Guardia humana**, todos los lunes hasta el 28 feb (5 min):
   ```bash
   aws amplifygen3 app get --app constancia          # estado READY, BCU-hours this month, Last used
   aws amplifygen3 db lint --env production --level error
   # si está pausado (y no por BCU agotadas):
   aws amplifygen3 backend resume --app constancia
   ```
   La guardia mira también la página de uso del plan (https://console.aws.amazon.com/amplifygen3/plan/usage).
6. **Alarmas** (todas dentro de las 10 gratuitas de CloudWatch):
   - `Errors` de la Lambda canario;
   - `Backend5xxErrors > 0` durante 5 min (ejemplo oficial);
   - `BackendThrottledCount > 0`;
   - un pico de `AuthFailureCount`.
   — https://docs.aws.amazon.com/amplify/latest/userguide/monitoring-with-cloudwatch.md
7. **Logs:** muestreo de los access logs y retención de 14 días para no pasar de 5 GB.
   — https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md

### 7.3 Modo degradado (lo que ve cada uno)

| Fallo | Landing `/` | Verificador `/v` | Área privada | Carta |
|---|---|---|---|---|
| Backend pausado o dormido-lento | Normal (estática) | "El servicio está en pausa; inténtelo en unos minutos" (spec 006 AC-10) | Banner de mantenimiento; no se puede leer ni escribir | No disponible |
| SSR pausado (vCPU agotadas) | Normal **[INFERENCIA]** | Normal (no usa SSR) | Normal (cliente + Data API) | No disponible (la UI lo oculta si `/api/carta` da 5xx) |
| Bedrock falla o tope alcanzado | Normal | Normal | Normal | Plantilla determinista |
| CDN agotada | Caído (no hay mitigación en Basic) | Caído | Caído | Caído |

Opción de mejora (decisión D3 del ADR-002): **firmar el contenido de la constancia con Ed25519**
(clave como secreto de Amplify, `aws amplifygen3 var set CERT_SIGNING_KEY --secret`) e incluir
contenido y firma en el fragmento del QR. Con eso el verificador puede mostrar "firma válida;
registro en vivo no disponible" aunque el backend esté pausado, y un tercero puede verificar sin
fiarse de nuestra base. La spec 004 lo deja fuera; no está en el plan base.
— https://docs.aws.amazon.com/amplify/latest/userguide/environment-variables.md

## 8. Estrategia de pruebas

Pirámide, de rápida a lenta. Las pruebas de base de datos van **contra el backend local de
Amplify** (Docker), no contra un Postgres genérico. El motivo: `auth.uid()`, los roles `anon` y
`authenticated` y la Data API solo existen ahí. La guía pide probar las políticas a través de la
Data API, porque `amplify_admin` se salta RLS.
— https://docs.aws.amazon.com/amplify/latest/userguide/backend-local-database.md

| Capa | Qué cubre | Herramienta | Necesita |
|---|---|---|---|
| Unit | JCS + SHA-256 contra `004-vectores.json`; esquemas zod; agregados de constancia (función pura espejo); código corto; validador de la carta (dígitos o marcadores); estados derivados | Vitest | Nada |
| DB (SQL) | Triggers de inmutabilidad (también como `amplify_admin`), hash en SQL igual a los vectores, cadena lineal con inserciones concurrentes, `verificar_cadena` tras romper una fila (desactivando el trigger en la base de prueba) | Vitest + `aws amplifygen3 local db query --output json` | Backend local |
| DB (RLS / RPC) | Cada AC de seguridad: usuarios A, B y anónimo por la Data API con el SDK; T no puede ser su propio testigo; W1 no ve a T2; `anon` solo ve `ver_constancia` | Vitest + SDK, clave `hpk_v1.local`, usuarios creados con `local backend user create` | Backend local |
| Lint de seguridad | RLS activado, vistas `security_invoker`, `search_path` fijado | `aws amplifygen3 local db lint --schema public,private --fail-on error` | Backend local |
| Tipos | `db.types.ts` al día con las migraciones | `local gen-types` + `git diff --exit-code` | Backend local |
| E2E | Flujo completo en dos contextos de navegador: invitar → código de Mailpit → aceptar → registrar → "No coincide" → corregir → confirmar → emitir → `/v` verde → código del papel; viewport de 360 px; backend caído → mensaje de pausa (red bloqueada con Playwright) | Playwright | `aws amplifygen3 local run` |
| Evals IA | Carta: 10 constancias sintéticas, sin dígitos inventados y con marcadores válidos | Vitest (`tests/evals`), con un modelo real y bajo demanda | Credenciales de AWS |
| Smoke post-deploy | `/`, `/v` demo verde, `rpc/latido`, `db lint` remoto | Script de Node | URL de preview o producción |

### 8.1 Scripts propuestos (`package.json`)

```jsonc
{
  "scripts": {
    "dev": "aws amplifygen3 local run",
    "lint": "eslint . --max-warnings 0",
    "typecheck": "tsc --noEmit",
    "test:unit": "vitest run --project unit",
    "db:reset": "aws amplifygen3 local reset --yes --seed",
    "db:lint": "aws amplifygen3 local db lint --schema public,private --fail-on error",
    "db:types": "aws amplifygen3 local gen-types --output-file src/lib/db.types.ts",
    "test:db": "vitest run --project db",
    "test:e2e": "playwright test",
    "test:evals": "vitest run --project evals",
    "smoke": "node scripts/smoke.mjs",
    "check": "npm run lint && npm run typecheck && npm run test:unit",
    "check:full": "npm run check && npm run db:lint && npm run test:db && npm run test:e2e"
  }
}
```

- `npm run check` no necesita Docker: es el gate de **toda** entrega (AGENTS.md, regla 5).
- `npm run check:full` es obligatorio cuando una entrega toca `migrations/`, funciones SQL,
  `src/app/api/` o flujos de auth. Antes hay que tener el backend local corriendo (`npm run dev`).
  Los tests de `db` fallan con un mensaje claro si no lo encuentran (leen `local.endpoint` de
  `amplify.local.json`).
- **CI** (GitHub Actions, `ubuntu-latest`, que trae Docker): instala Node 22 y el AWS CLI más
  reciente y ejecuta `npm ci`, `npm run check`, el backend local en segundo plano y
  `npm run check:full`. Los comandos `local` no necesitan credenciales de AWS.
  **[NO CONFIRMADO]** Si existe un modo de `local run` que levante solo el backend, sin el servidor
  de desarrollo. Si no existe, el E2E reutiliza ese servidor.

## 9. Costos mensuales estimados

Supuestos para el mes de juicio: ~5 000 páginas vistas; ~300 sesiones que tocan el backend;
~300 cartas; < 50 MB de datos; 1 latido diario. Precios del 2026-12-07.

| Servicio | Uso estimado | Límite gratuito | Costo/mes |
|---|---|---|---|
| Amplify Basic: CDN | < 50 000 peticiones, < 2 GB | 1 M peticiones, 100 GB | USD 0 |
| Amplify Basic: cómputo SSR + builds | Solo `/api/carta` + ~15 builds **[NO CONFIRMADO: vCPU por build]** | 5 vCPU-h, 400 GB-h | USD 0 (sin overage posible) |
| Amplify Basic: backend (Postgres, Auth, Data API) | 10–60 BCU-h (incluye ~3 del latido) | 100 BCU-h por backend | USD 0 |
| Amplify Basic: almacenamiento de BD | < 0,1 GB | 2 GB-mes por cuenta, 1 GiB por rama | USD 0 |
| Correos de Auth (remitente compartido) | < 30/día | ~100/día por cuenta | USD 0 |
| Amazon Bedrock, Nova Lite | 300 cartas ≈ 0,36 M tokens de entrada y 0,2 M de salida | Sin free tier | **≈ USD 0,07** (tope duro: ≈ USD 0,75) |
| AWS Lambda (latido + canario) | ~30 invocaciones, < 1 000 GB-s | 1 M peticiones, 400 000 GB-s | USD 0 |
| EventBridge Scheduler | ~30 invocaciones | 14 M invocaciones | USD 0 |
| CloudWatch: logs, métricas y alarmas | < 1 GB de logs, 4 alarmas | 5 GB, 10 alarmas | USD 0 |
| SNS (correo de alarmas) | < 20 correos | **[NO CONFIRMADO]** el free tier no aparece en la página de precios | < USD 0,01 |
| AWS Budgets | 2 presupuestos con alertas | La supervisión y las notificaciones son gratis | USD 0 |
| GitHub Actions | CI + cron | Gratis en repos públicos | USD 0 |
| **Total** | | | **≈ USD 0,07/mes; peor caso < USD 1** |

Fuentes: https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md ·
https://aws.amazon.com/lambda/pricing/ · https://aws.amazon.com/eventbridge/pricing/ ·
https://aws.amazon.com/cloudwatch/pricing/ · https://aws.amazon.com/aws-cost-management/aws-budgets/pricing/ ·
precios de Bedrock en ADR-001.

**Para el artículo:** "Operar Constancia cuesta unos 7 centavos de dólar al mes. El hosting, la
base de datos, el inicio de sesión y la API entran en el plan gratuito de Amplify, que no puede
cobrar excesos. Lo único que se paga es la IA: unos 0,02 centavos por carta, con un tope diario
que mantiene el peor caso por debajo de 1 dólar."

Escalado **[INFERENCIA]**: por encima de unos 100 BCU-h al mes (uso diario real de varios cientos de
personas), el siguiente paso es el plan Pro (USD 20/mes, 300 BCU-h, rate limiting en el firewall y
recuperación a un punto en el tiempo de 7 días).
