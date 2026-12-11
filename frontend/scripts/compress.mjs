// Precompresses the build for nginx (gzip_static): every text file over 1 KB gets a .gz
// (gzip -9) next to it, so nginx sends it without compressing on each request, and smaller
// than its on-the-fly level 6.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const TEXT = /\.(html|js|mjs|css|svg|json|txt|xml|webmanifest)$/
const files = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? files(path) : [path]
  })

let before = 0
let after = 0
for (const file of files('dist').filter((path) => TEXT.test(path))) {
  const data = readFileSync(file)
  if (data.length < 1024) continue
  const gz = gzipSync(data, { level: 9 })
  writeFileSync(`${file}.gz`, gz)
  before += data.length
  after += gz.length
}
console.log(
  `precompressed: ${Math.round(before / 1024)} KB -> ${Math.round(after / 1024)} KB (gzip -9)`,
)
