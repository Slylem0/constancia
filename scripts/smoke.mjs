const [site] = process.argv.slice(2)
if (!site) {
  console.error('Usage: npm run smoke -- <deployed site URL>')
  process.exit(1)
}

for (const [path, heading] of [
  ['/', 'Your payments, confirmed by the people who paid you.'], ['/v', 'Verify a document'], ['/say', 'One payment, one sentence'],
  ['/live', 'One payment, two screens'], ['/check', 'Try to make this say more.'], ['/ask', 'Ask for a payment history'],
  ['/help', 'Help'], ['/changes', 'What’s new'],
]) {
  const response = await fetch(new URL(path, site), { signal: AbortSignal.timeout(15_000) })
  const html = await response.text()
  // The heading may carry attributes or wrap a link (the home wordmark is <h1 class><a>…</a></h1>).
  const h1 = new RegExp(`<h1[^>]*>(?:<a[^>]*>)?${heading}(?:</a>)?</h1>`)
  if (!response.ok || !h1.test(html)) {
    throw new Error(`${path}: expected HTTP 200 and the ${heading} heading, received ${response.status}`)
  }
  console.log(`${path}: HTTP ${response.status} and expected heading`)
}
