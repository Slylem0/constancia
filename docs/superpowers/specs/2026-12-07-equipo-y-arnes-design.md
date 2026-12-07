# Diseño: equipo de agentes y arnés de ingeniería

Fecha: 2026-12-07 · Estado: aprobado por Pablo ("dale de una")

## Intención

Participar en el hackathon AWS "Amplify Your Ideas" con un producto que impresione. En vez de
construir a mano, organizamos un **equipo de producción de agentes** que funciona como una
agencia o un equipo de producto de AWS (PM, investigación, diseño, arquitectura, ingeniería,
QA, contenido), con Pablo como dueño del producto y Claude como tech lead/orquestador.

Tiene dos objetivos a la vez:
1. Sacar un producto con calidad de producción.
2. Demostrar, como parte de la entrega, **cómo se orquesta bien un equipo de agentes**. Esto
   alimenta el artículo, el video y el criterio de originalidad.

## Objetivos, no-objetivos y anti-objetivos

- Objetivos: flujo claro de idea a producción; roles reutilizables; disciplina SDD + TDD + PDD;
  evidencia verificable en cada paso.
- No-objetivos (por ahora): elegir la idea de la app (es la primera tarea del equipo); CI
  automático (llega cuando haya código).
- Anti-objetivos: burocracia que frene el avance. Si un proceso no evita errores reales, se
  quita. Tampoco queremos agentes pisándose ni código sin tests "porque es un hackathon".

## Enfoques considerados

- A. Solo documentos (playbook + briefs): simple, pero los roles solo viven en los briefs.
- **B. Roles instalados como agentes de Claude Code + AGENTS.md compartido** ← elegido.
  Los roles se comportan igual cada vez y el arnés se puede mostrar.
- C. B + gates en CI: se añade después, cuando exista la app (configurar CI sin código es a ciegas).

## Lo decidido

- Roles y herramientas: ver `docs/team/playbook.md` (Codex implementa; Claude hace el trabajo
  de criterio; Hermes investiga y automatiza).
- Flujo en 8 fases con gates: descubrir → especificar → diseñar → planear → construir → QA →
  release → contar.
- SDD: specs en `docs/specs/` con AC numerados. TDD: test por AC, rojo-verde-refactor.
  PDD: briefs versionados en `docs/team/briefs/` y prompts de la app tratados como código.
- Reglas comunes en `AGENTS.md` (las lee también Codex); `CLAUDE.md` las importa.
- Errores repetidos de los agentes se convierten en reglas del arnés.

## Abierto para el constructor / próximos debates

Ver `docs/team/agenda.md`.
