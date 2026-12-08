import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { catalogs, defaultLocale } from '../i18n/catalogs'
import './tokens.css'
import './layout.css'

export const metadata: Metadata = { title: catalogs.en.brand }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={defaultLocale}>
      <body>{children}</body>
    </html>
  )
}
