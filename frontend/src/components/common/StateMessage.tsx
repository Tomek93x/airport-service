import { motion } from 'framer-motion'
import { CloudOff, Plane, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { ApiError } from '@/api/client'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface StateMessageProps {
  icon?: LucideIcon
  title: string
  body?: ReactNode
  action?: ReactNode
  tone?: 'neutral' | 'error'
  className?: string
}

/** Empty and error states share one look: an icon in a soft circle, a title, a hint, an action. */
export function StateMessage({
  icon: Icon = Plane,
  title,
  body,
  action,
  tone = 'neutral',
  className,
}: StateMessageProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-dashed px-6 py-12 text-center',
        className,
      )}
    >
      <span
        className={cn(
          'grid size-14 place-items-center rounded-full',
          tone === 'error'
            ? 'bg-destructive/10 text-destructive'
            : 'bg-accent text-accent-foreground',
        )}
      >
        <Icon className="size-6" aria-hidden />
      </span>
      <h2 className="text-xl font-semibold">{title}</h2>
      {body && <p className="text-muted-foreground">{body}</p>}
      {action && <div className="mt-2 flex flex-wrap justify-center gap-2">{action}</div>}
    </motion.div>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useTranslation()
  const body =
    error instanceof ApiError
      ? error.status === 429
        ? t('errors.rateLimited')
        : t('errors.generic')
      : t('errors.network')
  return (
    <StateMessage
      icon={CloudOff}
      tone="error"
      title={t('errors.title')}
      body={body}
      action={onRetry && <Button onClick={onRetry}>{t('errors.retry')}</Button>}
    />
  )
}
