# Brief: translate-specs — technical writer (Codex)

## Goal
Translate the remaining Spanish product docs to clear, precise English, keeping meaning exactly. The specs are pending Pablo's approval, so do NOT change scope, ACs, numbers or decisions — translation only.

## Files you may touch
- `docs/specs/001-*.md` … `docs/specs/010-*.md`, `docs/specs/_template.md`, `docs/product/prd.md`.
- Rename spec files to English slugs (`git mv`), e.g. `001-cuentas-y-vinculo.md` → `001-accounts-and-link.md`, `002-registro-de-pago.md` → `002-payment-registration.md`, `003-confirmacion-y-correccion.md` → `003-confirmation-and-correction.md`, `004-integridad-del-historial.md` → `004-history-integrity.md`, `005-constancia-compartible.md` → `005-shareable-constancia.md`, `006-vista-del-verificador.md` → `006-verifier-view.md`, `007-lectura-asistida-de-captura.md` → `007-assisted-screenshot-reading.md`.
- Update every reference to renamed files anywhere in the repo (`grep -rn` for the old names).
- Front-matter keys to English (`titulo`→`title`, `estado`→`status`, value `borrador`→`draft`, `aprobada`→`approved`). Also update `AGENTS.md` rule 1 wording if it says `aprobada` → `approved`.

## Keep
- "Constancia" is the product name; keep it. Spanish UI example strings that are explicitly es-CO copy may stay in quotes, labelled es-CO.
- Do not touch `*.es.md` files, `docs/product/ideation/`, `docs/team/briefs/`.

## Verify
`grep -rnE '[áéíóúñ¿¡]' docs/specs docs/product/prd.md` — only labelled es-CO strings may remain; show the output.
`npm run check` must still pass.

## Deliver
Delivery block from AGENTS.md. Do not commit (you can't); leave changes in the worktree.
