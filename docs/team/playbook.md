# Playbook del equipo

Funcionamos como un equipo de producto pequeño: un humano (Pablo, dueño del producto y quien
aprueba) y un equipo de agentes con roles fijos. La idea central es **ingeniería de arneses**:
no confiamos en que un agente "lo haga bien", construimos el entorno (specs, tests, checks,
revisiones) que hace difícil hacerlo mal y fácil verificarlo.

## Roles

Organizado como un equipo de producto real. Claude = agentes en `.claude/agents/`; Codex =
agentes workmux con el preámbulo de rol de `docs/team/roles/` dentro del brief.

| Área | Rol | Quién | Entrega |
|---|---|---|---|
| Dirección | Dueño del producto | Pablo (humano) | Aprueba specs, ADRs, alcance, publicaciones |
| Dirección | Tech lead / orquestador | Claude, sesión principal (`docs/team/orquestador.md`) | Reparto, revisión, merge, reportes |
| Producto | Product Manager | `product-manager` | PRD, specs, prioridades |
| Producto | Investigador de usuarios | `ux-researcher` | Guiones y hallazgos del piloto |
| Producto | Investigador de mercado/técnico | `researcher` o Hermes | Informes con fuentes |
| Producto | Legal y privacidad | `legal-privacy` | Riesgos, términos, privacidad |
| Diseño | Diseñador UX/UI | `ux-designer` o `-a cc` | `DESIGN.md`, flujos, revisiones |
| Ingeniería | Arquitecto AWS | `aws-architect` | ADRs, arquitectura, costos |
| Ingeniería | Frontend | Codex + `roles/frontend-engineer.md` | Pantallas con tests |
| Ingeniería | Backend y datos | Codex + `roles/backend-engineer.md` | Migraciones, RLS, lógica |
| Ingeniería | DevOps / SRE | Codex o Hermes + `roles/devops-sre.md` | CI, despliegue, keep-alive, runbook |
| Calidad | Ingeniero de pruebas | Codex + `roles/test-engineer.md` | e2e, cobertura de AC |
| Calidad | Revisor de código | `code-reviewer` | Veredicto sobre el diff |
| Calidad | Revisor de seguridad | `security-reviewer` | Veredicto en auth/RLS/integridad |
| Calidad | QA | `qa-reviewer` | Veredicto sobre el comportamiento |
| Lanzamiento | Contenido / DevRel | `content-writer` | Artículo, README, ficha |
| Lanzamiento | Productor de video | `video-producer` (`-a cc` para montar) | Guion, video |
| Lanzamiento | Simulador del jurado | `judge-simulator` | Nota semanal y cambios prioritarios |

Autonomía y escalado: `docs/team/autonomia.md`. Calendario: `docs/team/roadmap.md`.

## Flujo (de idea a producción)

```
 0 Descubrir ──► 1 Especificar ──► 2 Diseñar ──► 3 Planear ──► 4 Construir (TDD) ──► 5 QA ──► 6 Release ──► 7 Contar
   PM+Investig.     PM (spec)       UX+Arq.      Tech lead      Codex en paralelo     QA        Tech lead     Contenido
       ▲ gate         ▲ gate          ▲ gate                        ▲ gate              ▲ gate     ▲ gate
```

Cada flecha con **gate** necesita algo concreto para pasar:

| Gate | Para pasar hace falta | Quién aprueba |
|---|---|---|
| Idea | Matriz de ideas puntuada contra los 4 criterios del jurado | Pablo |
| Spec | Spec con estado `aprobada`, criterios de aceptación verificables | Pablo |
| Diseño | Flujo + pantallas + ADR de arquitectura | Pablo |
| Código | Tests y checks en verde; `code-reviewer` aprobado; `security-reviewer` si toca auth/RLS/integridad | Tech lead |
| QA | `qa-reviewer` da "apto" sobre el preview de Amplify de la rama | Tech lead |
| Release | Merge a `main` → despliegue automático de Amplify; smoke test en la URL pública | Pablo |

## Las tres disciplinas

**SDD — Spec-Driven Development.** La spec (`docs/specs/NNN-nombre.md`, plantilla en
`docs/specs/_template.md`) es la fuente de verdad. Cada criterio de aceptación tiene un id
(`AC-1`…) y es verificable. El código y los tests se referencian a esos ids.

**TDD — Test-Driven Development.** Rojo → verde → refactor por criterio. Pirámide:
unit (Vitest) para lógica, integración para funciones/datos de Amplify, e2e (Playwright) para
los flujos principales de la demo. Un AC sin test no está hecho.

**PDD — Prompt-Driven Development.** Los prompts son código: cada brief que lanzamos se guarda
en `docs/team/briefs/` con plantilla fija (`_template.md`), se versiona y se mejora cuando un
agente se equivoca. Si la app usa IA, sus prompts viven en archivos propios y tienen
evals/tests como cualquier otra función.

## Definición de terminado (feature)

- [ ] Todos los AC de la spec tienen test y pasan
- [ ] `npm run check` en verde (lint + typecheck + tests)
- [ ] `code-reviewer` aprobado (y `security-reviewer` si aplica); diff leído por el tech lead
- [ ] `qa-reviewer` probó el preview y dio "apto"
- [ ] Desplegado y probado en la URL pública
- [ ] Si cambió algo visible: captura o clip guardado en `content/demo/` para el video

## Reglas de orquestación

- Máximo 3–4 agentes a la vez. Tareas en paralelo **no** tocan los mismos archivos.
- Codex: tareas acotadas con criterio de terminado claro. Claude: diseño, criterio, texto.
  Hermes: investigación y automatización. Si un proveedor pasa del 80 % de cuota, se carga al otro.
- Codex no hace commits: el tech lead revisa y commitea por él.
- Cada error repetido de un agente se convierte en una regla en `AGENTS.md` o en la plantilla de
  brief (así el arnés mejora con el uso; esto también es material para el artículo).
