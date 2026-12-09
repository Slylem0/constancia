import { readFileSync } from 'node:fs'
import { catalogs } from '../../i18n/catalogs'
import { Verifier } from './verifier'
import './verifier.css'

export const dynamic = 'force-static'
export const metadata = {
  title: catalogs.en.verifierTitle,
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

function backendConfig() {
  const endpoint = process.env.AMPLIFY_BACKEND_URL
  const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  if (endpoint && publishableKey) return { endpoint, publishableKey }

  // Local builds can use the CLI's gitignored loopback configuration.
  try {
    const { local } = JSON.parse(readFileSync('amplify.local.json', 'utf8'))
    const url = new URL(local.endpoint)
    if (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)) {
      return { endpoint: url.origin, publishableKey: 'hpk_v1.local' }
    }
  } catch {
    // The static route can still show its unavailable state.
  }
  return { endpoint: '', publishableKey: '' }
}

export default function VerifierPage() {
  return <Verifier {...backendConfig()} />
}
