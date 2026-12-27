import { expect, it } from 'vitest'
import { LIMIT, splitRoutes } from '../../scripts/split-routes.mjs'

type Route = { source: string; target: object }
const target = { kind: 'compute', computeName: 'default' }
const names = Array.from({ length: 40 }, (_, i) => `page-${i}.segments/page-${i}/__PAGE__.segment.rsc.html`)
const long = { source: `^/(?:${names.map(name => name.replaceAll('.', '\\.')).join('|')})/?$`, target }

it('splits a long list of files into short rules that match the same paths with the same target', () => {
  const first = { source: '^/first$', target }, last = { source: '^/last$', target }
  const routes = splitRoutes([first, long, last])
  expect(routes[0]).toBe(first)
  expect(routes.at(-1)).toBe(last)
  const parts: Route[] = routes.slice(1, -1)
  expect(parts.length).toBeGreaterThan(1)
  expect(parts.every(part => part.source.length <= LIMIT && part.target === target)).toBe(true)
  const hits = (path: string) => parts.filter(part => new RegExp(part.source).test(path)).length
  for (const name of names) expect(hits('/' + name)).toBe(1)
  for (const path of ['/', '/page-1', '/page-1xsegments', '/x' + names[0], '/' + names[0] + 'x']) expect(hits(path)).toBe(0)
})

it('refuses a long rule it does not understand instead of cutting it', () => {
  expect(() => splitRoutes([{ source: `^/(?:a(?:b|c)${'d'.repeat(LIMIT)})/?$`, target }])).toThrow('Cannot shorten')
})
