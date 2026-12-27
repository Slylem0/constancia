// Only a static, anonymous /check document can populate this cache.
const name = 'check-v1'
const asset = /^\/(?:_next\/static\/[\w./-]+\.(?:js|css)|(?:atkinson-hyperlegible-next|zilla-slab-600)-latin\.woff2)$/

async function prepare() {
  const cache = await caches.open(name)
  const options = { credentials: 'omit', redirect: 'error', cache: 'no-store' }
  const page = await fetch('/check', options)
  if (!page.ok || !page.headers.get('content-type')?.includes('text/html')) throw Error()
  const paths = await assets(page)
  // Next build assets are immutable. Stage only new URLs so a failed refresh
  // cannot overwrite anything used by the current document.
  const missing = []
  for (const path of paths) if (!await cache.match(path)) missing.push(new Request(path, options))
  try {
    await cache.addAll(missing)
    await cache.put('/check', page)
  } catch (error) {
    await Promise.all(missing.map(request => cache.delete(request)))
    throw error
  }
  await prune(cache, paths)
}

async function assets(page) {
  const html = await page.clone().text()
  const paths = new Set()
  for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (asset.test(path) && !path.includes('..')) paths.add(path)
  }
  if (![...paths].some(path => path.endsWith('.js'))) throw Error()
  return paths
}

async function prune(cache, paths) {
  // Scripts of a replaced build may still pin a withdrawn key.
  for (const request of await cache.keys()) {
    const path = new URL(request.url).pathname
    if (path !== '/check' && !paths.has(path)) await cache.delete(request)
  }
}

// A paused or failing host answers with an error page, which is no better than no network.
async function open(request) {
  const saved = async () => (await caches.open(name)).match('/check')
  try {
    const response = await fetch(request)
    return response.status >= 500 ? await saved() ?? response : response
  } catch (error) {
    const page = await saved()
    if (page) return page
    throw error
  }
}

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
// Both tabs message the same worker. Web Locks also cover overlapping worker generations.
// Recover after termination between the page swap and pruning. Never race a writer.
let queue = self.navigator?.locks?.request(name, async () => {
  const cache = await caches.open(name)
  const page = await cache.match('/check')
  if (page) await prune(cache, await assets(page))
}).catch(() => {}) ?? Promise.resolve()
self.addEventListener('message', event => {
  if (event.data !== 'prepare' || new URL(event.source.url).pathname !== '/check') return
  const update = queue.then(() => self.navigator?.locks ? self.navigator.locks.request(name, prepare) : prepare())
  queue = update.then(() => true, () => false)
  event.waitUntil(queue.then(ok => event.ports[0].postMessage(ok)))
})
self.addEventListener('fetch', event => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.search) return
  if (request.mode === 'navigate' && url.pathname === '/check') {
    event.respondWith(open(request))
  } else if (asset.test(url.pathname)) {
    event.respondWith(caches.open(name).then(async cache => (await cache.match(request)) || fetch(request)))
  }
})
