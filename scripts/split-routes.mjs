// The Amplify adapter puts every prerendered page in one alternation, up to 4,000 characters long. The edge
// accepted that rule at 1,124 characters and refused it at 1,710 (deployment ag4iykil33, 2026-12-27).
// Consecutive rules with the same target match exactly the same paths, so split it and change nothing else.
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

export const LIMIT = 1000
const PREFIX = '^/(?:'
const SUFFIX = ')/?$'

export function splitRoutes(routes, limit = LIMIT) {
  return routes.flatMap(route => {
    const { source } = route
    if (!source || source.length <= limit) return [route]
    const names = source.slice(PREFIX.length, -SUFFIX.length).split('|')
    // Only the adapter's list of escaped file names is safe to cut at each bar.
    if (!source.startsWith(PREFIX) || !source.endsWith(SUFFIX) || !names.every(name => /^(?:[\w/-]|\\\.)+$/.test(name)))
      throw new Error(`Cannot shorten this ${source.length}-character route: ${source.slice(0, 80)}`)
    const chunks = [[]]
    let length = PREFIX.length + SUFFIX.length
    for (const name of names) {
      if (chunks.at(-1).length && length + name.length + 1 > limit) {
        chunks.push([])
        length = PREFIX.length + SUFFIX.length
      }
      chunks.at(-1).push(name)
      length += name.length + 1
    }
    return chunks.map(chunk => ({ ...route, source: PREFIX + chunk.join('|') + SUFFIX }))
  })
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = '.amplify/deployment-manifest.json'
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  const holder = manifest.routingRules ?? manifest
  const before = holder.routes.length
  holder.routes = splitRoutes(holder.routes)
  writeFileSync(file, JSON.stringify(manifest, null, 2))
  console.log(`Routes: ${before} before, ${holder.routes.length} after; longest ${Math.max(...holder.routes.map(route => route.source?.length ?? 0))}`)
}
