import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, expect } from 'vitest'
import { publishDue } from '../scripts/publish-due.mjs'

function site(queue: { file: string; date: string }[], draft = 'true') {
  const root = mkdtempSync(join(tmpdir(), 'pub-'))
  mkdirSync(join(root, 'c'))
  for (const q of queue) writeFileSync(join(root, q.file), `---\ntitle: x\ndraft: ${draft}\n---\nbody\n`)
  writeFileSync(join(root, 'publish-queue.json'), JSON.stringify(queue))
  return root
}

const queue = [
  { file: 'c/a.md', date: '2027-01-01' },
  { file: 'c/b.md', date: '2027-01-02' },
]
const read = (root: string, f: string) => readFileSync(join(root, f), 'utf8')

test('publishes only what is due, from 8 AM Eastern', () => {
  const root = site(queue)
  // 7:59 AM Eastern on January 1
  expect(publishDue(root, new Date('2027-01-01T12:59:00Z'))).toEqual([])
  // 8:07 AM Eastern
  expect(publishDue(root, new Date('2027-01-01T13:07:00Z'))).toEqual(['c/a.md'])
  expect(read(root, 'c/a.md')).toContain('draft: false')
  expect(read(root, 'c/b.md')).toContain('draft: true')
})

test('catches up after a missed day and never republishes', () => {
  const root = site(queue)
  expect(publishDue(root, new Date('2027-01-03T03:00:00Z'))).toEqual(['c/a.md', 'c/b.md'])
  expect(publishDue(root, new Date('2027-01-03T15:00:00Z'))).toEqual([])
})

test('a queued file that does not exist stops the run', () => {
  const root = site(queue)
  writeFileSync(join(root, 'publish-queue.json'), JSON.stringify([{ file: 'c/gone.md', date: '2027-01-01' }]))
  expect(() => publishDue(root, new Date('2027-01-02T15:00:00Z'))).toThrow(/gone\.md/)
})
