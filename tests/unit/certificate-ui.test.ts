import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import {
  CertificateForm, CertificateList, CertificatePreview, IssuedCertificate, defaultPeriod, selectableLinks, selectionError,
} from '../../src/components/certificates'
import { catalogs } from '../../src/i18n/catalogs'
import { createApi, type CertificateRow, type WitnessLink } from '../../src/lib/api'
import type { Certificate } from '../../src/lib/verifier/certificate'
import { canonicalize, fingerprint } from '../../src/lib/verifier/integrity'

const t = catalogs.en
const run = vi.fn()
const token = 'a'.repeat(42) + 'A'
const link = (id: string, status: WitnessLink['status'], worker_id = 'worker'): WitnessLink => ({
  id, worker_id, witness_id: status === 'invited' ? null : 'w-' + id, display_name: 'Witness ' + id, status,
  created_at: '2026-10-01T00:00:00Z', accepted_at: status === 'invited' ? null : '2026-10-02T00:00:00Z',
})
const links = [link('a', 'active'), link('b', 'inactive'), link('c', 'invited'), link('d', 'active', 'someone-else')]
const certificate: Certificate = {
  worker_name: 'Emily Carter', from_date: '2026-10-01', to_date: '2026-12-09', issued_on: '2026-12-09',
  expires_on: '2027-01-08', declared_count: '1', disputed_count: '0', witness_count: '1',
  witnesses: [{ display_name: 'Witness a', signed_up_on: '2026-10-01', new_account: 'false' }],
  months: [{ month: '2026-12', confirmed_count: '7', totals_minor: { COP: '77000000' } }],
}
const row = (id: string, status: CertificateRow['status'], extra: Partial<CertificateRow> = {}): CertificateRow => ({
  id, status, short_code: '4413-6FA3-55B3-678A', from_date: '2026-10-01', to_date: '2026-12-09',
  witnesses: [{ display_name: 'Witness a', signed_up_on: '2026-10-01', new_account: 'false' }, { closed_on: '2026-11-01' }],
  expires_at: '2027-01-08T15:00:00Z', witness_withdrawal: false, ...extra,
})

test('005 AC-1: the form offers only the worker’s accepted links, preselected, with a 3-month period', () => {
  expect(selectableLinks(links, 'worker').map(entry => entry.id)).toEqual(['a', 'b'])
  expect(defaultPeriod('2026-12-09')).toEqual({ from: '2026-10-01', to: '2026-12-09' })
  const markup = renderToStaticMarkup(createElement(CertificateForm, {
    t, locale: 'en', links, id: 'worker', today: '2026-12-09', busy: false, run, prepare: vi.fn(),
  }))
  expect(markup).toContain('Witness a')
  expect(markup).toContain('Witness b')
  expect(markup).not.toContain('Witness c')
  expect(markup).not.toContain('Witness d')
  expect(markup.match(/type="checkbox"[^>]*checked=""/g)).toHaveLength(2)
  expect(markup).toContain('value="2026-10-01"')
})

test('005 AC-1/18: the validity choice is 7, 30 or 90 days and defaults to 30', () => {
  const markup = renderToStaticMarkup(createElement(CertificateForm, {
    t, locale: 'en', links, id: 'worker', today: '2026-12-09', busy: false, run, prepare: vi.fn(),
  }))
  expect(markup.match(/type="radio"/g)).toHaveLength(3)
  expect(markup).toMatch(/type="radio"[^>]*value="30"[^>]*checked=""|type="radio"[^>]*checked=""[^>]*value="30"/)
})

