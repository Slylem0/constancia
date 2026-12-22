import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/demo', '/sign-in', '/privacy'],
      disallow: ['/api', '/confirm', '/join', '/your-data', '/v'],
    },
    sitemap: 'https://constancia.amplify.app/sitemap.xml',
  }
}
