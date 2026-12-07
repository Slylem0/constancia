# Autonomía: qué decide el equipo y qué decide Pablo

El equipo trabaja solo. Pablo es el dueño del producto: no supervisa cada paso, pero las
decisiones que cambian **qué** construimos, **para quién**, **cuánto cuesta** o **qué se publica**
son suyas. Esta tabla es la regla; ante la duda, se escala.

## Derechos de decisión

| El equipo decide solo (y lo registra) | Se le pregunta a Pablo |
|---|---|
| Cómo implementar algo ya cubierto por una spec `aprobada` o un ADR `aceptado` | Aprobar una spec o un ADR (pasar a `aprobada` / `aceptado`) |
| Detalles de UI dentro de `DESIGN.md` | Cambios de alcance: añadir, quitar o cambiar una feature |
| Tests, refactors, arreglos de bugs, dependencias de desarrollo | Cualquier gasto de dinero, o servicio AWS fuera del plan gratis |
| Repartir trabajo entre agentes, reintentar, reasignar | Crear, borrar o cambiar recursos en la cuenta de AWS de forma irreversible |
| Mergear a `main` cuando todos los gates están en verde (autorizado por Pablo el 2026-12-07) | Publicar algo fuera del repo: Builder Center, video, artículo, redes, repo público |
| Investigación, borradores, prototipos desechables | Todo lo que involucre a personas reales del piloto (su mamá, empleadores, arrendadores) y sus datos |
| Corregir textos y documentación | Cambiar la idea, la categoría o la historia del video |
| | Cuando dos roles discrepan y no hay criterio en specs/ADRs para resolverlo |

## Cómo se escala

1. **Bloqueante** (el equipo no puede avanzar en nada útil sin la respuesta): el orquestador
   pregunta en la conversación de inmediato, con opciones, su recomendación y qué cambia
   según la respuesta.
2. **No bloqueante**: se anota en `docs/team/decisiones-pendientes.md` y el equipo sigue con
   otra cosa. El orquestador las agrupa y las presenta juntas, de la más importante a la menos.
3. Toda pregunta a Pablo es **autocontenida** (entendible sin leer nada más), con
   recomendación y con la consecuencia de cada opción. Nunca "¿qué hago?".

## Visibilidad

- `docs/team/reportes/YYYY-MM-DD.md`: reporte diario del orquestador (qué se terminó, qué está
  en curso, riesgos, cuota de Claude/Codex, decisiones tomadas por el equipo).
- `docs/team/agenda.md`: decisiones grandes y su estado.
- `content/bitacora.md`: momentos "ajá" para el artículo.