test('013 AC-15/19: "Include payment references" starts unchecked after the validity choice, and keeps a checked choice', () => {
  for (const locale of ['en', 'es-CO'] as const) {
    const m = catalogs[locale]
    const form = (initial?: Parameters<typeof CertificateForm>[0]['initial']) => renderToStaticMarkup(createElement(CertificateForm, {
      t: m, locale, links, id: 'worker', today: '2026-12-09', busy: false, run, prepare: vi.fn(), initial,
    }))
    const markup = form()
    const option = `<label class="check"><input type="checkbox" aria-describedby="references-hint"/><span>${m['certificate.includeReferences']}</span></label>`
    expect(markup).toContain(option)
    expect(markup).toContain(`<p id="references-hint" class="help">${m['certificate.includeReferencesHint']}</p>`)
    expect(markup.indexOf(option)).toBeGreaterThan(markup.indexOf(m['certificate.validityHint']))
    expect(markup.indexOf(option)).toBeLessThan(markup.indexOf('type="submit"'))
    // "Change selection" returns to the form with the earlier choice.
    const kept = form({ from: '2026-10-01', to: '2026-12-09', links: ['a'], validity: 30, references: true })
    const input = (html: string) => html.match(/<input type="checkbox" aria-describedby="references-hint"[^>]*>/)![0]
    expect(input(markup)).not.toContain('checked')
    expect(input(kept)).toContain('checked=""')
  }
})

test('013 AC-19: the preview says when no confirmed payment has a reference, and shows the list when one does', () => {
  const listed = { ...certificate, references: [{ amount_minor: '10000000', currency: 'COP', paid_on: '2026-12-05', reference: '4821' }] }
  for (const locale of ['en', 'es-CO'] as const) {
    const m = catalogs[locale]
    const preview = (content: Certificate, references: boolean) => renderToStaticMarkup(createElement(CertificatePreview, {
      t: m, locale, certificate: content, references, busy: false, run, issue: vi.fn(), edit: vi.fn(),
    }))
    const empty = preview(certificate, true)
    expect(empty).toContain(m['certificate.noReferences'])
    // A notice to the worker, outside the sheet the person will see.
    expect(empty.indexOf(m['certificate.noReferences'])).toBeLessThan(empty.indexOf('<article'))
    expect(empty).not.toContain(m['verifier.references'])
    const shown = preview(listed, true)
    expect(shown).not.toContain(m['certificate.noReferences'])
    expect(shown).toContain(`>${m['verifier.references']}</h2>`)
    expect(shown.slice(shown.indexOf('<article'))).toContain('<td class="reference-ending">4821</td>')
    expect(preview(certificate, false)).not.toContain(m['certificate.noReferences'])
  }
})

test('013 AC-19: "My certificates" explains that individual payments appear only with payment references', () => {
  for (const locale of ['en', 'es-CO'] as const) {
    const m = catalogs[locale]
    const markup = renderToStaticMarkup(createElement(CertificateList, {
      t: m, locale, certificates: [], busy: false, run, issue: vi.fn(), revoke: vi.fn(),
    }))
    expect(markup).toContain(`<p>${m['certificate.intro']}</p>`)
  }
  expect(t['certificate.intro']).toBe('A certificate shows someone your payments confirmed by both parties, as monthly totals. They see individual payments only if you include payment references.')
})

test('005 AC-1: the client rejects an empty, reversed or longer-than-12-month selection before calling the server', () => {
  const base = { from: '2026-01-01', to: '2026-12-31', links: ['a'], validity: 30 as const, references: false }
  expect(selectionError(base, '2026-12-31')).toBeUndefined()
  expect(selectionError({ ...base, links: [] }, '2026-12-31')).toBe('certificate.witnessRequired')
  expect(selectionError({ ...base, from: '2027-01-01' }, '2027-01-02')).toBe('certificate.invalidPeriod')
  expect(selectionError({ ...base, from: '2025-12-31' }, '2026-12-31')).toBe('certificate.invalidPeriod')
  expect(selectionError({ ...base, to: '2027-01-01' }, '2026-12-31')).toBe('certificate.invalidPeriod')
})

