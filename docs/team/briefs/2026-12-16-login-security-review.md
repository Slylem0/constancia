# Brief: login-security-review — security reviewer (Codex, read-only)

Preamble: `docs/team/roles/` security reviewer if present; otherwise act as a senior application security engineer.
Read `AGENTS.md`, `docs/specs/012-password-login.md`, and the full diff of branch `password-login` against `main`
(`git diff main...password-login`, worktree `/home/pablo/.worktrees/amplify-hackthon/password-login`), plus
`/home/pablo/.claude/skills/aws-amplify/references/backend-auth-config.md`, `backend-auth-signin.md`, `backend-sdk-auth.md`.

Check: second factor really enforced (can a password-only session reach data? first-login enrollment gap; reload
bypass), account enumeration in errors, password policy, reset flow, rate limits, magic link / Google paths still
safe, secrets in repo, RLS untouched, notice version, XSS in new components, session handling after sign-out.

Do not edit code. Write `docs/team/reviews/2026-12-16-login-security.md` (in this worktree) with PASS/FAIL and
reproducible findings ranked by severity, each with a concrete fix. Do not commit.
