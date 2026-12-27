// 025: fixed fictional scale. Never pass a user's payment or an issued certificate.
/**
 * @param {number} copMinor
 * @param {import('../../i18n/catalogs').Locale} locale
 * @returns {{ currency: 'USD' | 'COP', amount_minor: number }}
 */
export function sampleAmount(copMinor, locale) {
  return locale === 'en'
    ? { currency: 'USD', amount_minor: copMinor / 1000 }
    : { currency: 'COP', amount_minor: copMinor }
}
