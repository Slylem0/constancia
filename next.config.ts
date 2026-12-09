import type { NextConfig } from 'next'

const config: NextConfig = {
  async headers() {
    // Every document route revalidates so users never see a stale page after a deploy.
    // Hashed build assets are excluded and keep Next.js's immutable caching.
    return [{
      source: '/((?!_next/static|_next/image).*)',
      headers: [{ key: 'Cache-Control', value: 'no-cache' }],
    }]
  },
  agentRules: false,
  experimental: { agentUpgrade: false },
}

export default config
