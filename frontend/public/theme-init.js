// Set the theme before the first paint (no light flash in dark mode). Inlined in the HTML
// at build time and allowed by its hash in the CSP (scripts/prerender.mjs).
;(function () {
  var saved = localStorage.getItem('airport.theme')
  var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  if (dark) document.documentElement.classList.add('dark')
  var lang = localStorage.getItem('airport.lang')
  if (lang) document.documentElement.lang = lang
})()
