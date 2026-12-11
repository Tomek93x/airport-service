import { motion } from 'framer-motion'
import { Plane } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useTranslation } from 'react-i18next'

import type { OrderTicket } from '@/api/types'
import { flightNumber, formatDate, formatTime } from '@/lib/format'
import { seatCode } from '@/lib/seats'
import { boardingTime, demoGate, qrPayload } from '@/lib/tickets'
import { cn } from '@/lib/utils'

export function BoardingPass({
  ticket,
  past,
  index = 0,
}: {
  ticket: OrderTicket
  past?: boolean
  index?: number
}) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const { flight } = ticket
  const code = seatCode(ticket)
  return (
    <motion.article
      initial={{ opacity: 0, y: 12, rotateX: -8 }}
      animate={{ opacity: 1, y: 0, rotateX: 0 }}
      transition={{ delay: index * 0.05 }}
      className={cn(
        'relative grid overflow-hidden rounded-2xl border bg-card shadow-md sm:grid-cols-[1fr_auto]',
        past && 'opacity-70 saturate-50',
      )}
      aria-label={`${t('trips.flight')} ${flightNumber(flight.id)}, ${t('trips.seat')} ${code}`}
    >
      <div className="p-5">
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-sm font-semibold text-primary">
            {flightNumber(flight.id)}
          </span>
          <span className="text-xs tracking-wider text-muted-foreground uppercase">
            Boarding pass
          </span>
        </div>
        <div className="mt-3 grid grid-cols-[auto_1fr_auto] items-center gap-3">
          <div>
            <p className="font-display text-3xl font-extrabold">{flight.origin.code}</p>
            <p className="text-sm text-muted-foreground">{flight.origin.closest_big_city}</p>
          </div>
          <div className="flex items-center text-muted-foreground" aria-hidden>
            <span className="h-px flex-1 border-t border-dashed" />
            <Plane className="mx-1 size-4 rotate-45 text-primary" />
            <span className="h-px flex-1 border-t border-dashed" />
          </div>
          <div className="text-right">
            <p className="font-display text-3xl font-extrabold">{flight.destination.code}</p>
            <p className="text-sm text-muted-foreground">{flight.destination.closest_big_city}</p>
          </div>
        </div>
        <dl className="mt-4 grid grid-cols-3 gap-3 text-sm sm:grid-cols-5">
          <Field
            label={t('trips.passenger')}
            className="col-span-3 sm:col-span-2"
            value={ticket.passenger_name || t('trips.noName')}
          />
          <Field label={t('trips.date')} value={formatDate(flight.departure_time, lang)} />
          <Field
            label={t('trips.boarding')}
            value={formatTime(boardingTime(flight.departure_time), lang)}
          />
          <Field label={t('trips.gate')} value={demoGate(flight.id)} />
          <Field label={t('trips.seat')} value={code} strong />
        </dl>
      </div>
      {/* perforation */}
      <div className="relative border-t border-dashed sm:border-t-0 sm:border-l" aria-hidden>
        <span className="absolute -top-3 -left-3 size-6 rounded-full bg-background sm:-top-3 sm:-left-3" />
        <span className="absolute -top-3 -right-3 size-6 rounded-full bg-background sm:top-auto sm:-bottom-3 sm:-left-3" />
      </div>
      <div className="flex items-center justify-center gap-4 p-5 sm:flex-col sm:border-l sm:border-dashed">
        <div className="rounded-lg bg-white p-2">
          <QRCodeSVG
            value={qrPayload(ticket)}
            size={96}
            level="M"
            role="img"
            aria-label={t('trips.qr', { seat: code })}
          />
        </div>
        <p className="font-display text-2xl font-bold sm:hidden">{code}</p>
      </div>
    </motion.article>
  )
}

function Field({
  label,
  value,
  strong,
  className,
}: {
  label: string
  value: string
  strong?: boolean
  className?: string
}) {
  return (
    <div className={className}>
      <dt className="text-xs text-muted-foreground uppercase">{label}</dt>
      <dd className={cn('truncate font-semibold', strong && 'text-lg text-primary')}>{value}</dd>
    </div>
  )
}
