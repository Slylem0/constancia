# Brief: platform-hardening — devops/frontend engineer (Codex)

# Role: Frontend + DevOps engineer (Codex)

You are a senior engineer on Constancia (Next.js on the new AWS Amplify Gen 3). Read `AGENTS.md`,
`DESIGN.md`, `docs/architecture.md`. Use TDD. UI copy in i18n files, never JSX. Accessibility by default.

## Goal

The public site looks finished and secure to an AWS judge: security headers, a favicon, branded bilingual 404 and error pages, robots/sitemap, and sane caching for static assets.

## Context

A read-only audit (2026-12-22) found: `curl -I` on `/`, `/v`, `/demo` shows only HSTS and nosniff (no CSP, no frame-ancestors/X-Frame-Options, no Permissions-Policy, no site-wide Referrer-Policy); `/favicon.ico` and `/robots.txt` return 404; the 404 page is Next's default; there is no `error.tsx`; `next.config.ts` sets `Cache-Control: no-cache` on everything outside `_next/static`, so fonts and `og.png` revalidate on every visit; fonts are not preloaded.

## What to build

1. **Security headers** in `next.config.ts` for all routes: `Content-Security-Policy` (default-src 'self'; script-src must work with Next.js inline bootstrap — prefer a nonce or `'unsafe-inline'` only for scripts if a nonce is impractical, and document why; `connect-src 'self'` plus the Amplify backend origin read from `process.env.AMPLIFY_BACKEND_URL` at build/runtime (see `src/app/v/page.tsx:28`, `src/lib/verifier/load.ts`) plus any auth/Google endpoints the sign-in uses — grep the code to find every origin the browser calls; `img-src 'self' data: blob:`; `font-src 'self'`; `frame-ancestors 'none'`; `base-uri 'self'`; `form-action 'self'` plus auth origins if needed), `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin` (keep `/v`'s stricter `no-referrer`), `Permissions-Policy` disabling camera/microphone/geolocation except what the app uses (screenshot upload uses a file input, not the camera API — verify). The CSP must not break: landing, /demo, /v sample verification (SHA-256 in browser, QR), sign-in with email code and Google, /your-data. Verify by running the app locally and checking the browser console for CSP violations on each page.
2. **Caching**: keep `no-cache` for HTML documents; give `/*.woff2`, `/og.png`, icons `Cache-Control: public, max-age=31536000, immutable` only if their filenames are stable and you accept that changing them needs a rename — otherwise `max-age=604800`. Preload the two body/heading woff2 fonts in `src/app/layout.tsx` if they are used above the fold.
3. **Icons**: `src/app/icon.svg` (the Constancia "C" mark — derive it from the existing wordmark/brand in `DESIGN.md` and `design/`) and `src/app/apple-icon.png` (180×180).
4. **`src/app/not-found.tsx`** and **`src/app/error.tsx`**: branded with existing tokens, bilingual (reuse the locale detection the other pages use), a link home; error.tsx has a retry button. New i18n keys only with an `errors.` prefix, appended at the end of `src/i18n/en.json` and `src/i18n/es-CO.json` (other agents add `demo.*`, verifier and landing keys in parallel).
5. **`src/app/robots.ts`** (allow `/`, `/demo`, `/sign-in`, `/privacy`; disallow `/api`, `/confirm`, `/join`, `/your-data`, `/v`) and **`src/app/sitemap.ts`** (public pages only, base URL `https://constancia.amplify.app`).
6. Add a short ADR `docs/decisions/ADR-005-security-headers.md` (status Accepted, rationale, trade-offs such as any `'unsafe-inline'`).
7. Tests: an e2e (or unit test against the headers() config) asserting each header; e2e for 404 page in en and es-CO; unit test for robots/sitemap.

## Files you may edit

`next.config.ts`, `src/app/layout.tsx` (fonts preload only), new `src/app/{icon.svg,apple-icon.png,not-found.tsx,error.tsx,robots.ts,sitemap.ts}`, `src/i18n/*.json` (only `errors.*`), `tests/e2e/pages.spec.ts` or a new `tests/e2e/platform.spec.ts`, new `tests/unit/platform.test.ts`, `docs/decisions/ADR-005-security-headers.md`.

## Files to leave alone

`src/app/v/**`, `src/components/**`, `src/lib/**`, database code, `amplify.jsonc`, production. Never deploy.

## Verification

`npm run check` passes (paste). `npm run build && npm start` locally, then `curl -I` on `/`, `/v`, `/demo`, `/nope` (paste headers). Open each page in headless Chromium and report zero CSP console violations (paste the evidence). Screenshots of 404 at 390 px in en and es-CO under `test-results/platform/`.

## Delivery

"Delivery" block from AGENTS.md. Leave changes uncommitted (the orchestrator commits).
