import type { Keys } from './check'

/**
 * Public keys trusted to sign real certificates, by numeric ID from 1 to 255. Never reuse an ID.
 * `until` is the latest expiry the key may vouch for. It is what stops an offline copy that never
 * updates again, so keep it short. Steps: docs/security/signed-certificate.md.
 *
 *   1: { key: '<43 characters of the public half>', until: '2027-06-30T00:00:00Z' },
 *
 * Empty means no real certificate can be signed or recognized.
 */
export const issuerKeys: Keys = {}
