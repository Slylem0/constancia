# ADR-001: Plataforma: el nuevo AWS Amplify ("Gen 3") con el plan Basic, no Amplify Gen 2

- Estado: aceptada (Pablo, 2026-12-07)
- Fecha: 2026-12-07

> Verificado el 2026-12-07 contra fuentes primarias. Cada afirmación lleva su URL. Lo marcado
> **[NO CONFIRMADO]** no aparece en ninguna fuente primaria y hay que comprobarlo antes de construir.
> Lo marcado **[INFERENCIA]** es razonamiento nuestro, no una cita.

## Contexto

`AGENTS.md` da por hecho **Amplify Gen 2** (Cognito/AppSync/DynamoDB/Lambda, `amplify/` en TypeScript).
El investigador avisó de que la convocatoria pide "the new AWS Amplify". Hay que decidir sobre qué
plataforma construimos antes de escribir specs, porque las dos generaciones no comparten backend.

### 1. Qué es el "nuevo Amplify"

- **Nombre.** En la documentación es "AWS Amplify (Amplify Gen 3)"; en marketing, "the new AWS Amplify".
  Se anunció el **30 nov 2026** con el título "Reintroducing AWS Amplify".
  — https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html ·
  https://aws.amazon.com/about-aws/whats-new/2026/11/reintroducing-aws-amplify-for-web-apps/
  Según la FAQ, es "the next generation of Amplify rather than a separate product".
  — https://aws.amazon.com/amplify/faqs/
- **Piezas.** Hosting (CDN, SSR, middleware) y **un backend por app** con tres partes detrás de un único endpoint:
  **PostgreSQL gestionado**, **Auth sobre Better Auth gestionado** y una **Data API compatible con PostgREST**.
  Las tablas se definen como **migraciones SQL** y los permisos como **RLS de Postgres**. Cada entorno
  (`preview`, `production`) guarda sus datos en "branches" separadas.
  — https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html
- **Integraciones nativas.** Solo tres son de primera parte: **Amazon S3, Aurora DSQL y Amazon Bedrock**.
  Se exponen como variables de entorno, con permisos acotados por sesión y sin credenciales.
  Cualquier otro servicio va como integración "custom".
  — https://docs.aws.amazon.com/amplify/latest/userguide/integrations.md ·
  https://docs.aws.amazon.com/amplify/latest/userguide/integrations-first-party.md
- **Sin funciones Lambda ni AI Kit.** La FAQ dice que hay que elegir Gen 2 "if you need real-time GraphQL
  subscriptions, DynamoDB, Lambda functions, or full CDK control" — https://aws.amazon.com/amplify/faqs/.
  La descripción del skill oficial `aws-amplify` (catálogo v3, consultado con
  `aws agent-toolkit search-skills --search-query amplify`) también clasifica el "AI Kit" como Gen 2.
  **[INFERENCIA]** En Gen 3 la lógica de servidor (por ejemplo, llamar a Bedrock) vive en las rutas o
  acciones de servidor del framework SSR, que consumen la cuota de compute.
- **Lenguaje y framework.** Detecta el framework y trae SSR para Next.js, Nuxt, Astro y SvelteKit, entre otros.
  — https://aws.amazon.com/about-aws/whats-new/2026/11/reintroducing-aws-amplify-for-web-apps/ ·
  https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html
  La configuración vive en `amplify.jsonc` y `migrations/`. No hay CDK, CloudFormation ni IAM JSON.
  Ni `.secrets/` ni `amplify.local.json` se suben al repo.
  — https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.md
