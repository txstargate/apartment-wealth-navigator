import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test, expect } from 'vitest'

// PageSpeed pass, 2026-12-04: self-hosted fonts, inline styles, readable
// footer gold, two security headers, smaller images with no visible loss.

const read = (p: string) => readFileSync(p, 'utf8')

test('fonts are served from this site, not requested from Google by the visitor', () => {
  const base = read('src/layouts/Base.astro')
  expect(base).not.toContain('fonts.googleapis.com')
  expect(base).not.toContain('fonts.gstatic.com')
  expect(base).toContain("import { Font } from 'astro:assets'")
  const config = read('astro.config.mjs')
  expect(config).toContain("cssVariable: '--font-inter'")
  expect(config).toContain("cssVariable: '--font-playfair'")
  const tokens = read('src/styles/tokens.css')
  expect(tokens).toContain('--font-headline: var(--font-playfair)')
  expect(tokens).toContain('--font-body: var(--font-inter)')
})

test('stylesheets are built into each page so they do not delay the first paint', () => {
  expect(read('astro.config.mjs')).toMatch(/inlineStylesheets: 'always'/)
})

function luminance(hex: string): number {
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

test('small gold text in the footer passes the 4.5 to 1 contrast rule on white', () => {
  const ink = read('src/styles/tokens.css').match(/--color-accent-ink: #([0-9A-Fa-f]{6})/)?.[1]
  expect(ink).toBeDefined()
  expect(1.05 / (luminance(ink!) + 0.05)).toBeGreaterThanOrEqual(4.5)
  const footer = read('src/components/Footer.astro')
  for (const selector of ['.site-footer__latin,', '.site-footer__resources-label']) {
    const rule = footer.slice(footer.indexOf(selector)).split('}')[0]
    expect(rule).toContain('color: var(--color-accent-ink)')
  }
})

test('other sites cannot frame the pages or hold a handle on the window', () => {
  const vercel = JSON.parse(read('vercel.json'))
  const all = vercel.headers.find((h: { source: string }) => h.source === '/(.*)')
  const headers = Object.fromEntries(all.headers.map((h: { key: string; value: string }) => [h.key, h.value]))
  expect(headers['X-Frame-Options']).toBe('SAMEORIGIN')
  expect(headers['Cross-Origin-Opener-Policy']).toBe('same-origin-allow-popups')
})

test('video files are kept for a day by the browser instead of rechecked every loop', () => {
  const video = JSON.parse(read('vercel.json')).headers.find((h: { source: string }) => h.source === '/video/(.*)')
  expect(video?.headers).toEqual([{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=2592000' }])
})

test('every page has one address: the one ending in a slash', () => {
  expect(JSON.parse(read('vercel.json')).trailingSlash).toBe(true)
  const offenders: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`
      if (entry.isDirectory()) walk(path)
      else if (/\.(astro|md|mdx|ts|json)$/.test(path)) {
        // Internal links: href="/x", href: '/x', markdown ](/x), and templates
        // href={`/x/${id}`}. A last segment with a dot is a file, not a page.
        for (const m of read(path).matchAll(/(?:href="|href: '|href=\{`|\]\()(\/(?!\/)[^"'`)\s]*(?:\$\{[^}]+\}[^"'`)\s]*)*)/g)) {
          const bare = m[1].split(/[#?]/)[0]
          const last = bare.split('/').pop() ?? ''
          if (bare && !bare.endsWith('/') && !last.includes('.')) offenders.push(`${path}: ${m[1]}`)
        }
      }
    }
  }
  walk('src')
  expect(offenders).toEqual([])
})

test('homepage photographs add an AVIF copy and leave the WebP files as they were', () => {
  const index = read('src/pages/index.astro')
  // <Picture quality> would lower the WebP fallback too, so the AVIF source is
  // built on its own and the <Image> underneath keeps its default quality.
  expect(index).not.toContain('<Picture')
  expect(index).toMatch(/<source type="image\/avif" srcset=\{heroAvif\.srcSet\.attribute\} sizes="100vw"/)
  expect(index).toMatch(/<source\s+type="image\/avif"\s+srcset=\{tileAvif\.get\(tile\.href\)!\.srcSet\.attribute\}/)
  expect(index).not.toMatch(/<Image[^>]*quality=/)
  // The flat diagram tile gets no AVIF copy: AVIF could not match its sharpness.
  expect(index).toMatch(/tile\.diagram\s*\?\s*undefined/)
})
