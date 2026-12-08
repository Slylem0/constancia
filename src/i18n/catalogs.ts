import en from './en.json'
import esCO from './es-CO.json'

export const catalogs = { en, 'es-CO': esCO } satisfies Record<string, Record<keyof typeof en, string>>
export type Locale = keyof typeof catalogs
export const defaultLocale: Locale = 'en'
