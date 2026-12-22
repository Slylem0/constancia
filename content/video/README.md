# Constancia · Silent cut v3

From this directory, after root npm ci and Chromium installation, run

```sh
mkdir -p raw out
export TMPDIR="$PWD/out"
node record/public.mjs story
node record/v3.mjs tour hero paper june3 letter3
node remotion/v3.mjs
ffprobe -hide_banner out/constancia-demo-v3.mp4
```

These captures use only signed-out public pages. The tour is an in-browser
simulation. Check the printed capture offsets against the source in points
in remotion/v3.mjs after recording. The paper and tour clips span multiple
scenes. Review the encoded frames in out/stills-v3. The italic holds in
script.md leave the subtitle band empty for three and seven seconds.

# Constancia · Silent cut v2

The [timed voiceover](script.md) also supplies the burned-in subtitles.
Build and start localhost as described below. From content/video run

```sh
mkdir -p raw out
export TMPDIR="$PWD/out"
(cd remotion && node ../record/run.mjs record confirm result letter)
node record/public.mjs story demo june cert
node remotion/v2.mjs
ffprobe -hide_banner out/constancia-demo-v2.mp4
```

Stop the local server after the first capture. Public capture opens the landing,
the in-browser simulation and the README certificate without signing in.
Check the in points in remotion/v2.mjs after recapture because load times vary.
The v2 compositor uses Playwright and FFmpeg directly. Inspect out/stills-v2
and the [shot list](shot-list.md) before export.

## Original draft

The draft runs 2:40. Use the clean read in [the first script](script-v1.md) for narration.
The 2026-12-20 cut inserts the dispute at 1:03 and starts architecture at 2:05.
The production shot list describes a future live take. For this draft, use the local
instructions below. No inbox, AWS credentials, cloud calls, music or audio track are needed.

## Build the local app

Use Node 26, npm, FFmpeg and ffprobe on Linux. From the repository root in terminal one,
build with both sets of local variables. The static verifier reads the server variables
at build time. Keep the server running through capture.

```sh
npm ci
npx playwright install chromium
export AMPLIFY_BACKEND_URL=http://localhost:3761
export AMPLIFY_BACKEND_PUBLISHABLE_KEY=hpk_v1.local
export NEXT_PUBLIC_AMPLIFY_BACKEND_URL="$AMPLIFY_BACKEND_URL"
export NEXT_PUBLIC_AMPLIFY_BACKEND_PUBLISHABLE_KEY="$AMPLIFY_BACKEND_PUBLISHABLE_KEY"
npm run build && npm run start -- --port 3761 --hostname localhost
```

## Capture and edit

From the root in a second terminal, run the following commands. Set CHROME to a
Chromium executable if it differs from /usr/bin/chromium. The tested render used
Playwright's chrome-headless-shell.

```sh
cd content/video/remotion
npm ci
npm run record
npm run render
ffprobe ../out/constancia-demo-draft.mp4
```

The recorder uses the root Playwright installation. Each take uses a fresh context
and mocked responses based on the walkthrough, certificate, verifier and letter tests.
The browser clock is fixed at December 20, 2026. Desktop capture is 1920×1080
at scale factor 1 with enlarged page content. Phone capture is 390×844 at scale
factor 1. The synthetic sign-in address stays visible.
The WhatsApp link stays unopened. Only localhost requests are allowed.

To repeat individual takes, run e.g. `npm run record -- dispute excluded` before
rendering. Recordings live in `raw/` as WebM files. The React compositions
in `remotion/index.jsx` read the clean narration through render props and use
the repository's Zilla Slab and Atkinson Hyperlegible Next fonts. Rendering checks
H.264, frame count, duration, dimensions and rate. Six PNG frames from the encoded
MP4 go to `out/stills/`. Both media folders are ignored.

| Scene | Source |
| --- | --- |
| S01–S02 | Typographic example, landlord request and DANE figure |
| S03–S05 | landing, record, confirm, result |
| S06 and S06D | history, dispute, excluded |
| S07–S08 | issue, verify |
| S09 | letter, with the real on-device standard text after a simulated HTTP 503 |
| S10 | Architecture and live evaluation cards |
| S11 | sample and closing card |

The takes share deterministic fixtures, including the same certificate content
and fingerprint across issue, verification and letter. Each take resets state.
The exclusion shot uses a fixture with one dispute and COP 305,000 confirmed
in December, excluding the separate COP 80,000. It demonstrates the UI and does
not exercise database aggregation. The final sample uses the judge period and
totals with a local fingerprint. The QR and links point to local demo data.
The letter shows fallback and approval. No live model output is represented.

Rendering writes one H.264 file per scene to `out/` and joins them without
re-encoding. To resume after an interruption, run e.g. `RESUME=S07 npm run render`
when everything through S06D is complete and unchanged. Run the full render after
any shared style change. For the Playwright browser on Linux, an example override is

```sh
CHROME="$(find ~/.cache/ms-playwright -name chrome-headless-shell -type f | sort -V | tail -1)" npm run render
```
