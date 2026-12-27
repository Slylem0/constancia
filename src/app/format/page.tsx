import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { sample } from '../../lib/proof/server'
import { encode } from '../../lib/proof/check'
import { catalogs, type Locale } from '../../i18n/catalogs'
import { Guide } from './guide'
import '../v/verifier.css'
import './format.css'

export const dynamic = 'force-static'
export const metadata = { title: catalogs.en['format.title'], referrer: 'no-referrer' }

function download(text: string) {
  return 'data:text/plain;charset=utf-8;base64,' + Buffer.from(text).toString('base64')
}

export default function Page() {
  // Ship a matching public sample pin and document digest with the two signed examples.
  const { samples, keys } = sample('format')
  const pin = JSON.parse(readFileSync('tools/verify/vectors/pins.json', 'utf8')).sample
  const tool = readFileSync('tools/verify/verify.mjs', 'utf8').replace(pin, keys.sample)
  const vector = JSON.parse(readFileSync('tools/verify/vectors/sample.json', 'utf8'))
  const originalDigest = createHash('sha256').update(encode(vector.content)).digest('hex')
  const doc = readFileSync('docs/format/certificate-v1.md', 'utf8').replace(pin, keys.sample)
  function downloads(locale: Locale) {
    const { file } = samples[locale]
    const digest = createHash('sha256').update(encode(file.content)).digest('hex')
    return { tool: download(tool), sample: download(encode(file)), doc: download(doc.replace(originalDigest, digest)) }
  }
  return <Guide downloads={{ en: downloads('en'), 'es-CO': downloads('es-CO') }} />
}
