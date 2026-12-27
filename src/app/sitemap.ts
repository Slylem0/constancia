import type { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/demo', '/live', '/say', '/ask', '/check', '/format', '/sign-in', '/privacy', '/help', '/status', '/changes'].map(path => ({
    url: 'https://constancia.amplify.app' + path,
  }))
}
