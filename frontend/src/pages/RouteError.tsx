import { useTranslation } from 'react-i18next'
import { isRouteErrorResponse, useRouteError } from 'react-router'

import { ErrorScreen } from '@/components/common/ErrorScreen'
import { Footer } from '@/components/layout/Footer'
import { Header } from '@/components/layout/Header'

/** Router error boundary: a crash in a page still shows the site chrome and a way back. */
export function RouteError() {
  const { t } = useTranslation()
  const error = useRouteError()
  const status = isRouteErrorResponse(error) ? error.status : 500
  if (import.meta.env.DEV) console.error(error)
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className="flex-1">
        {status === 404 ? (
          <ErrorScreen
            code="404"
            title={t('errors.notFoundTitle')}
            body={t('errors.notFoundBody')}
          />
        ) : (
          <ErrorScreen code={String(status)} title={t('errors.title')} body={t('errors.generic')} />
        )}
      </main>
      <Footer />
    </div>
  )
}
