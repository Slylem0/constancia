# Brief: legal-opinion — Colombian labor & data-protection analyst (Hermes)

Read first: `AGENTS.md`, `.claude/agents/legal-privacy.md` (your role prompt), `docs/legal/risks.md`, `docs/legal/privacy.md`, `docs/legal/terms.md`, `docs/legal/witness-notice.md`, `docs/legal/lawyer-review-packet.md`, specs 001, 003, 005, 006, 009, 010.

## Context
Pablo cannot pay a lawyer for the pilot. Do the review a careful Colombian lawyer would do, **from primary sources only**: Código Sustantivo del Trabajo (arts. 22–24 and domestic work rules), Ley 1788 de 2016, Decreto 2616 de 2013 (cotización por semanas), Ley 1581 de 2012, Decreto 1377 de 2013 (compiled in Decreto 1074 de 2015), Ley 1266 de 2008 if relevant, Ley 527 de 1999 (electronic evidence), Código General del Proceso (documentary evidence), Constitutional Court rulings (e.g. C-748/2011), and SIC guidance (Superintendencia de Industria y Comercio). Cite article and official URL (secretariasenado.gov.co, funcionpublica.gov.co, sic.gov.co, corteconstitucional.gov.co).

## Deliver
1. `docs/legal/legal-opinion.md` (English, with an es-CO summary at the end):
   - Top disclaimer: "AI-assisted legal analysis, not advice from a licensed attorney."
   - Answer every question in `lawyer-review-packet.md`: short answer, reasoning, sources, risk level (low/medium/high), concrete change to the product or text.
   - Clear verdict: is it reasonable to run the pilot (Pablo's mother + 2 client households + 1 landlord, in Colombia) with the current texts? What must change first?
   - A short list of free official help options in Colombia (university *consultorios jurídicos*, SIC channels, Ministerio del Trabajo inspection) for anything high-risk.
2. Apply the low-risk text fixes you recommend directly to `docs/legal/witness-notice.md`, `privacy.md`, `terms.md` (keep them marked draft). Do not change specs; list needed spec amendments in the opinion instead.

## Rules
Touch only `docs/legal/`. Never invent an article or ruling; if unsure, say so. Do not commit. End with the Delivery block from AGENTS.md.
