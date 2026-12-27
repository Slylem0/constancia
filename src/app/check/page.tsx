import '../v/verifier.css'
import './check.css'
import { catalogs } from '../../i18n/catalogs'
import { issuerKeys } from '../../lib/proof/issuer-keys'
import { sample } from '../../lib/proof/server'
import { Checker } from './checker'

export const dynamic = 'force-static'
export const metadata = { title: catalogs.en['check.title'], referrer: 'no-referrer' }

export default function Page() {
  const { samples, keys } = sample()
  return <Checker samples={samples} keys={{ ...issuerKeys, ...keys }} />
}
