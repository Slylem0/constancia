import { useMemo, type CSSProperties } from 'react'
import type { Locale } from '../../i18n/catalogs'
import { encode } from '../verifier/vendor/uqr.mjs'

/** Millimetres on paper. A longer name makes a larger code, so each module stays at least 0.4 mm. */
export function printWidth(size: number) {
  return Math.max(35, Math.ceil(size * 0.4))
}

/** Same QR on the sample, the export and print: Q-level recovery and a four-module margin. */
export function QrCode({ url, label }: { url: string; label?: string }) {
  const { data, size } = useMemo(() => encode(url, { border: 4, ecc: 'Q' }), [url])
  const path = data.flatMap((row, y) => row.map((on, x) => on ? `M${x} ${y}h1v1h-1z` : '')).join('')
  return <svg viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges"
    style={{ '--qr-print': printWidth(size) + 'mm' } as CSSProperties}
    {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
    <rect width={size} height={size} fill="white" /><path d={path} fill="black" />
  </svg>
}

export function expiryLabel(expiry: number, locale: Locale) {
  return new Date(expiry).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC' }) + ' UTC'
}
