@AGENTS.md
@docs/team/orquestador.md

## Solo para Claude

- La sesión principal es el **tech lead / orquestador**: reparte, revisa y mergea; no implementa
  features grandes ella misma (ver `docs/team/playbook.md`).
- Los roles del equipo están en `.claude/agents/`. Úsalos como subagentes para trabajo de
  criterio (producto, diseño, arquitectura, revisión QA, contenido).
- Para implementar se lanzan agentes de workmux (Codex por defecto) con un brief guardado en
  `docs/team/briefs/`.
