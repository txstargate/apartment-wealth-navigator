// Door A letter codes (2026-12-07). Each mailed letter prints its own
// address, apartmentwealthnavigator.com/m/<code>/. vercel.json rewrites
// every code to the one /m/ page, so the code stays in the address bar and
// the page reads it from location.pathname. A ?c= query is the fallback.
// Bare /m/ gives an empty code. No DOM here, so the helper is testable.

const MAX_CODE_LENGTH = 40

function clean(raw: string): string {
  let value = raw
  try {
    value = decodeURIComponent(raw)
  } catch {
    // A malformed escape keeps the raw text; the filter below still applies.
  }
  return value.replace(/[^A-Za-z0-9_-]/g, '').slice(0, MAX_CODE_LENGTH)
}

export function letterCodeFrom(pathname: string, search = ''): string {
  const match = pathname.match(/^\/m\/([^/]+)\/?$/)
  const fromPath = match ? clean(match[1]) : ''
  if (fromPath) return fromPath
  return clean(new URLSearchParams(search).get('c') ?? '')
}

// The GHL message field carries the code, or "none" for a bare /m/ visit.
export function letterCodeMessage(code: string): string {
  return `letter_code=${code || 'none'}`
}