- **CLI.** Es un subcomando del AWS CLI v2 y pide Node 22.12+ y npm 10+.
  — https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.md
  ```bash
  aws amplifygen3 create --name my-app            # crea la app y escribe amplify.jsonc
  aws amplifygen3 local backend add               # o: aws amplifygen3 local init --type fullstack
  aws amplifygen3 local migration create --description "create notes"
  aws amplifygen3 local run                       # backend local en Docker o Finch
  aws amplifygen3 deploy                          # al entorno preview
  aws amplifygen3 deploy --env production
  aws amplifygen3 integration connect bedrock --name my-ai --app my-app --arn <modelo> --env preview --env production
  ```
  Se despliega desde GitHub/GitLab o desde la máquina local.
  — https://docs.aws.amazon.com/amplify/latest/userguide/welcome.html
- **Regiones.** Está en 9 regiones, entre ellas us-east-1, us-east-2 y us-west-2.
  — https://aws.amazon.com/about-aws/whats-new/2026/11/reintroducing-aws-amplify-for-web-apps/
- **Nuestro entorno.** La versión local, `aws-cli/2.37.9`, **no tiene** `amplifygen3` y responde
  "Found invalid choice 'amplifygen3'". Hay que actualizar el CLI. **[NO CONFIRMADO]** No encontramos
  qué versión mínima trae `amplifygen3`; la doc solo dice "latest".

### 2. ¿Sigue existiendo Gen 2? ¿El hackathon exige el nuevo?

- **Gen 2 sigue soportado.** "Amplify Gen 2 and Amplify Hosting continue to be supported, and your existing
  apps keep running." Para proyectos nuevos, AWS recomienda el nuevo Amplify. Gen 1 llega a fin de vida el
  1 may 2027. — https://aws.amazon.com/amplify/faqs/ · https://docs.amplify.aws/
