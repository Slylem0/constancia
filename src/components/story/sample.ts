import type { Locale } from '../../i18n/catalogs'

// The payments of the made-up example (spec 011 AC-25): October and November at the agreed amount, and
// December corrected. Amounts are in minor units.
export const sample = { amount: 10000000, corrected: 9000000, total: 29000000, firstMonth: 9, payDay: 14, year: 2026 }
export const lastScene = 8

// Node and browsers put different space characters around the dash of a date range. One plain space keeps
// the server and client text identical, so React can hydrate it.
export const plainSpaces = (text: string) => text.replace(/[\u2009\u202f]/g, ' ')
export const upper = (value: string, locale: Locale) => value.charAt(0).toLocaleUpperCase(locale) + value.slice(1)
