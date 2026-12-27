import { existsSync, readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import sitemap from '../../src/app/sitemap'
import { Landing } from '../../src/components/landing'
import { catalogs } from '../../src/i18n/catalogs'
import { readPayment } from '../../src/lib/say/read'

const locales = ['en', 'es-CO'] as const
const section = (locale: (typeof locales)[number]) => {
  const html = renderToStaticMarkup(createElement(Landing, { t: catalogs[locale], locale, demoUrl: '' }))
  return { html, part: html.slice(html.indexOf('aria-labelledby="one-title"'), html.indexOf('</main>')) }
}

test('023 AC-1/2: after the story, one payment goes through the four trials in order', () => {
  for (const locale of locales) {
    const { html, part } = section(locale)
    expect(html.indexOf('one-title')).toBeGreaterThan(html.lastIndexOf('class="story-scene"'))
    expect([...part.matchAll(/href="([^"]+)"/g)].map(match => match[1])).toEqual(['/say', '/live', '/ask', '/check'])
    expect(html.indexOf('href="/demo"')).toBeLessThan(html.indexOf('href="/say"'))
    expect(part).toContain(catalogs[locale]['one.trial'])
    expect(part).toContain(catalogs[locale]['one.checkLimit'])
    // Nobody has confirmed at the moment of the refusal, so the confirmed carbon copy stays out.
    expect(part).not.toMatch(/class="[^"]*confirmed/)
  }
})

test('023 AC-3: the sentence on the landing can be typed in /say and gives all four details', () => {
  for (const locale of locales) {
    const t = catalogs[locale]
    const reading = readPayment(t['one.said'].replaceAll('|', ''), [
      { id: 'ana', name: t['say.names.ana'] }, { id: 'luz', name: t['say.names.luz'] }], undefined, undefined, locale === 'en' ? 'USD' : 'COP')
    expect(JSON.stringify(reading), locale).toMatch(/luz/)
    expect(reading.amount?.value, locale).toBe(locale === 'en' ? 45 : 45000)
    expect(JSON.stringify(reading), locale).toMatch(/cash/)
    expect(JSON.stringify(reading), locale).toMatch(/20\d\d-\d\d-\d\d/)
  }
})

test('023 AC-8: Help quotes only buttons that exist with that exact name', () => {
  const quoted = {
    drafts: ['out.send', 'out.discard'], listen: ['listen.start', 'listen.stop'],
    request: ['ask.issue', 'ask.decline'], offline: ['check.file', 'check.online'],
  } as const
  for (const locale of locales) {
    const t = catalogs[locale]
    for (const id of Object.keys(quoted) as (keyof typeof quoted)[]) {
      const names = [...t[`front.${id}Body`].matchAll(/[“«]([^”»]+)[”»]/g)].map(match => match[1])
      expect(names.sort(), `${locale} ${id}`).toEqual(quoted[id].map(key => t[key]).sort())
    }
  }
})

test('023 AC-9: the sitemap lists every trial', () => {
  const paths = sitemap().map(entry => new URL(entry.url).pathname)
  for (const path of ['/live', '/say', '/ask', '/check', '/format']) expect(paths).toContain(path)
})

test('023 AC-11: the article is long enough, the video is short enough, and placeholders remain', () => {
  const read = (path: string) => readFileSync(path, 'utf8')
  const article = read('content/article.md')
  const words = article.replace(/<!--[\s\S]*?-->/g, '').split(/\s+/).filter(word => /\p{L}/u.test(word))
  expect(words.length).toBeGreaterThanOrEqual(500)
  expect(article).toContain('<VIDEO_URL>')
  expect(read('README.md')).toContain('<VIDEO_URL>')
  expect(read('README.md')).toContain('<ARTICLE_URL>')
  const script = read('content/video/script.md')
  expect(script).toContain('I made Constancia for the AWS Amplify your Ideas Competition.')
  const starts = [...script.matchAll(/^\|\s*(\d\d):(\d\d)/gm)].map(match => Number(match[1]) * 60 + Number(match[2]))
  expect(starts.length).toBeGreaterThan(5)
  expect(starts).toEqual([...starts].sort((a, b) => a - b))
  expect(Math.max(...starts)).toBeLessThan(170)
  for (const text of [article, script, read('README.md')]) {
    expect(text).toMatch(/two phones/i)
    expect(text).toMatch(/offline|without a connection|no connection/i)
  }
  expect(existsSync('docs/specs/023-one-story.md')).toBe(true)
})
