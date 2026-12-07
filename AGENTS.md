# AGENTS.md — reglas para todo agente que trabaje en este repo

Lo leen Claude, Codex y Hermes. Si una instrucción de tu brief contradice esto, gana el brief
(es más específico); si no hay brief, gana este archivo.

## Qué es este proyecto

Nuestra entrada al hackathon **AWS "Amplify Your Ideas"** (entrega: 15 ene 2027, 23:59 GMT-8).
La app es **Constancia** (historial de pagos co-confirmado para trabajo informal; ver
`docs/product/prd.md`), sobre el **nuevo AWS Amplify (Gen 3) en plan Basic** (ADR-001). Una app web, viva en una URL pública, con repo, README,
video < 3 min y artículo de 500+ palabras. Requisitos completos: `docs/hackathon/requisitos.md`.

El jurado puntúa 25 % cada uno: **impacto, ejecución técnica en Amplify, comunicación, originalidad**.
Toda decisión se justifica contra esos cuatro.

## Language (non-negotiable)

**Everything in this repo is written in English**: code, comments, docs, specs, ADRs, briefs,
commit messages, UI copy (source strings), README, article and video. The judges are Amazon
employees and Gate 1 is an AI reading English text.
- The app is **bilingual**: English is the default locale; Spanish (es-CO) is a full translation
  for real pilot users. All UI strings live in i18n files, never hardcoded.
- Only the conversation between the orchestrator and Pablo is in Spanish.

## Mapa del repo

| Ruta | Qué hay |
|---|---|
| `docs/team/playbook.md` | Cómo trabaja el equipo: fases, roles, gates, definición de terminado |
| `docs/specs/` | Specs por feature (fuente de verdad de *qué* se construye) |
| `docs/decisions/` | ADRs: decisiones técnicas y por qué |
| `docs/product/` | PRD, usuarios, investigación |
| `docs/team/briefs/` | Briefs de los agentes lanzados (prompts versionados) |
| `content/` | Artículo, guion del video, material de demo |
| `.claude/agents/` | Roles del equipo (Claude) |
| `docs/team/roles/` | Preámbulos de rol para Codex |
| `docs/team/autonomia.md` | Qué decide el equipo y qué se pregunta a Pablo |

## Reglas de trabajo (no negociables)

1. **Sin spec no hay código.** Implementa solo lo que diga una spec en `docs/specs/` con estado
   `aprobada`. Si la spec es ambigua, pregunta o deja la duda escrita; no inventes alcance.
2. **TDD.** Para cada criterio de aceptación: primero un test que falla, luego el código mínimo
   que lo pasa, luego refactor. No se borran ni se debilitan tests para que pasen.
3. **Toca solo los archivos que tu brief permite.** Si necesitas otro, dilo en tu entrega.
4. **Cambios pequeños.** Una rama = una tarea. Commits atómicos con mensajes convencionales
   (`feat:`, `fix:`, `test:`, `docs:`, `chore:`).
5. **Antes de decir "terminado"** corre los checks (`npm run check` cuando exista: lint +
   typecheck + tests) y pega la salida en tu entrega. Sin evidencia no está terminado.
6. **Sin secretos en el repo.** Nada de claves, `.env` ni `amplify_outputs.json` con datos reales.
7. **Costo cero.** Todo debe caber en el free tier de AWS. Si algo cuesta, se anota en el ADR.

## Formato de entrega (al terminar una tarea)

```
## Entrega
- Qué hice: …
- Archivos tocados: …
- Criterios de aceptación cubiertos: AC-1 ✅ (test: …), AC-2 ✅ …
- Salida de checks: <pegar>
- Dudas / riesgos / lo que no hice: …
```
