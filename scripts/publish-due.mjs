// Publishes queued articles on their date. Run each morning by
// .github/workflows/publish-queued.yml, so it needs no laptop.
// Queue: publish-queue.json, [{ "file": "src/content/...md", "date": "YYYY-MM-DD" }].
// An article is due from 8 AM Eastern on its date. Publishing is one change:
// draft: true becomes draft: false.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export function publishDue(root, now) {
  const t = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  )
  const today = `${t.year}-${t.month}-${t.day}`
  const open = Number(t.hour) >= 8
  const queue = JSON.parse(readFileSync(join(root, 'publish-queue.json'), 'utf8'))
  const changed = []
  for (const { file, date } of queue) {
    if (date > today || (date === today && !open)) continue
    const path = join(root, file)
    const text = readFileSync(path, 'utf8')
    const next = text.replace(/^draft:[ \t]*true[ \t]*$/m, 'draft: false')
    if (next === text) continue
    writeFileSync(path, next)
    changed.push(file)
  }
  return changed
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const changed = publishDue(process.cwd(), new Date())
  console.log(changed.length ? `publishing: ${changed.join(', ')}` : 'nothing due')
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed.join(' ')}\n`)
}
