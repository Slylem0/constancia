// Each installation stages a new snapshot. The browser waits for old clients to
// close before activation. No skipWaiting or claim across build boundaries.
const prefix = 'constancia-book:'
const name = prefix + self.location.search
const symbol = /^\/_next\/static\/media\/constancia-symbol\.[\w~-]+\.svg$/
const asset =
  /^\/(?:_next\/static\/[\w./~-]+\.(?:css|js)|(?:atkinson-hyperlegible-next|zilla-slab-600)-latin\.woff2|book-(?:192|512)\.png)$/

async function installBook() {
  const options = { credentials: 'omit', redirect: 'error', cache: 'no-store' }
  const page = await fetch('/', options)
  if (!page.ok || !page.headers.get('content-type')?.includes('text/html')) throw Error()
  const html = await page.clone().text()
  const paths = new Set(['/book-192.png', '/book-512.png'])
  for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (asset.test(path) && !path.includes('..')) paths.add(path)
  }
  if (!['js', 'css'].every((ext) => [...paths].some((path) => path.endsWith('.' + ext)))) throw Error()
  const cache = await caches.open(name)
  if (await cache.match('/book')) return
  const marks = new Set()
  await Promise.all(
    [...paths].map(async (path) => {
      const request = new Request(path, options)
      const response = await fetch(request)
      const mime = response.headers.get('content-type') ?? ''
      const expected = path.endsWith('.js')
        ? /javascript/
        : path.endsWith('.css')
          ? /text\/css/
          : path.endsWith('.png')
            ? /image\/png/
            : /woff2|octet-stream/
      if (!response.ok || !expected.test(mime)) throw Error()
      if (path.endsWith('.css')) {
        const css = await response.clone().text()
        for (const [, file] of css.matchAll(/url\(["']?\.\.\/media\/(constancia-symbol\.[\w~-]+\.svg)["']?\)/g)) {
          marks.add('/_next/static/media/' + file)
        }
      }
      await cache.put(request, response)
    }),
  )
  for (const path of marks) {
    const request = new Request(path, options)
    const response = await fetch(request)
    if (!response.ok || !response.headers.get('content-type')?.includes('image/svg+xml')) throw Error()
    await cache.put(request, response)
  }
  await cache.put('/book', page)
}
self.addEventListener('install', (event) => event.waitUntil(installBook()))
self.addEventListener('activate', (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key.startsWith(prefix) && key !== name).map((key) => caches.delete(key))),
      ),
  ),
)
self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.search || url.hash) return
  if (request.mode === 'navigate' && url.pathname === '/book') {
    event.respondWith(
      (async () => {
        const saved = await (await caches.open(name)).match('/book')
        try {
          const page = await fetch(request)
          return page.ok || !saved ? page : saved
        } catch (error) {
          if (saved) return saved
          throw error
        }
      })(),
    )
  } else if (asset.test(url.pathname) || symbol.test(url.pathname)) {
    event.respondWith(caches.open(name).then(async (cache) => (await cache.match(request)) || fetch(request)))
  }
})
