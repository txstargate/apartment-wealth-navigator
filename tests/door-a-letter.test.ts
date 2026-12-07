import { readFileSync } from 'node:fs'
import { test, expect } from 'vitest'
import { letterCodeFrom, letterCodeMessage } from '../src/lib/letter-code'

// Door A QR page (2026-12-07): every mailed letter prints its own
// /m/<code>/ address. Vercel rewrites each code to the one /m/ page, and the
// page reads the code back from the address bar for the GHL lead.

test('reads the code from /m/<code>/ with or without the trailing slash', () => {
  expect(letterCodeFrom('/m/TEST123/')).toBe('TEST123')
  expect(letterCodeFrom('/m/TEST123')).toBe('TEST123')
  expect(letterCodeFrom('/m/ab-12_C/')).toBe('ab-12_C')
})

test('falls back to ?c= when the path carries no code', () => {
  expect(letterCodeFrom('/m/', '?c=Q42')).toBe('Q42')
  expect(letterCodeFrom('/m/', 'c=Q42')).toBe('Q42')
  expect(letterCodeFrom('/m/P7/', '?c=Q42')).toBe('P7')
})

test('bare /m/ gives an empty code and the message says none', () => {
  expect(letterCodeFrom('/m/')).toBe('')
  expect(letterCodeFrom('/m/', '')).toBe('')
  expect(letterCodeMessage('')).toBe('letter_code=none')
  expect(letterCodeMessage('TEST123')).toBe('letter_code=TEST123')
})

test('strips anything that is not a letter, digit, dash or underscore and caps the length', () => {
  expect(letterCodeFrom('/m/%3Cscript%3E/')).toBe('script')
  expect(letterCodeFrom('/m/', '?c=a%20b')).toBe('ab')
  expect(letterCodeFrom('/m/' + 'x'.repeat(100) + '/')).toHaveLength(40)
  expect(letterCodeFrom('/m/%E0%A4%A/')).toBe('E0A4A')
})

const page = readFileSync('src/pages/m/index.astro', 'utf8')

test('the page is a noindex landing page that posts the Door A Letter lead', () => {
  expect(page).toMatch(/<Base[\s\S]*?\blanding\b[\s\S]*?>/)
  expect(page).toMatch(/<Base[\s\S]*?\bnoindex\b[\s\S]*?>/)
  expect(page).toContain("toolName: 'Door A Letter'")
  expect(page).toContain("sourcePage: '/m/'")
  expect(page).toContain('letterCodeMessage(')
  expect(page).toContain("lastName: ''")
  expect(page).not.toContain('JsonLd')
  expect(page).not.toContain('\u2014')
  expect(page).not.toContain('P.E.')
  expect(page).toContain('Shafiq Hirani, MBA, CCIM')
  expect(page).toContain('Associate Broker, RE/MAX Distinctive Commercial')
  expect(page).toContain("Send my building's address")
})

test('only the address and email are required; phone never is', () => {
  const inputs = page.match(/<input[^>]*>/g) ?? []
  const required = inputs.filter((i) => /\brequired\b/.test(i)).map((i) => i.match(/id="([^"]+)"/)?.[1])
  expect(required.sort()).toEqual(['address', 'email'])
})

test('Base emits robots noindex when asked', () => {
  const base = readFileSync('src/layouts/Base.astro', 'utf8')
  expect(base).toContain('noindex?: boolean')
  expect(base).toContain('content="noindex,nofollow"')
})

test('vercel.json rewrites every /m/<code> to the /m/ page and the sitemap skips /m/', () => {
  const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'))
  const rewrites = vercel.rewrites as { source: string; destination: string }[]
  expect(rewrites).toContainEqual({ source: '/m/:code', destination: '/m/' })
  expect(rewrites).toContainEqual({ source: '/m/:code/', destination: '/m/' })
  expect(vercel.redirects.some((r: { source: string }) => r.source.startsWith('/m/'))).toBe(false)
  expect(readFileSync('astro.config.mjs', 'utf8')).toContain("startsWith('/m/')")
})

test('the letter page shows the GHL number in its header, and no other page does', () => {
  const page = readFileSync('src/pages/m/index.astro', 'utf8')
  expect(page).toContain('headerPhone="202-760-2977"')
  expect(page).not.toContain('202-290-1055')
  // The site header keeps the mobile number as its default.
  expect(readFileSync('src/components/Header.astro', 'utf8')).toContain("phone ?? '202-290-1055'")
})
