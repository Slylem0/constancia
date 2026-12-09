import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test, vi } from 'vitest'
import { ProfileForm, SignIn } from '../../src/components/account'
import { InvitationScreen } from '../../src/components/witnesses'
import { catalogs } from '../../src/i18n/catalogs'

const t = catalogs.en
const run = vi.fn()

test('001 AC-1/5: invitation sign-in renders the email field without a password', () => {
  const markup = renderToStaticMarkup(createElement(SignIn, {
    t, run, entry: 'invite', busy: false, magicEnabled: false, googleEnabled: false, api: vi.fn(), afterSignIn: vi.fn(),
  }))
  expect(markup).toContain(t.inviteSignIn)
  expect(markup).not.toContain(t.continueWithGoogle)
  expect(markup).toContain('type="email"')
  expect(markup).not.toContain('type="password"')
})

test('001 AC-3/17: profile starts with two unchecked consent controls', () => {
  const markup = renderToStaticMarkup(createElement(ProfileForm, {
    t, run, locale: 'en', busy: false, operator: 'Sample Operator', save: vi.fn(),
  }))
  expect(markup.match(/type="checkbox"/g)).toHaveLength(2)
  expect(markup).not.toMatch(/ checked=/)
  expect(markup).toContain('I authorize Sample Operator')
  expect(markup).toContain(t.age)
})

test('001 AC-8: invitation displays the witness name and disclosure before acceptance', () => {
  const markup = renderToStaticMarkup(createElement(InvitationScreen, {
    t, run, locale: 'en', busy: false, invitation: { display_name: 'Patricia', worker_name: 'Marisol', expires_at: '2099-01-01T00:00:00Z' },
    accept: vi.fn(),
  }))
  expect(markup).toContain('Marisol asks you to confirm')
  expect(markup).toContain('<dd>Patricia</dd>')
  expect(markup.indexOf(t.inviteNoticeLeave)).toBeLessThan(markup.indexOf(t.accept))
})
