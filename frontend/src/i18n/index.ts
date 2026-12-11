import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import en from './en'
import pl from './pl'

export const LANGUAGES = ['pl', 'en'] as const
export type Language = (typeof LANGUAGES)[number]
const STORAGE_KEY = 'airport.lang'
/** Read by nginx to serve the prerendered home page in the right language. */
const COOKIE = 'airport_lang'
const inBrowser = typeof window !== 'undefined'

function initialLanguage(): Language {
  if (!inBrowser) return 'pl'
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'pl' || saved === 'en') return saved
  return navigator.language.toLowerCase().startsWith('pl') ? 'pl' : 'en'
}

export const resources = { pl: { translation: pl }, en: { translation: en } } as const

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLanguage(),
  fallbackLng: 'pl',
  interpolation: { escapeValue: false },
  returnNull: false,
})

/** Title and description of the document in a language (also used when prerendering). */
export function documentMeta(language: string) {
  return (language === 'en' ? en : pl).meta
}

function applyLanguage(language: string) {
  document.documentElement.lang = language
  localStorage.setItem(STORAGE_KEY, language)
  document.cookie = `${COOKIE}=${language}; path=/; max-age=31536000; SameSite=Lax`
  const meta = documentMeta(language)
  document.title = meta.title
  document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description)
}
if (inBrowser) {
  applyLanguage(i18n.language)
  i18n.on('languageChanged', applyLanguage)
}

/** Locale for Intl formatters. */
export function locale(language = i18n.language) {
  return language === 'en' ? 'en-GB' : 'pl-PL'
}

export default i18n
