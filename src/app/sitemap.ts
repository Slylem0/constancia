import type { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  return ['/', '/demo', '/sign-in', '/privacy'].map(path => ({
    url: 'https://constancia.amplify.app' + path,
  }))
}
