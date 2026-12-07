# Brief: diseno-base — Diseñador UX/UI (Claude)

## Objetivo
Las bases de diseño de **Constancia**: identidad, principios, sistema visual (`DESIGN.md`) y los
flujos clave, listas para que el equipo construya pantallas coherentes.

## Contexto (léelo primero)
- `AGENTS.md`, `docs/hackathon/requisitos.md`
- La idea: sección "1. Constancia" de `docs/product/ideation/r1-pm.md`
- La crítica que la corrige: "### 1. Constancia" en `docs/product/ideation/r3-codex.md`
  (no prometer "ingreso verificado": es "pagos confirmados por ambas partes"; versiones inmutables).
- Originalidad y diferenciadores: `docs/product/ideation/r2-originalidad-a.md` (sección Constancia)
  y `r2-originalidad-c.md` (Unforged).
- El PRD lo está escribiendo el PM en paralelo (`docs/product/prd.md`); si aparece, léelo.

## Tres usuarios, tres pantallas que importan
1. **La trabajadora** (Marisol, 41, Lima, móvil Android de gama media, datos limitados, no es
   nativa digital): registra un pago en segundos; ve su historial; comparte su certificado.
2. **La empleadora-testigo**: recibe un enlace, confirma o discute un pago con un toque, sin
   crear cuenta complicada.
3. **El verificador** (arrendador): escanea un QR, entiende en 5 segundos qué está verificado y
   qué no. Esta pantalla es la estrella del video.

## Principios que debes respetar
- Confianza y dignidad: no es una app "para pobres" ni un banco frío. Es un documento que ella
  posee y del que está orgullosa.
- Honestidad visual: el diseño distingue claramente "confirmado por ambas partes" de
  "declarado por una parte". Nada que parezca sello oficial del Estado ni de un banco.
- Móvil primero, rápido en 3G, accesible (AA, textos grandes, lenguaje claro en español; i18n
  preparado para portugués e inglés).
- Identidad propia y memorable; evita el look de plantilla SaaS y de "app fintech genérica".

## Puedes usar
Skills: `impeccable`, `frontend-design`, `logo-identity`. Prototipos HTML estáticos en
`design/` si te ayudan a decidir.

## Puedes tocar
`DESIGN.md`, `design/**`, `docs/product/flujos.md`. Nada más.

## Qué entregar
1. `DESIGN.md`: concepto de marca (nombre "Constancia" se mantiene salvo propuesta mejor
   argumentada), voz y tono, tokens (color, tipografía, espaciado, radios, sombras), componentes
   base (botón, campo, tarjeta de pago con sus estados, sello de verificación, certificado),
   estados (vacío, carga, error, sin conexión).
2. Logo/isotipo en SVG en `design/brand/`.
3. `docs/product/flujos.md`: los 3 flujos en texto con cada pantalla, su contenido y estados.
4. Un prototipo HTML estático de la **página del verificador** (verde y "alterado/no confirmado")
   y del **certificado** en `design/prototipos/`.
5. Bloque "Entrega" de AGENTS.md. Commitea tu trabajo en tu rama.
