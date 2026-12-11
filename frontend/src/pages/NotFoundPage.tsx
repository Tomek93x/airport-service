import { useTranslation } from 'react-i18next'

import { ErrorScreen } from '@/components/common/ErrorScreen'

export default function NotFoundPage() {
  const { t } = useTranslation()
  return (
    <ErrorScreen code="404" title={t('errors.notFoundTitle')} body={t('errors.notFoundBody')} />
  )
}
