type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }

function quote(value: string): string {
  if (/[\uD800-\uDFFF]/u.test(value)) throw new TypeError('Expected a well-formed Unicode string')
  return JSON.stringify(value)
}

// RFC 8785 orders object properties by UTF-16 code units, leaving arrays in order.
export function canonicalize(value: JsonValue): string {
  if (Array.isArray(value)) return '[' + value.map(canonicalize).join(',') + ']'
  if (value !== null && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(key => quote(key) + ':' + canonicalize(value[key])).join(',') + '}'
  }
  if (typeof value === 'string') return quote(value)
  if (typeof value === 'number' && !Number.isFinite(value)) throw new TypeError('Expected a finite JSON number')
  return JSON.stringify(value)
}

export async function fingerprint(canonical: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}

const tokenPattern = /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/

export function readToken(hash: string): string | null {
  const token = hash.slice(3)
  return hash.startsWith('#t=') && token.length === 43 && tokenPattern.test(token) ? token : null
}

export function verificationPath(token: string): string {
  const fragment = '#t=' + token
  if (!readToken(fragment)) throw new TypeError('Invalid certificate token')
  return '/v' + fragment
}

export function shortCode(digest: string): string {
  return digest.slice(0, 16).toUpperCase().match(/.{4}/g)?.join('-') ?? ''
}

export function matchesPaper(code: string, digest: string): boolean {
  const normalized = code.trim()
  return /^(?:[a-f0-9]{16}|[a-f0-9]{4}(?:-[a-f0-9]{4}){3})$/i.test(normalized)
    && normalized.replaceAll('-', '').toLowerCase() === digest.slice(0, 16)
}
