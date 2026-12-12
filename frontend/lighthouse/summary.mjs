// Prints the median run of every page measured by `lhci collect` as a Markdown table.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = process.argv[2] ?? '.lighthouseci'
const runs = readdirSync(dir)
  .filter((f) => f.startsWith('lhr-') && f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8')))

const byUrl = Map.groupBy(runs, (lhr) => new URL(lhr.requestedUrl).pathname.replace(/\d+$/, ':id'))
const score = (lhr, id) => Math.round(lhr.categories[id].score * 100)
const ms = (lhr, id) => `${(lhr.audits[id].numericValue / 1000).toFixed(1)} s`
const kb = (bytes) => `${Math.round(bytes / 1024)} KB`
const transfer = (lhr, type) =>
  lhr.audits['resource-summary'].details.items.find((i) => i.resourceType === type)?.transferSize ??
  0

console.log(
  '| Strona | Wydajność | Dostępność | Dobre praktyki | SEO | FCP | LCP | TBT | CLS | Speed Index | JS | Razem |',
)
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|')
for (const [path, list] of byUrl) {
  // The run with the median performance score, as `lhci assert` does with median-run.
  const lhr = list.toSorted((a, b) => score(a, 'performance') - score(b, 'performance'))[
    Math.floor(list.length / 2)
  ]
  const tbt = `${Math.round(lhr.audits['total-blocking-time'].numericValue)} ms`
  const cls = lhr.audits['cumulative-layout-shift'].numericValue.toFixed(3)
  console.log(
    `| \`${path}\` | ${score(lhr, 'performance')} | ${score(lhr, 'accessibility')} | ${score(lhr, 'best-practices')} | ${score(lhr, 'seo')} | ${ms(lhr, 'first-contentful-paint')} | ${ms(lhr, 'largest-contentful-paint')} | ${tbt} | ${cls} | ${ms(lhr, 'speed-index')} | ${kb(transfer(lhr, 'script'))} | ${kb(transfer(lhr, 'total'))} |`,
  )
}
