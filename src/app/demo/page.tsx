import type { Metadata } from 'next'
import { DemoTour } from '../../components/demo/demo-tour'
import { catalogs } from '../../i18n/catalogs'
import '../demo.css'

// Spec 012: a static page. It renders the same HTML for everyone and makes no call of its own.
export const metadata: Metadata = {
  title: catalogs.en['demo.meta.title'],
  description: catalogs.en['demo.meta.description'],
}

export default function DemoPage() {
  return <DemoTour />
}
