// Writes the HTML pages after `vite build` and the server build of src/prerender.tsx:
//   dist/index.html     home page prerendered in Polish (also when the language is unknown)
//   dist/index.en.html  home page prerendered in English
//   dist/app.html       empty shell for every other route (rendered in the browser)
// nginx picks the file (frontend/nginx/default.conf); vite preview does the same
// (vite.config.ts), so the e2e tests run against the same pages.
//
// Nothing blocks the first paint but the HTML itself: the stylesheet (15 KB gzipped) and
// the theme script (set the theme before painting) are inlined. The CSP allows that script
// by its hash, which must match nginx/security-headers.conf (checked here).
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'

const { render, documentMeta } = await import('../.prerender/prerender.js')

let template = readFileSync('dist/index.html', 'utf8')
const ROOT = '<div id="root"></div>'
if (!template.includes(ROOT)) throw new Error('index.html: no empty #root')

// stylesheet -> <style>. A disabled <link> to the same file stays: browsers do not fetch
// it, and it tells Vite's preloader of lazy pages that this stylesheet is already on the
// page (it would download it again and hold the lazy page until it had).
const stylesheet = /<link rel="stylesheet" crossorigin href="(\/assets\/index-[\w-]+\.css)">/
const css = template.match(stylesheet)
if (!css) throw new Error('index.html: main stylesheet not found')
template = template.replace(
  stylesheet,
  () =>
    `<style>${readFileSync(`dist${css[1]}`, 'utf8')}</style>` +
    `<link rel="stylesheet" href="${css[1]}" disabled>`,
)

// theme script -> inline, allowed by hash
const themeScript = readFileSync('dist/theme-init.js', 'utf8')
const hash = `'sha256-${createHash('sha256').update(themeScript).digest('base64')}'`
const headers = readFileSync('nginx/security-headers.conf', 'utf8')
if (!headers.includes(`script-src 'self' ${hash}`)) {
  throw new Error(
    `public/theme-init.js changed: put script-src 'self' ${hash} in nginx/security-headers.conf`,
  )
}
template = template.replace(
  '<script src="/theme-init.js"></script>',
  () => `<script>${themeScript}</script>`,
)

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
    .replace(ROOT, () => `<div id="root" data-prerendered="${language}">${html}</div>`)
    // English text needs no Polish letters: skip preloading those two small fonts
    .replace(language === 'en' ? /\s*<link rel="preload"[^>]*-pl-[\w-]+\.woff2"[^>]*>/g : /$^/, '')
  if (!page.includes(`data-prerendered="${language}"`)) throw new Error(`${file}: not written`)
  writeFileSync(file, page)
  console.log(`prerendered / (${language}) -> ${file}: ${Math.round(page.length / 1024)} KB`)
}
