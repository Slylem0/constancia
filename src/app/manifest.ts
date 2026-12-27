import type { MetadataRoute } from 'next'
import { catalogs } from '../i18n/catalogs'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: catalogs.en.brand,
    short_name: catalogs.en.brand,
    start_url: '/book',
    scope: '/book',
    display: 'standalone',
    theme_color: '#1B2140',
    background_color: '#FBFBF8',
    icons: [192, 512].flatMap((size) =>
      (['any', 'maskable'] as const).map((purpose) => ({
        src: `/book-${size}.png`,
        sizes: `${size}x${size}`,
        type: 'image/png',
        purpose,
      })),
    ),
  }
}
