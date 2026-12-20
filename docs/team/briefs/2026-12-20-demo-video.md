# Brief: demo-video — video producer + frontend (Codex)

## Goal

A first full cut of the demo video exists as `content/video/out/constancia-demo-draft.mp4` (1920×1080, 30 fps, **under 2:55**), built reproducibly in Remotion from real recordings of the app, following `content/video/script.md` and `content/video/shot-list.md`, readable with the sound off (captions + burned-in subtitles). Pablo will record his voiceover later; this cut must work without it.

## Context

- Script and shot list are approved drafts: follow their scene order, timecodes, captions and the "Rules that apply to every scene" (demo data only, banned words, "Demo accounts · demo data" corner caption on signed-in clips, illustrative persona as a typographic card).
- The mock judging (`docs/team/judging/2026-12-20.md`, change #6) asks to cut S10 (architecture) to ~20 s and spend the freed ~15 s showing a disputed payment being excluded from the totals.
- Recording: use Playwright against the **local** app with the mocked backend that the e2e suite already uses (see `playwright.config.*`, `scripts/dev.mjs`, `tests/e2e/*.spec.ts` for how they sign in and seed). Record each shot as a separate video (`recordVideo`, 1920×1080, deviceScaleFactor 1; phone shots at 390×844 composited inside a simple phone frame). For the public pages (landing, sample certificate) you may also record https://constancia.amplify.app read-only. Never sign in or write to production.
- Edit: a standalone Remotion project in `content/video/remotion/` with its own `package.json` (do NOT add dependencies to the root `package.json`). Compositions per scene, captions as React text using DESIGN.md fonts/colors, simple cuts and fades only, no stock footage, no AI-generated imagery, no music unless it's from a clearly free license you document.
- Keep raw recordings under `content/video/raw/` and the render under `content/video/out/`; add both directories to `.gitignore` if the files exceed 20 MB in total; commit only sources + a `content/video/README.md` explaining how to re-record and re-render (`npm run record`, `npm run render` inside the remotion folder).

## Files you may edit

- `content/video/**` (new remotion project, scripts, README, raw/out)
- `content/video/script.md` and `shot-list.md` only to record the S10 cut and the dispute scene (mark changes with the date)
- `.gitignore` (only to ignore `content/video/raw/` and `content/video/out/`)
- New Playwright recording script(s) under `content/video/record/`

## Files to leave alone

`src/`, `tests/`, root `package.json`, README.md, article, migrations.

## Verification

- `ffprobe content/video/out/constancia-demo-draft.mp4` shows 1920×1080, duration < 175 s.
- Export 6 still frames (one per act) to `content/video/out/stills/*.png` so a reviewer can check without playing the video.
- Root `npm run check` still passes.

## Delivery

"Delivery" block from AGENTS.md including the ffprobe output, the list of scenes recorded vs placeholder (if any shot could not be recorded from the local app, use a clear labeled placeholder card and list it). You cannot commit; leave changes uncommitted.
