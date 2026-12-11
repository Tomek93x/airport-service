import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'

import { occupancy } from '@/lib/format'
import { cn } from '@/lib/utils'

export function OccupancyBar({
  capacity,
  available,
  className,
}: {
  capacity: number
  available: number
  className?: string
}) {
  const { t } = useTranslation()
  const share = occupancy(capacity, available)
  const percent = Math.round(share * 100)
  const tone = share >= 0.9 ? 'bg-destructive' : share >= 0.7 ? 'bg-highlight' : 'bg-success'
  return (
    <div className={cn('space-y-1', className)}>
      <div
        className="h-1.5 overflow-hidden rounded-full bg-muted"
        role="meter"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label={t('flight.occupancy', { percent })}
      >
        <motion.div
          className={cn('h-full rounded-full', tone)}
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      </div>
      <p className="text-xs text-muted-foreground">{t('flight.occupancy', { percent })}</p>
    </div>
  )
}
