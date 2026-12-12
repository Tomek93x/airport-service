import { ArrowLeft, Plane, PlaneTakeoff, Users } from 'lucide-react'
import { lazy, Suspense, useMemo } from 'react'
import { preconnect } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from '@/lib/toast'

import { ErrorScreen } from '@/components/common/ErrorScreen'
import { ApiError } from '@/api/client'
import { useFlight } from '@/api/hooks'
import { useSession } from '@/auth/useSession'
import { ErrorState } from '@/components/common/StateMessage'
import { SeatLegend, SeatMap } from '@/components/seatmap/SeatMap'
import { SelectionBar } from '@/components/seatmap/SelectionBar'
import { useSeatSelection } from '@/components/seatmap/useSeatSelection'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { DEFAULT_MAX_SEATS, takenSet } from '@/lib/booking'
import { useNow } from '@/lib/clock'
import { distanceKm } from '@/lib/geo'
import {
  durationMinutes,
  flightNumber,
  formatDate,
  formatDuration,
  formatNumber,
  formatTime,
} from '@/lib/format'

// The map code starts loading with this page, in parallel with the flight data.
const routeMap = import('@/components/flight/RouteMap')
const RouteMap = lazy(() => routeMap)

export default function FlightPage() {
  // map tiles come from another origin: open the connection before Leaflet asks
  preconnect('https://tile.openstreetmap.org')
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { user } = useSession()
  const flight = useFlight(id)
  const now = useNow()
  const max = user?.max_seats_per_order ?? DEFAULT_MAX_SEATS
  const selection = useSeatSelection(id, max)
  const taken = useMemo(() => takenSet(flight.data), [flight.data])
  const selected = selection.selected.filter((key) => !taken.has(key))

  if (flight.isError) {
    if (flight.error instanceof ApiError && flight.error.status === 404) {
      return (
        <ErrorScreen
          code="404"
          title={t('errors.flightNotFound')}
          body={t('errors.notFoundBody')}
        />
      )
    }
    return (
      <div className="px-4 py-12">
        <ErrorState error={flight.error} onRetry={() => void flight.refetch()} />
      </div>
    )
  }
  if (!flight.data) return <FlightSkeleton />

  const data = flight.data
  const { airplane, origin, destination } = data
  const departed = Date.parse(data.departure_time) <= now
  const free = airplane.capacity - data.taken_places.length
  const hasCoordinates = origin.latitude != null && destination.latitude != null
  const km =
    data.route.distance ||
    (hasCoordinates
      ? Math.round(
          distanceKm(
            [origin.latitude!, origin.longitude!],
            [destination.latitude!, destination.longitude!],
          ),
        )
      : 0)

  const onToggle = (seat: { row: number; seat: number }) => {
    if (!selection.toggle(seat)) toast.warning(t('flight.maxSeats', { count: max }))
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to="/flights">
          <ArrowLeft aria-hidden /> {t('flight.back')}
        </Link>
      </Button>

      <header className="mb-6 rounded-2xl bg-gradient-to-br from-hero-from to-hero-to p-5 text-white shadow-lg sm:p-7">
        <div className="flex flex-wrap items-center gap-2 text-sm text-white/80">
          <Badge className="bg-white/15 font-mono text-white">{flightNumber(data.id)}</Badge>
          <span>
            {formatDate(data.departure_time, lang, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </span>
        </div>
        <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <div>
            <p className="font-display text-4xl font-extrabold sm:text-5xl">{origin.code}</p>
            <p className="text-white/85">{origin.closest_big_city}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {formatTime(data.departure_time, lang)}
            </p>
          </div>
          <div className="flex flex-col items-center text-sm text-white/80">
            <PlaneTakeoff className="mb-1 size-6" aria-hidden />
            <span>
              {formatDuration(durationMinutes(data.departure_time, data.arrival_time), lang)}
            </span>
            {km > 0 && <span>{t('flight.distance', { km: formatNumber(km, lang) })}</span>}
          </div>
          <div className="text-right">
            <p className="font-display text-4xl font-extrabold sm:text-5xl">{destination.code}</p>
            <p className="text-white/85">{destination.closest_big_city}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">
              {formatTime(data.arrival_time, lang)}
            </p>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          {hasCoordinates && (
            <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl sm:h-80" />}>
              <RouteMap origin={origin} destination={destination} />
            </Suspense>
          )}
          <Card>
            <CardHeader>
              <CardTitle>
                <h2 className="text-xl">{t('flight.seatMap')}</h2>
              </CardTitle>
              <p className="text-sm text-muted-foreground">{t('flight.seatMapHelp')}</p>
              <SeatLegend />
            </CardHeader>
            <CardContent>
              {departed ? (
                <p
                  role="status"
                  className="rounded-lg bg-muted p-4 text-center text-muted-foreground"
                >
                  {t('flight.departed')}
                </p>
              ) : free <= 0 ? (
                <p
                  role="status"
                  className="rounded-lg bg-muted p-4 text-center text-muted-foreground"
                >
                  {t('flight.full')}
                </p>
              ) : null}
              <SeatMap
                rows={airplane.rows}
                seatsInRow={airplane.seats_in_row}
                taken={taken}
                selected={selected}
                onToggle={onToggle}
                disabled={departed}
                className="mt-2 max-h-[70vh] overflow-y-auto rounded-xl"
              />
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Plane className="size-4 text-primary" aria-hidden />
                <h2>{t('flight.aircraft')}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {airplane.image && (
                <img
                  src={airplane.image}
                  alt={airplane.name}
                  width={640}
                  height={360}
                  className="aspect-video w-full rounded-lg object-cover"
                  loading="lazy"
                  decoding="async"
                />
              )}
              <p className="font-semibold">{airplane.name}</p>
              <p className="text-sm text-muted-foreground">{airplane.airplane_type}</p>
              <p className="text-sm">
                {t('flight.capacity', {
                  count: airplane.capacity,
                  rows: airplane.rows,
                  seats: airplane.seats_in_row,
                })}
              </p>
              <Badge variant="secondary">{t('flight.seatsLeft', { count: free })}</Badge>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="size-4 text-primary" aria-hidden />
                <h2>{t('flight.crew')}</h2>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.crew.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('flight.noCrew')}</p>
              ) : (
                <ul className="space-y-2">
                  {data.crew.map((member) => (
                    <li key={member.id} className="flex items-center gap-3">
                      <span
                        className="grid size-8 place-items-center rounded-full bg-accent text-xs font-semibold text-accent-foreground"
                        aria-hidden
                      >
                        {member.first_name[0]}
                        {member.last_name[0]}
                      </span>
                      {member.full_name}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>

      {!departed && (
        <SelectionBar
          selected={selected}
          onRemove={(key) => selection.remove([key])}
          onContinue={() => navigate(`/flights/${id}/book`)}
        />
      )}
    </div>
  )
}

function FlightSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8" aria-busy="true">
      <Skeleton className="h-40 w-full rounded-2xl" />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </div>
  )
}
