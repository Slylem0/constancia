import type { NextConfig } from 'next'

const config: NextConfig = {
  async headers() {
    const origins = new Set(["'self'"])
    for (const endpoint of [process.env.AMPLIFY_BACKEND_URL, process.env.NEXT_PUBLIC_AMPLIFY_BACKEND_URL]) {
      if (endpoint) origins.add(new URL(endpoint).origin)
    }
    // Static Next bootstrap and server-rendered Motion styles require inline content (ADR-005).
    const scripts = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''
    const policy = [
      "default-src 'self'", "script-src 'self' 'unsafe-inline'" + scripts,
      "style-src 'self' 'unsafe-inline'", "connect-src " + [...origins].join(' '),
      "img-src 'self' data: blob:", "font-src 'self'", "frame-ancestors 'none'",
      "base-uri 'self'", "form-action 'self'", "object-src 'none'",
    ].join('; ')
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: policy },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // Dictation (spec 016) needs the page's own microphone; the browser still asks the person.
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(self), geolocation=()' },
        ],
      },
      { source: '/v', headers: [
        { key: 'Referrer-Policy', value: 'no-referrer' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
      ] },
      {
        source: '/((?!api/|_next/static|_next/image).*)',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
      {
        source: '/(.*\\.woff2|og\\.png|icon\\.svg|apple-icon\\.png|favicon\\.ico|google-g\\.png)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }],
      },
      { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ]
  },
  async rewrites() {
    return [{ source: '/book', destination: '/' }, { source: '/favicon.ico', destination: '/icon.svg' }]
  },
  agentRules: false,
  experimental: { agentUpgrade: false },
}

export default config
