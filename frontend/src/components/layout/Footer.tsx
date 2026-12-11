import { useTranslation } from 'react-i18next'

import { Logo } from '@/components/common/Logo'

export const GITHUB_URL = 'https://github.com/Tomek93x/airport-service'

export function Footer() {
  const { t } = useTranslation()
  return (
    <footer className="border-t bg-muted/40 pb-20 md:pb-0">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <Logo className="text-base text-foreground" />
          <p>{t('footer.project')} · Django REST Framework + React</p>
          <p className="max-w-md text-xs">{t('footer.credits')}</p>
        </div>
        <ul className="flex gap-5">
          <li>
            <a className="hover:text-foreground hover:underline" href="/swagger/">
              {t('footer.api')}
            </a>
          </li>
          <li>
            <a
              className="hover:text-foreground hover:underline"
              href={GITHUB_URL}
              rel="noreferrer"
              target="_blank"
            >
              {t('footer.source')}
            </a>
          </li>
        </ul>
      </div>
    </footer>
  )
}
