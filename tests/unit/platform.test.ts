import { expect, test } from 'vitest'
import robots from '../../src/app/robots'
import sitemap from '../../src/app/sitemap'

test('only public pages are advertised', () => {
  const allow = ['/', '/demo', '/sign-in', '/privacy']
  expect(robots().rules).toEqual({
    userAgent: '*', allow, disallow: ['/api', '/confirm', '/join', '/your-data', '/v'],
  })
  expect(sitemap().map(page => page.url)).toEqual(allow.map(path => 'https://constancia.amplify.app' + path))
})
