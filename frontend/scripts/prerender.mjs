// Writes the prerendered home page after `vite build` and the server build of
// src/prerender.tsx:
//   dist/index.html     home page in Polish (also served when the language is unknown)
//   dist/index.en.html  home page in English
//   dist/app.html       empty shell for every other route (rendered in the browser)
// nginx picks the file (frontend/nginx/default.conf); vite preview does the same
// (vite.config.ts), so the e2e tests run against the same pages.
import { readFileSync, writeFileSync } from 'node:fs'

const { render, documentMeta } = await import('../.prerender/prerender.js')

const template = readFileSync('dist/index.html', 'utf8')
const ROOT = '<div id="root"></div>'
if (!template.includes(ROOT)) throw new Error('index.html: no empty #root')
writeFileSync('dist/app.html', template)

const escape = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

for (const [language, file] of [
  ['pl', 'dist/index.html'],
  ['en', 'dist/index.en.html'],
]) {
  const html = await render('/', language)
  const { title, description } = documentMeta(language)
  const page = template
    .replace(/<html lang="[a-z]+">/, `<html lang="${language}">`)
    .replace(/<title>[^<]*<\/title>/, `<title>${escape(title)}</title>`)
    .replace(/(<meta\s+name="description"\s+content=")[^"]*(")/, `$1${escape(description)}$2`)
    .replace(ROOT, `<div id="root" data-prerendered="${language}">${html}</div>`)
    // English text needs no Polish letters: skip preloading those two small fonts
    .replace(language === 'en' ? /\s*<link rel="preload"[^>]*-pl-[\w-]+\.woff2"[^>]*>/g : /$^/, '')
  if (!page.includes(`data-prerendered="${language}"`)) throw new Error(`${file}: not written`)
  writeFileSync(file, page)
  console.log(`prerendered / (${language}) -> ${file}: ${Math.round(page.length / 1024)} KB`)
}
