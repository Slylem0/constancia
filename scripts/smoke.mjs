const [site] = process.argv.slice(2)
if (!site) {
  console.error('Usage: npm run smoke -- <deployed site URL>')
  process.exit(1)
}

for (const [path, heading] of [['/', 'constancia'], ['/v', 'Verify a document']]) {
  const response = await fetch(new URL(path, site), { signal: AbortSignal.timeout(15_000) })
  const html = await response.text()
  if (!response.ok || !html.includes(`<h1>${heading}</h1>`)) {
    throw new Error(`${path}: expected HTTP 200 and the ${heading} heading, received ${response.status}`)
  }
  console.log(`${path}: HTTP ${response.status} and expected heading`)
}
