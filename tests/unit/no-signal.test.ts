import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { expect, test, vi } from 'vitest'

const origin = 'https://example.test'
const html =
  '<script src="/_next/static/app.js"></script><link href="/_next/static/app.css">' +
  '<a href="/auth/session"></a><a href="/api/data"></a><a href="/_next/static/name.js#secret"></a>'

function worker(failed = false, fallback = false) {
  const saved = new Map<string, Map<string, Response>>([
    ['check-v1', new Map()],
    ['constancia-book:?v=old', new Map([['/book', new Response('old')]])],
  ])
  const events: Record<string, (event: unknown) => void> = {}
  class LocalRequest extends Request {
    constructor(path: string, init?: RequestInit) {
      super(new URL(path, origin), init)
    }
  }
  const fetch = vi.fn(async (request: Request | string, init?: RequestInit) => {
    const req = typeof request === 'string' ? new LocalRequest(request, init) : request
    expect(req.credentials).toBe('omit')
    expect(req.redirect).toBe('error')
    const { pathname } = new URL(req.url)
    if (failed && pathname.endsWith('.js')) throw Error('missing chunk')
    const type = fallback
      ? 'text/html'
      : pathname.endsWith('.js')
        ? 'text/javascript'
        : pathname.endsWith('.css')
          ? 'text/css'
          : pathname.endsWith('.png')
            ? 'image/png'
            : 'text/html'
    const content = pathname.endsWith('.css') ? 'url(../media/constancia-symbol.abc.svg)' : html
    return new Response(content, { headers: { 'Content-Type': pathname.endsWith('.svg') ? 'image/svg+xml' : type } })
  })
  const caches = {
    keys: async () => [...saved.keys()],
    delete: async (key: string) => saved.delete(key),
    open: async (key: string) => {
      if (!saved.has(key)) saved.set(key, new Map())
      const cache = saved.get(key)!
      return {
        match: async (path: string) => cache.get(path),
        put: async (path: string | Request, response: Response) =>
          cache.set(typeof path === 'string' ? path : new URL(path.url).pathname, response),
      }
    },
  }
  runInNewContext(readFileSync('public/book-sw.js', 'utf8'), {
    self: {
      location: { origin, search: '?v=new' },
      addEventListener: (key: string, fn: (typeof events)[string]) => {
        events[key] = fn
      },
    },
    caches,
    fetch,
    URL,
    Request: LocalRequest,
  })
  const run = (name: string) =>
    new Promise<void>((resolve, reject) =>
      events[name]({ waitUntil: (task: Promise<void>) => task.then(resolve, reject) }),
    )
  return { saved, run, events }
}

test('019 AC-6 failed update leaves the old complete build available', async () => {
  const { run, saved } = worker(true)
  await expect(run('install')).rejects.toThrow('missing chunk')
  expect(await saved.get('constancia-book:?v=old')!.get('/book')!.text()).toBe('old')
  expect(saved.get('constancia-book:?v=new')?.has('/book')).toBe(false)
})

test('019 AC-6 activation cleans only old book snapshots, with no auth, API or fragments', async () => {
  const { run, saved, events } = worker()
  await run('install')
  expect(saved.has('constancia-book:?v=old')).toBe(true)
  const names = [...saved.get('constancia-book:?v=new')!.keys()].sort()
  expect(names).toEqual(['/_next/static/app.css', '/_next/static/app.js', '/_next/static/media/constancia-symbol.abc.svg', '/book', '/book-192.png', '/book-512.png'])
  await run('activate')
  expect([...saved.keys()]).toEqual(['check-v1', 'constancia-book:?v=new'])
  for (const path of ['/check', '/api/data', '/auth/session', '/book?secret', '/_next/static/app.js#secret']) {
    const respondWith = vi.fn()
    events.fetch({ request: { mode: 'navigate', method: 'GET', url: origin + path }, respondWith })
    expect(respondWith).not.toHaveBeenCalled()
  }
})

test('019 AC-6 a hosting fallback page cannot replace a missing script', async () => {
  const { run, saved } = worker(false, true)
  await expect(run('install')).rejects.toThrow()
  expect(saved.get('constancia-book:?v=new')?.has('/book')).toBe(false)
})
