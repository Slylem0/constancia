# AWS Agent Toolkit — Amplify skill installation proof
Captured: 2026-12-07T22:34Z

$ aws --version
aws-cli/2.43.4 Python/3.14.10 Linux/7.2.15-1-omarchy exe/x86_64.omarchy.4

$ aws agent-toolkit list-installed-skills (aws-amplify entries)
        {
            "agent": "Universal (Codex, Devin, Gemini CLI, OpenCode, Windsurf)",
            "name": "aws-amplify",
            "path": "~/.agents/skills/aws-amplify/SKILL.md"
        },
        {
            "agent": "Universal (Codex, Devin, Gemini CLI, OpenCode, Windsurf)",
--
        {
            "agent": "Claude Code",
            "name": "aws-amplify",
            "path": "~/.claude/skills/aws-amplify/SKILL.md"
        },
        {
            "agent": "Claude Code",

## Skill use tied to an implemented decision (excerpt, 2026-12-09)

Excerpt from the orchestrator's Claude Code session log. Timestamps are UTC; nothing removed except
local scratch paths. It shows the `aws-amplify` skill being consulted before the Bedrock integration
(ADR-002 D4, spec 008) was connected in production.

```text
20:57:32  Skill aws-amplify  args: "Enable the Amazon Bedrock integration (Nova Lite, amazon.nova-lite-v1:0)
          for an existing Gen 3 app "constancia" env production in us-east-1, used from Next.js SSR routes
          (/api/letter, /api/screenshot) via BEDROCK_MODEL_ID; also how to set env vars like AI_ENABLED ..."
20:57:34  $ grep -n -i -A40 "bedrock" ~/.claude/skills/aws-amplify/references/integration-aws.md
20:57:37  $ sed -n 438,470p integration-aws.md; grep -n -i "env var|BEDROCK_|prefix" integration-overview.md
20:57:43  $ aws bedrock list-foundation-models --region us-east-1 --query "...amazon.nova-lite-v1:0..."
          $ aws amplifygen3 integration list --app constancia
20:59:36  $ aws amplifygen3 integration connect bedrock --name constancia_ai \
              --arn arn:aws:bedrock:us-east-1::foundation-model/amazon.nova-lite-v1:0 --env production
          $ aws amplifygen3 integration get --name constancia_ai
```

The resulting code reads the model through the integration's environment variables
(`src/lib/letter/model-config.ts`, `src/app/api/letter/route.ts`). The live evaluation that followed
is in `tests/evals/letter/results/` (prompt v3: 96/96, 0 unsafe).
