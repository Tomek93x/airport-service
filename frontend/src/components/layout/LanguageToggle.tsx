import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

/** One button: shows the language you switch to. */
export function LanguageToggle() {
  const { t, i18n } = useTranslation()
  const next = i18n.language === 'pl' ? 'en' : 'pl'
  return (
    <Button
      variant="ghost"
      size="sm"
      className="font-semibold uppercase"
      aria-label={`${t('language.toggle')}: ${t(`language.${next}`)}`}
      lang={next}
      onClick={() => void i18n.changeLanguage(next)}
    >
      {next}
    </Button>
  )
}