- **Gen 2 se factura con otro modelo.** La guía de Amplify Hosting (donde vive Gen 2) dice "only charges you for
  what you use" — https://docs.aws.amazon.com/amplify/hosting/userguide/welcome.html. El plan Basic de USD 0 es
  del nuevo Amplify. **[INFERENCIA]** Para una cuenta nueva, Gen 2 entra en el modelo general de créditos de AWS
  (Free plan con USD 100 + 100 durante 6 meses, https://aws.amazon.com/free/), no en un "Amplify free tier" propio.
- **Lo que pide el hackathon.** La página dice "Build it as a web app with **the new AWS Amplify**" (con enlace al
  blog del lanzamiento) y exige "A web app deployed on AWS Amplify, **built on the Amplify free tier**".
  — https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae/amplify-your-ideas
- **[NO CONFIRMADO]** Si Gen 2 queda descalificado. A día de hoy las Rules y los Terms figuran como
  "coming soon" / "coming Dec 7 at official launch" (misma URL). La redacción apunta claramente al nuevo
  Amplify y al plan Basic. Hay que releer las Rules cuando se publiquen.

### 3. Plan gratuito (Basic): límites y qué pasa al agotarlos

Fuentes: https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md y https://aws.amazon.com/amplify/pricing

| Concepto (mensual, salvo que se indique) | Basic (USD 0) |
|---|---|
| Compute SSR + **builds** (compartido) | 5 vCPU-horas · 400 GB-horas |
| CDN | 1 M peticiones · 100 GB de transferencia |
| Backend compute | 100 BCU-horas **por backend** (máx. 1 BCU; se duerme tras 5 min sin tráfico y no cobra mientras duerme) |
| Almacenamiento de BD | 2 GB-mes por cuenta · tope de 1 GiB por branch |
| Apps / entornos por app / backends / branches | 25 / 2 / 2 / 10 |
| Firewall | DDoS y reglas gestionadas básicas. **Sin rate limiting** (es de Pro) |
| Overage | **No existe en Basic**: "The Basic plan never charges you for Amplify usage" (https://aws.amazon.com/amplify/faqs/) |

Qué pasa al agotar cada cuota (pricing.md y https://docs.aws.amazon.com/amplify/latest/userguide/backend-capacity.md):
- **Compute:** se pausa el SSR, se bloquean los builds y no se pueden crear apps hasta el reset (día 1, UTC).
- **CDN o transferencia:** "Your website stops serving" hasta el reset o hasta subir de plan.
- **BCU-horas:** el backend se pausa y deja de servir la API. **No se reanuda solo**: hay que ejecutar
  `aws amplifygen3 backend resume`, y en Basic solo funciona después del reset mensual.
- **1 GiB por branch:** pausa que el reset no levanta. Hay que borrar datos o la branch.
- **RIESGO CRÍTICO: inactividad.** "On the free plan, none of the backend's branches has been used for
  **7 days**" pausa el backend, y "**a request doesn't resume it**" (backend-capacity.md, confirmado en pricing.md:
  "On the Basic plan, Amplify pauses backends after 7 days of inactivity"). Entre la entrega (15 ene) y el
  anuncio de ganadores (semana del 22 feb) hay semanas sin uso garantizado. Un backend pausado
  equivale a una app que no responde, y eso deja la entrada fuera.
- **[NO CONFIRMADO]** Qué cuenta como "used": si una petición a la Data API o un login resetea el contador
  (`aws amplifygen3 app get` muestra "Last used"). Hay que probarlo en la primera semana.
- **[NO CONFIRMADO]** Cuántos vCPU usa un build. Las 5 vCPU-horas incluyen los builds, así que muchos deploys
  pueden agotar el compute. Hay que medirlo con `aws amplifygen3 app get` después de los primeros deploys.

### 4. IA en el nuevo Amplify

- Se conecta Bedrock como integración de primera parte, con `aws amplifygen3 integration connect bedrock`.
  Amplify inyecta `BEDROCK_REGION` y `BEDROCK_MODEL_ID` y concede `bedrock:InvokeModel*` **solo sobre el
  modelo fijado**. Antes hay que invocar el modelo una vez a mano para habilitarlo en la cuenta. El ejemplo
  oficial usa el AI SDK (`@ai-sdk/amazon-bedrock`) con `fromNodeProviderChain()`.
  — https://docs.aws.amazon.com/amplify/latest/userguide/integrations-amazon-bedrock.md
- **Se cobra aparte.** "Amazon Bedrock usage is billed separately from your Amplify plan"
  (https://aws.amazon.com/amplify/faqs/), y el plan no cubre recursos conectados como S3 o Bedrock
  (https://docs.aws.amazon.com/amplify/latest/userguide/pricing.md).
- **No hay free tier de inferencia en Bedrock.** **[NO CONFIRMADO]** Que los créditos del AWS Free plan
  (hasta USD 200 / 6 meses) cubran Bedrock. La página dice que Bedrock está "Available on both plans", pero no
  que lo paguen los créditos. — https://aws.amazon.com/free/
- Precios on-demand en us-east-1 por 1K tokens, de la API pública de precios
  (https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonBedrock/current/us-east-1/index.json, consultada
  el 2026-12-07; página humana: https://aws.amazon.com/bedrock/pricing/):

  | Modelo | Entrada / 1K | Salida / 1K |
  |---|---|---|
  | Amazon Nova Micro | USD 0.000035 | USD 0.00014 |
  | Amazon Nova Lite | USD 0.00006 | USD 0.00024 |
  | Amazon Nova 2 Lite | USD 0.00033 | USD 0.00275 |
  | Claude 3 Haiku | USD 0.00025 | (no extraído) |

### 5. El "Amplify skill" en el AWS Agent Toolkit

- **Qué es el Toolkit.** Es la capa de AWS para agentes de código (Claude Code, Codex, Kiro…): el servidor MCP de
  AWS, skills, plugins y archivos de reglas. **No tiene costo adicional.**
  — https://docs.aws.amazon.com/agent-toolkit/latest/userguide/what-is-agent-toolkit.html
- **El skill.** Se llama `aws-amplify` (v3 en el catálogo, categoría `aws-core`). Enseña al agente el CLI
  `amplifygen3` y le obliga a pedir confirmación antes de desplegar a `production`, borrar o desactivar el control
  de acceso. — https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.md
- **Instalación.** Requiere AWS CLI ≥ 2.35.0. — https://docs.aws.amazon.com/agent-toolkit/latest/userguide/aws-cli.md
  ```bash
  aws agent-toolkit add-skill --skill-name aws-amplify --agent claude-code
  aws agent-toolkit add-skill --skill-name aws-amplify --agent codex
  # después, reiniciar el agente
  aws agent-toolkit list-installed-skills          # nombre, agente y ruta de cada skill
  ```
  Los valores válidos de `--agent` salen de `aws agent-toolkit add-skill help` en local: `claude-code`, `codex`,
  `kiro`, `cursor`, `universal`… Hay rutas alternativas: el plugin `aws-core` en Claude Code
  (`/plugin install aws-core@claude-plugins-official`) o `codex plugin marketplace add aws/agent-toolkit-for-aws`.
  — https://aws.amazon.com/products/developer-tools/agent-toolkit-for-aws/
- **Estado local hoy.** `list-installed-skills` muestra 125 entradas (por ejemplo, `aws-auth` y `amazon-bedrock`
  para Claude Code) pero **ninguna `aws-amplify`**. Todavía no está instalado.
- **Prueba para la entrega.** **[NO CONFIRMADO]** La página solo dice "Proof that The Amplify skill was installed
  in the AWS Agent Toolkit" y no fija el formato. **[INFERENCIA]** Usaremos la ruta documentada
  (`aws agent-toolkit add-skill`), porque `list-installed-skills` solo lista lo instalado con esos comandos.
  Guardaremos su salida y una captura, y lo mostraremos en el README y en el video.

## Opciones

1. **Nuevo Amplify (Gen 3), plan Basic.**
   - A favor: es lo que nombra la convocatoria ("the new AWS Amplify", "Amplify free tier") y es lo que el
     skill `aws-amplify` enseña primero. Cuesta USD 0 sin overage posible, es el producto que AWS quiere
     mostrar (criterio "ejecución técnica en Amplify") y el modelo Postgres + RLS + migraciones es simple y testeable.
   - En contra: es un producto con una semana de vida y poca comunidad. No tiene Lambda, AI Kit, tiempo real
     ni rate limiting en Basic. El backend se **pausa a los 7 días sin uso** y al agotar BCU-horas, sin
     reanudarse con tráfico. El compute (5 vCPU-h) se comparte con los builds.
2. **Amplify Gen 2 (lo que asume `AGENTS.md`).**
   - A favor: es maduro, el equipo y los agentes lo conocen, y tiene AI Kit, Lambda, DynamoDB y Cognito.
   - En contra: la convocatoria pide el nuevo y las Rules no están publicadas, así que hay riesgo de
     descalificación o de nota baja en "ejecución en Amplify". Tampoco tiene un "Amplify free tier" claro
     en cuentas nuevas: es pago por uso con créditos.
3. **Híbrido:** frontend en el nuevo Amplify y backend Gen 2. La FAQ lo admite como paso de migración.
   - En contra: duplica la complejidad y no aclara el requisito del free tier. Lo descartamos.

## Decisión

Proponemos la **opción 1: nuevo AWS Amplify (Gen 3) en plan Basic, región us-east-1**. Es lo que piden
literalmente la convocatoria y el skill obligatorio. Los riesgos de disponibilidad se mitigan así:

1. **Que el sitio aguante sin backend.** La página principal y la demo deben cargar desde CDN aunque el
   backend esté pausado y mostrar un estado degradado, no un error.
2. **Keep-alive.** Un ping diario automatizado a la Data API para que el backend nunca cumpla 7 días sin uso.
   Antes hay que confirmar qué cuenta como "used".
   **[INFERENCIA]** Si usamos un cron de GitHub Actions, GitHub desactiva los workflows programados tras
   60 días sin actividad en el repo. Del 15 ene al 22 feb son unos 38 días, así que vale, pero lo anotamos.
   La alternativa es EventBridge Scheduler en la cuenta.
3. **Guardia humana.** Alguien del equipo revisa semanalmente `aws amplifygen3 app get` hasta el 28 feb y
   sabe ejecutar `aws amplifygen3 backend resume`. Activamos las alertas del 50/80/100 % del plan.
4. **Pocos builds en `production`.** Se itera en `preview` y se mide el consumo de vCPU por build.
5. **IA acotada.** Si una spec necesita IA: Bedrock con **un modelo fijado** (Nova Micro o Nova Lite), límite
   de tokens por petición, cuota de llamadas por usuario y día guardada en Postgres, y una **AWS Budget** con
   alerta a USD 1 y USD 5. Si no hace falta IA, no la metemos.

Esta decisión **contradice `AGENTS.md`** ("Amplify Gen 2", "Cognito/AppSync/DynamoDB"). No se ha tocado.
Si se acepta, hay que actualizarlo (orquestador).

## Consecuencias

**Ganamos:** costo de Amplify fijo en USD 0 y sin posibilidad de overage, alineación literal con la
convocatoria, y deploys con URL de preview por entorno y rollback.

**Perdemos o cuesta:** perdemos Lambda, AI Kit, DynamoDB y Cognito, y lo que sabemos de Gen 2. Toca aprender
un producto con una semana de vida y además vigilar operativamente la disponibilidad hasta febrero.

**Costo mensual estimado** (supuesto: tráfico de demo y juicio de unos 5 000 page views/mes, unas 2 000
llamadas de IA/mes de 1 500 tokens de entrada y 500 de salida, menos de 100 MB de datos):

| Servicio | Uso estimado | Límite gratuito | Costo/mes |
|---|---|---|---|
| Amplify Basic (hosting, SSR, Postgres, Auth, Data API) | < 50 000 peticiones CDN, < 1 GB, ~10–20 BCU-h (más ~3 BCU-h del keep-alive) | 1 M peticiones, 100 GB, 100 BCU-h, 5 vCPU-h | **USD 0** (sin overage posible) |
| Bedrock, Nova Micro | 3 M tokens de entrada, 1 M de salida | Sin free tier [NO CONFIRMADO si lo cubren créditos] | ≈ USD 0.25 |
| Bedrock, Nova Lite (alternativa) | igual | igual | ≈ USD 0.42 |
| Bedrock, Nova 2 Lite (alternativa) | igual | igual | ≈ USD 3.74 |
| CloudWatch Logs | < 1 GB | 5 GB/mes | USD 0 |
| S3 (solo si una spec lo pide) | < 1 GB | No incluido en el plan | ~USD 0.03 [NO CONFIRMADO, sin verificar tarifa] |
| AWS Budgets (2 presupuestos) | — | **[NO CONFIRMADO]** sin verificar si sigue siendo gratis | USD 0 |
| **Total** | | | **USD 0 sin IA · < USD 1 con Nova Micro o Lite** |

**Pendiente antes de pasar a "aceptada":**
- [ ] Releer las Rules y los Terms del hackathon cuando se publiquen: ¿vale Gen 2? ¿qué formato tiene la prueba del skill?
- [ ] Actualizar el AWS CLI e instalar `aws-amplify` con `--agent claude-code` y `--agent codex`. Guardar la salida
      de `list-installed-skills` como prueba.
- [ ] Probar en una app desechable qué resetea el contador de 7 días y cuántos vCPU-h consume un build.
- [ ] Confirmar si los créditos del AWS Free plan cubren Bedrock, o si la cuenta tiene que ser Paid plan.
- [ ] Actualizar `AGENTS.md` (Gen 2 → nuevo Amplify) si se acepta este ADR.
