# Brief: translate-en — Technical translator (Codex)

## Goal
Translate the repo's documentation from Spanish to clear, natural **English** (US), so every
artifact a judge or agent reads is in English. Rule: see "Language" in `AGENTS.md`.

## Translate (in place, same paths)
- `AGENTS.md` (the parts still in Spanish), `CLAUDE.md`, `README.md`
- `.claude/agents/*.md` — keep the YAML frontmatter keys and `name:` values unchanged;
  translate `description:` and the body. These are agent prompts: preserve every rule exactly.
- `docs/team/**` (playbook, autonomia, orquestador, roadmap, agenda, decisiones-pendientes,
  roles/*, briefs/*) — rename Spanish file names to English kebab-case
  (autonomia.md → autonomy.md, orquestador.md → orchestrator.md, decisiones-pendientes.md →
  pending-decisions.md, agenda.md stays, roles/* stay, briefs keep their names) and **update every
  reference** to renamed files across the repo (including `CLAUDE.md`'s `@` imports).
- `docs/hackathon/requisitos.md` → `docs/hackathon/requirements.md`
- `docs/decisions/*.md`, `docs/architecture.md`, `docs/specs/_template.md`,
  `docs/superpowers/specs/*.md`, `content/bitacora.md` → `content/build-log.md`

## Do NOT touch
- `docs/product/prd.md` and `docs/specs/00*.md` (the PM is rewriting them in English now)
- `DESIGN.md`, `design/**`, `docs/product/flujos.md` (the designer owns them)
- `docs/product/ideation/r*.md` (historical archive) — instead, CREATE
  `docs/product/ideation/README.md` in English: a 300–500 word summary of the 3-round ideation
  debate (who proposed what, originality check results, why Constancia won), based on those files.

## Rules
- Translate meaning, not word by word. Keep tables, ids (AC-n, ADR-n, D1–D9), code, commands,
  URLs and citations exactly.
- Spanish proper nouns that are product names stay (Constancia, Nequi, Daviplata).
- Keep it concise; no added content except the ideation README.
- After renaming, run: `grep -rn "autonomia.md\|orquestador.md\|decisiones-pendientes\|requisitos.md\|bitacora.md" --include=*.md .`
  — it must return nothing outside `docs/product/ideation/r*.md`.

## Deliver
The "Delivery" block from AGENTS.md, including the grep output. Do not commit (the orchestrator will).
