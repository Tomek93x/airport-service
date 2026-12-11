import { motion } from 'framer-motion'
import { ChevronRight, Plane } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import type { FlightListItem } from '@/api/types'
import { Badge } from '@/components/ui/badge'
import { durationMinutes, flightNumber, formatDate, formatDuration, formatTime } from '@/lib/format'
import { cn } from '@/lib/utils'

import { OccupancyBar } from './OccupancyBar'

export function FlightCard({ flight, index = 0 }: { flight: FlightListItem; index?: number }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const minutes = durationMinutes(flight.departure_time, flight.arrival_time)
  const few = flight.tickets_available <= 10
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index, 8) * 0.03 }}
    >
      <Link
        to={`/flights/${flight.id}`}
        className="group grid gap-4 rounded-2xl border bg-card p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md sm:grid-cols-[1fr_auto] sm:p-5"
        aria-label={`${flight.origin.closest_big_city} – ${flight.destination.closest_big_city}, ${formatDate(flight.departure_time, lang)} ${formatTime(flight.departure_time, lang)}`}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-mono font-semibold text-foreground">
              {flightNumber(flight.id)}
            </span>
            <span>·</span>
            <span>
              {formatDate(flight.departure_time, lang, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </span>
            <span>·</span>
            <span className="truncate">{flight.airplane}</span>
          </div>
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3">
            <Endpoint
              time={formatTime(flight.departure_time, lang)}
              code={flight.origin.code}
              city={flight.origin.closest_big_city}
            />
            <div className="flex flex-col items-center gap-1 px-1">
              <span className="text-xs text-muted-foreground">{formatDuration(minutes, lang)}</span>
              <div className="relative flex w-full items-center">
                <span className="size-1.5 rounded-full bg-muted-foreground/50" />
                <span className="h-px flex-1 border-t border-dashed border-muted-foreground/50" />
                <Plane
                  className="size-4 rotate-45 text-primary transition-transform group-hover:translate-x-1"
                  aria-hidden
                />
                <span className="h-px flex-1 border-t border-dashed border-muted-foreground/50" />
                <span className="size-1.5 rounded-full bg-muted-foreground/50" />
              </div>
              <span className="text-xs text-muted-foreground">{t('flight.duration')}</span>
            </div>
            <Endpoint
              time={formatTime(flight.arrival_time, lang)}
              code={flight.destination.code}
              city={flight.destination.closest_big_city}
              align="end"
            />
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 border-t pt-3 sm:w-48 sm:flex-col sm:items-stretch sm:justify-center sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
          <div className="flex-1 space-y-2 sm:flex-none">
            <Badge
              variant={few ? 'destructive' : 'secondary'}
              className={cn(!few && 'bg-success/15 text-success')}
            >
              {t('flight.seatsLeft', { count: flight.tickets_available })}
            </Badge>
            <OccupancyBar
              capacity={flight.airplane_capacity}
              available={flight.tickets_available}
            />
          </div>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
            {t('flight.choose')}{' '}
            <ChevronRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </span>
        </div>
      </Link>
    </motion.li>
  )
}

function Endpoint({
  time,
  code,
  city,
  align = 'start',
}: {
  time: string
  code?: string
  city: string
  align?: 'start' | 'end'
}) {
  return (
    <div className={cn('min-w-0', align === 'end' && 'text-right')}>
      <p className="font-display text-2xl font-bold tabular-nums sm:text-3xl">{time}</p>
      <p className="truncate text-sm text-muted-foreground">
        <span className="font-mono font-semibold text-foreground">{code}</span> {city}
      </p>
    </div>
  )
}

export function FlightCardSkeleton() {
  return (
    <li className="grid gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-[1fr_12rem]" aria-hidden>
      <div className="space-y-3">
        <div className="h-3 w-48 animate-pulse rounded bg-muted" />
        <div className="flex items-center justify-between gap-4">
          <div className="h-10 w-24 animate-pulse rounded bg-muted" />
          <div className="h-2 flex-1 animate-pulse rounded bg-muted" />
          <div className="h-10 w-24 animate-pulse rounded bg-muted" />
        </div>
      </div>
      <div className="space-y-2">
        <div className="h-5 w-28 animate-pulse rounded-full bg-muted" />
        <div className="h-1.5 animate-pulse rounded-full bg-muted" />
      </div>
    </li>
  )
}
