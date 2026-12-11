import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

import en from './en'
import pl from './pl'

export const LANGUAGES = ['pl', 'en'] as const
export type Language = (typeof LANGUAGES)[number]
const STORAGE_KEY = 'airport.lang'

function initialLanguage(): Language {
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

function applyLanguage(language: string) {
  document.documentElement.lang = language
  localStorage.setItem(STORAGE_KEY, language)
  const messages = language === 'en' ? en : pl
  document.title = messages.meta.title
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute('content', messages.meta.description)
}
applyLanguage(i18n.language)
i18n.on('languageChanged', applyLanguage)

/** Locale for Intl formatters. */
export function locale(language = i18n.language) {
  return language === 'en' ? 'en-GB' : 'pl-PL'
}

export default i18n
