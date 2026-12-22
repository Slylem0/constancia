import { catalogs, type Locale } from '../../i18n/catalogs'

type VerifierCatalogKey = Extract<keyof typeof catalogs.en, `verifier.${string}`>
type VerifierKey = VerifierCatalogKey extends `verifier.${infer Key}` ? Key : never

export function verifierMessages(locale: Locale) {
  return (key: VerifierKey, values: Record<string, string> = {}) =>
    catalogs[locale][`verifier.${key}`].replace(/\{(\w+)\}/g, (placeholder, name: string) => values[name] ?? placeholder)
}

// Paused and network messages already include their next step.
export function recoveryHint(status: import('./load').Verification['status']) {
  switch (status) {
    case 'not_found': return 'askLink'
    case 'expired':
    case 'revoked':
    case 'withdrawn':
    case 'mismatch': return 'askCertificate'
  }
}