test('005 AC-5/6/18: the issue screen shares one /v#t= link by WhatsApp, QR and print, shown once', () => {
  const markup = renderToStaticMarkup(createElement(IssuedCertificate, {
    t, locale: 'en', certificate, token, digest: '44136fa355b3678a'.padEnd(64, '9'), origin: 'https://constancia.example',
  }))
  const url = 'https://constancia.example/v#t=' + token
  expect(decodeURIComponent(markup.match(/href="https:\/\/wa\.me\/\?text=([^"]+)"/)![1])).toContain(url)
  expect(markup).toContain('<svg')
  expect(markup).toContain('4413-6FA3-55B3-678A')
  expect(markup).toContain(t['certificate.print'])
  expect(markup).toContain(t['certificate.onlyOnce'])
  expect(markup).toContain('Anyone with this link or QR can see this certificate until January 8, 2027.')
  expect(markup).toContain(catalogs.en['verifier.limits'])
})

test('005 AC-14: the printable version can be switched to Spanish while figures and code stay the same', () => {
  const markup = renderToStaticMarkup(createElement(IssuedCertificate, {
    t, locale: 'en', documentLocale: 'es-CO', certificate, token, digest: '44136fa355b3678a'.padEnd(64, '9'),
    origin: 'https://constancia.example',
  }))
  expect(markup).toContain(catalogs['es-CO']['verifier.title'])
  expect(markup).toContain('$ 770.000')
  expect(markup).toContain('4413-6FA3-55B3-678A')
  expect(markup).toContain(t['certificate.documentLanguage'])
})

test('005 AC-8/15: the list shows period, witnesses, status and short code, with the withdrawal banner', () => {
  const rows = [row('1', 'active'), row('2', 'expired'), row('3', 'revoked'),
    row('4', 'withdrawn', { witnesses: null, witness_withdrawal: true })]
  const markup = renderToStaticMarkup(createElement(CertificateList, {
    t, locale: 'en', certificates: rows, busy: false, run, issue: vi.fn(), revoke: vi.fn(),
  }))
  for (const status of ['active', 'expired', 'revoked', 'withdrawn'] as const) {
    expect(markup).toContain(t[`certificate.status.${status}`])
  }
  expect(markup).toContain('4413-6FA3-55B3-678A')
  expect(markup).toContain('October 1, 2026 to December 9, 2026')
  expect(markup).toContain('Witness a')
  expect(markup).toContain('Former client (account closed on November 1, 2026)')
  expect(markup).toContain('A client closed their account. Issue a new certificate.')
  expect(markup.match(new RegExp(`>${t['certificate.revoke']}<`, 'g'))).toHaveLength(1)
})

test('005 AC-15: a withdrawn certificate never reads as revoked by its holder, and there is no banner without withdrawal', () => {
  const markup = renderToStaticMarkup(createElement(CertificateList, {
    t, locale: 'en', certificates: [row('4', 'withdrawn', { witnesses: null })], busy: false, run, issue: vi.fn(), revoke: vi.fn(),
  }))
  expect(markup).not.toContain(t['certificate.status.revoked'])
  expect(markup).not.toContain(t['verifier.withdrawalNotice'])
  const empty = renderToStaticMarkup(createElement(CertificateList, {
    t, locale: 'en', certificates: [], busy: false, run, issue: vi.fn(), revoke: vi.fn(),
  }))
  expect(empty).toContain(t['certificate.empty'].replaceAll("'", '&#x27;'))
})

function fakeClient(responses: Record<string, { data?: unknown; error?: { message: string; code?: string } }>) {
  const calls: { name: string; args: unknown }[] = []
  const client = {
    rpc: (name: string, args?: unknown) => {
      calls.push({ name, args })
      const { data = null, error = null } = responses[name] ?? {}
      return Promise.resolve({ data, error })
    },
  }
  return { api: createApi(client as never), calls }
}

test('005 AC-1/12: issuing sends the exact JCS text and its SHA-256 digest with the same selection', async () => {
  const { api, calls } = fakeClient({
    prepare_certificate: { data: certificate },
    issue_certificate: { data: { id: 'c1', token, expires_at: '2027-01-08T15:00:00Z' } },
  })
  const selection = { from: '2026-10-01', to: '2026-12-09', links: ['a'], validity: 30 as const, references: false }
  const snapshot = await api.prepareCertificate(selection)
  const issued = await api.issueCertificate(selection, snapshot)
  const content = canonicalize(certificate)
  expect(issued).toEqual({ id: 'c1', token, expires_at: '2027-01-08T15:00:00Z', digest: await fingerprint(content) })
  const args = { from_date: '2026-10-01', to_date: '2026-12-09', link_ids: ['a'], validity_days: 30, include_references: false }
  expect(calls).toEqual([
    { name: 'prepare_certificate', args },
    { name: 'issue_certificate', args: { ...args, content, digest: await fingerprint(content) } },
  ])
})

test('013 AC-11/19: prepare and issue always receive the same include_references value', async () => {
  const listed = { ...certificate, references: [{ amount_minor: '10000000', currency: 'COP', paid_on: '2026-12-05', reference: '4821' }] }
  const { api, calls } = fakeClient({
    prepare_certificate: { data: listed },
    issue_certificate: { data: { id: 'c1', token, expires_at: '2027-01-08T15:00:00Z' } },
  })
  const selection = { from: '2026-10-01', to: '2026-12-09', links: ['a'], validity: 30 as const, references: true }
  await api.issueCertificate(selection, await api.prepareCertificate(selection))
  expect(calls.map(call => (call.args as { include_references: unknown }).include_references)).toEqual([true, true])
  expect(JSON.parse((calls[1].args as { content: string }).content).references).toEqual(listed.references)
  // A selection built without the flag still sends it, as false.
  await api.prepareCertificate({ from: '2026-10-01', to: '2026-12-09', links: ['a'], validity: 30 })
  expect((calls[2].args as { include_references: unknown }).include_references).toBe(false)
})

test('005 AC-11/12/13: server refusals map to localized messages', async () => {
  const cases = {
    no_confirmed_payments: 'verifier.noConfirmed',
    certificate_daily_limit: 'verifier.dailyLimit',
    certificate_content_mismatch: 'certificate.changed',
    invalid_certificate_selection: 'certificate.invalidPeriod',
    certificate_not_active: 'certificate.notActive',
  }
  for (const [message, key] of Object.entries(cases)) {
    const { api } = fakeClient({ prepare_certificate: { error: { message, code: '22023' } } })
    await expect(api.prepareCertificate({ from: '2026-10-01', to: '2026-12-09', links: ['a'], validity: 30, references: false })).rejects.toThrow(key)
    expect(Object.hasOwn(catalogs.en, key)).toBe(true)
  }
  expect(t['verifier.noConfirmed']).toBe('There are no payments confirmed by both parties in this period')
  expect(t['verifier.dailyLimit']).toBe("You've reached today's certificate limit")
})

test('005 AC-7/8: list and revoke call the owner RPCs', async () => {
  const { api, calls } = fakeClient({ list_certificates: { data: [row('1', 'active')] }, revoke_certificate: { data: '2026-12-09T15:00:00Z' } })
  expect(await api.certificates()).toEqual([row('1', 'active')])
  expect(await api.revokeCertificate('1')).toBe('2026-12-09T15:00:00Z')
  expect(calls.map(call => call.name)).toEqual(['list_certificates', 'revoke_certificate'])
  expect(calls[1].args).toEqual({ id: '1' })
})

test('005 AC-19: certificate UI copy avoids the forbidden document titles in both languages', () => {
  for (const locale of ['en', 'es-CO'] as const) {
    for (const [key, text] of Object.entries(catalogs[locale]).filter(([key]) => key.startsWith('certificate.'))) {
      expect(text, key).not.toMatch(/income certificate|employment certificate|certificado de ingresos|certificación laboral/i)
    }
  }
})
