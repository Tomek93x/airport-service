import { AnimatePresence, motion } from 'framer-motion'
import { ArrowRight, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { parseSeatKey, seatCode } from '@/lib/seats'

/** Sticky bar with the picked seats; sits above the mobile tab bar. */
export function SelectionBar({
  selected,
  onRemove,
  onContinue,
  continueLabel,
}: {
  selected: readonly string[]
  onRemove: (key: string) => void
  onContinue: () => void
  continueLabel?: string
}) {
  const { t } = useTranslation()
  return (
    <div className="sticky bottom-20 z-30 mt-6 md:bottom-4">
      <div className="flex flex-col gap-3 rounded-2xl border bg-card/95 p-3 shadow-xl backdrop-blur sm:flex-row sm:items-center sm:p-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium" aria-live="polite">
            {selected.length
              ? t('flight.selected', { count: selected.length })
              : t('flight.noneSelected')}
          </p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            <AnimatePresence initial={false}>
              {selected.map((key) => {
                const seat = parseSeatKey(key)!
                const code = seatCode(seat)
                return (
                  <motion.li
                    key={key}
                    layout
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                  >
                    <button
                      type="button"
                      onClick={() => onRemove(key)}
                      className="inline-flex items-center gap-1 rounded-full bg-highlight px-2.5 py-0.5 text-sm font-semibold text-highlight-foreground hover:bg-highlight/80"
                      aria-label={t('seat.remove', { seat: code })}
                    >
                      {code} <X className="size-3" aria-hidden />
                    </button>
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </ul>
        </div>
        <Button size="lg" disabled={!selected.length} onClick={onContinue}>
          {continueLabel ?? t('flight.continue')} <ArrowRight aria-hidden />
        </Button>
      </div>
    </div>
  )
}
