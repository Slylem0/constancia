import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { catalogs, defaultLocale } from '../i18n/catalogs'
import { barColors, headScript } from '../theme/theme'
import './tokens.css'
import './layout.css'

const en = catalogs.en
const image = { url: '/og.png', width: 1200, height: 630, alt: en['meta.imageAlt'] }

// Link previews are static English: crawlers send no language preference. No tag ever carries a
// token: certificate tokens live in the URL fragment, which no server or crawler receives.
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://constancia.amplify.app'),
  title: en['meta.title'],
  description: en['meta.description'],
  openGraph: {
    type: 'website', siteName: 'Constancia', locale: 'en_US', alternateLocale: ['es_CO'],
    title: en['meta.title'], description: en['meta.description'], images: [image],
  },
  twitter: {
    card: 'summary_large_image', title: en['meta.title'], description: en['meta.description'],
    images: [{ url: image.url, alt: image.alt }],
  },
}

// Without a choice the browser bar follows the device; a choice adds its own tag (src/theme/theme.ts).
export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: barColors.light },
    { media: '(prefers-color-scheme: dark)', color: barColors.dark },
  ],
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The script below may add `data-theme` before React starts.
    <html lang={defaultLocale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: headScript }} />
        <link rel="preload" href="/atkinson-hyperlegible-next-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/zilla-slab-600-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  )
}
