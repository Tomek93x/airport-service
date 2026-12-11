// Set the theme before the first paint (no light flash in dark mode). A separate file,
// not an inline script, so the Content-Security-Policy can stay "script-src 'self'".
;(function () {
  var saved = localStorage.getItem('airport.theme')
  var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  if (dark) document.documentElement.classList.add('dark')
  var lang = localStorage.getItem('airport.lang')
  if (lang) document.documentElement.lang = lang
})()
