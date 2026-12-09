import { catalogs, type Locale } from '../../i18n/catalogs'

type VerifierCatalogKey = Extract<keyof typeof catalogs.en, `verifier.${string}`>
type VerifierKey = VerifierCatalogKey extends `verifier.${infer Key}` ? Key : never

export function verifierMessages(locale: Locale) {
  return (key: VerifierKey, values: Record<string, string> = {}) =>
    catalogs[locale][`verifier.${key}`].replace(/\{(\w+)\}/g, (placeholder, name: string) => values[name] ?? placeholder)
}
