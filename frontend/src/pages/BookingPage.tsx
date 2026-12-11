import { zodResolver } from '@hookform/resolvers/zod'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, ArrowLeft, ArrowRight, Check, Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'

import { ApiError } from '@/api/client'
import { useBookSeats, useFlight } from '@/api/hooks'
import type { FlightDetail } from '@/api/types'
import { useSession } from '@/auth/useSession'
import { ErrorState } from '@/components/common/StateMessage'
import { SeatLegend, SeatMap } from '@/components/seatmap/SeatMap'
import { SelectionBar } from '@/components/seatmap/SelectionBar'
import { useSeatSelection } from '@/components/seatmap/useSeatSelection'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { DEFAULT_MAX_SEATS, seatsTakenFromError, takenSet } from '@/lib/booking'
import { flightNumber, formatDate, formatTime } from '@/lib/format'
import { parseSeatKey, seatCode } from '@/lib/seats'
import { cn } from '@/lib/utils'

const STEPS = ['seats', 'passengers', 'summary'] as const

export default function BookingPage() {
  const { t } = useTranslation()
  const id = Number(useParams().id)
  const { user } = useSession()
  const flight = useFlight(id)
  const max = user?.max_seats_per_order ?? DEFAULT_MAX_SEATS
  const selection = useSeatSelection(id, max)
  const [step, setStep] = useState(selection.selected.length ? 1 : 0)
  const [conflict, setConflict] = useState<string[] | null>(null)
  // Names typed so far, by seat: they survive going back to the seat map.
  const [names] = useState<Record<string, string>>(() => ({}))
  const taken = useMemo(() => takenSet(flight.data), [flight.data])
  const selected = selection.selected.filter((key) => !taken.has(key))

  if (flight.isError) {
    return (
      <div className="px-4 py-12">
        <ErrorState error={flight.error} onRetry={() => void flight.refetch()} />
      </div>
    )
  }
  if (!flight.data) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 px-4 py-8" aria-busy="true">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-96 rounded-2xl" />
      </div>
    )
  }
  const data = flight.data

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:py-8">
      <Button asChild variant="ghost" size="sm" className="mb-3 -ml-2">
        <Link to={`/flights/${id}`}>
          <ArrowLeft aria-hidden /> {flightNumber(id)}
        </Link>
      </Button>
      <h1 className="text-3xl font-bold">{t('booking.title')}</h1>
      <p className="mt-1 text-muted-foreground">
        {data.origin.closest_big_city} → {data.destination.closest_big_city} ·{' '}
        {formatDate(data.departure_time)} {formatTime(data.departure_time)}
      </p>

      <Stepper step={step} />

      {user?.is_read_only && (
        <Alert className="mb-4">
          <AlertTriangle aria-hidden />
          <AlertDescription>{t('booking.readOnly')}</AlertDescription>
        </Alert>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step === 0 ? 'seats' : 'details'}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.2 }}
        >
          {step === 0 && (
            <SeatsStep
              flight={data}
              taken={taken}
              selected={selected}
              conflict={conflict}
              max={max}
              onToggle={selection.toggle}
              onRemove={(key) => selection.remove([key])}
              onNext={() => {
                setConflict(null)
                setStep(1)
              }}
            />
          )}
          {step > 0 && (
            <PassengersAndSummary
              flight={data}
              seats={selected}
              step={step}
              readOnly={user?.is_read_only ?? false}
              names={names}
              onStep={setStep}
              onConflict={async (lost) => {
                await flight.refetch()
                selection.remove(lost)
                setConflict(lost)
                setStep(0)
              }}
              onDone={selection.clear}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Stepper({ step }: { step: number }) {
  const { t } = useTranslation()
  return (
    <ol
      className="my-6 grid grid-cols-3 gap-2"
      aria-label={t('booking.stepOf', { step: step + 1, total: STEPS.length })}
    >
      {STEPS.map((name, index) => {
        const state = index < step ? 'done' : index === step ? 'current' : 'todo'
        return (
          <li
            key={name}
            aria-current={state === 'current' ? 'step' : undefined}
            className="space-y-2"
          >
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <motion.div
                className="h-full bg-primary"
                initial={false}
                animate={{ width: state === 'todo' ? '0%' : '100%' }}
                transition={{ duration: 0.35 }}
              />
            </div>
            <p
              className={cn(
                'flex items-center gap-1.5 text-sm',
                state === 'todo' ? 'text-muted-foreground' : 'font-medium',
              )}
            >
              <span
                className={cn(
                  'grid size-5 place-items-center rounded-full text-[11px] font-semibold',
                  state === 'todo'
                    ? 'bg-muted text-muted-foreground'
                    : 'bg-primary text-primary-foreground',
                )}
                aria-hidden
              >
                {state === 'done' ? <Check className="size-3" /> : index + 1}
              </span>
              {t(`booking.steps.${name}`)}
            </p>
          </li>
        )
      })}
    </ol>
  )
}

function SeatsStep({
  flight,
  taken,
  selected,
  conflict,
  max,
  onToggle,
  onRemove,
  onNext,
}: {
  flight: FlightDetail
  taken: ReadonlySet<string>
  selected: string[]
  conflict: string[] | null
  max: number
  onToggle: (seat: { row: number; seat: number }) => boolean
  onRemove: (key: string) => void
  onNext: () => void
}) {
  const { t } = useTranslation()
  const alertRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (conflict) alertRef.current?.focus()
  }, [conflict])
  const lostCodes = (conflict ?? []).map((key) => seatCode(parseSeatKey(key)!)).join(', ')
  return (
    <div className="space-y-4">
      {conflict && (
        <Alert variant="destructive" ref={alertRef} tabIndex={-1} data-testid="seat-conflict">
          <AlertTriangle aria-hidden />
          <AlertTitle>{t('booking.conflictTitle')}</AlertTitle>
          <AlertDescription>
            {conflict.length
              ? t('booking.conflict', { seats: lostCodes })
              : t('booking.conflictUnknown')}
          </AlertDescription>
        </Alert>
      )}
      <Card>
        <CardContent className="space-y-4 pt-6">
          <SeatLegend />
          <SeatMap
            rows={flight.airplane.rows}
            seatsInRow={flight.airplane.seats_in_row}
            taken={taken}
            selected={selected}
            flash={new Set(conflict ?? [])}
            onToggle={(seat) => {
              if (!onToggle(seat)) toast.warning(t('flight.maxSeats', { count: max }))
            }}
            className="max-h-[60vh] overflow-y-auto"
          />
        </CardContent>
      </Card>
      <SelectionBar
        selected={selected}
        onRemove={onRemove}
        onContinue={onNext}
        continueLabel={t('booking.next')}
      />
    </div>
  )
}

function PassengersAndSummary({
  flight,
  seats,
  step,
  readOnly,
  names,
  onStep,
  onConflict,
  onDone,
}: {
  flight: FlightDetail
  seats: string[]
  step: number
  readOnly: boolean
  names: Record<string, string>
  onStep: (step: number) => void
  onConflict: (lost: string[]) => Promise<void>
  onDone: () => void
}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const book = useBookSeats()
  const schema = useMemo(
    () =>
      z.object({
        passengers: z.array(
          z.object({
            key: z.string(),
            name: z
              .string()
              .trim()
              .min(3, t('booking.nameTooShort'))
              .max(120, t('booking.nameTooLong')),
          }),
        ),
      }),
    [t],
  )
  type Values = z.infer<typeof schema>
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { passengers: seats.map((key) => ({ key, name: names[key] ?? '' })) },
    mode: 'onTouched',
  })
  const { fields } = useFieldArray({ control: form.control, name: 'passengers' })

  if (!seats.length) {
    return (
      <div className="space-y-4">
        <Alert>
          <AlertDescription>{t('booking.noSeats')}</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => onStep(0)}>
          <ArrowLeft aria-hidden /> {t('booking.back')}
        </Button>
      </div>
    )
  }

  const confirm = async () => {
    const passengers = form.getValues('passengers')
    try {
      await book.mutateAsync({
        flightId: flight.id,
        seats: passengers.map(({ key, name }) => ({
          ...parseSeatKey(key)!,
          passengerName: name.trim(),
        })),
      })
      onDone()
      toast.success(t('booking.success'))
      navigate('/trips')
    } catch (error) {
      const lost = seatsTakenFromError(error, flight.id)
      if (lost) {
        await onConflict(lost)
      } else {
        toast.error(
          error instanceof ApiError && error.status === 429
            ? t('errors.rateLimited')
            : t('errors.generic'),
        )
      }
    }
  }

  if (step === 1) {
    return (
      <form noValidate className="space-y-4" onSubmit={form.handleSubmit(() => onStep(2))}>
        {fields.map((field, index) => {
          const code = seatCode(parseSeatKey(field.key)!)
          const error = form.formState.errors.passengers?.[index]?.name
          const inputId = `passenger-${field.key}`
          return (
            <Card key={field.id}>
              <CardContent className="grid gap-2 pt-6">
                <Label htmlFor={inputId} className="flex items-center gap-2">
                  <span className="rounded-md bg-highlight px-2 py-0.5 text-xs font-bold text-highlight-foreground">
                    {code}
                  </span>
                  {t('booking.passengerFor', { seat: code })}
                </Label>
                <Input
                  id={inputId}
                  autoComplete="name"
                  placeholder={t('booking.namePlaceholder')}
                  aria-invalid={!!error}
                  aria-describedby={error ? `${inputId}-error` : undefined}
                  {...form.register(`passengers.${index}.name`, {
                    onChange: (event) => {
                      names[field.key] = event.target.value
                    },
                  })}
                />
                {error && (
                  <p id={`${inputId}-error`} className="text-sm text-destructive">
                    {error.message}
                  </p>
                )}
              </CardContent>
            </Card>
          )
        })}
        <div className="flex justify-between gap-3">
          <Button type="button" variant="outline" onClick={() => onStep(0)}>
            <ArrowLeft aria-hidden /> {t('booking.back')}
          </Button>
          <Button type="submit">
            {t('booking.next')} <ArrowRight aria-hidden />
          </Button>
        </div>
      </form>
    )
  }

  const passengers = form.getValues('passengers')
  return (
    <div className="space-y-4">
      <p className="text-muted-foreground">{t('booking.summaryLead')}</p>
      <Card>
        <CardContent className="divide-y pt-2">
          {passengers.map(({ key, name }) => (
            <div key={key} className="flex items-center justify-between gap-3 py-3">
              <span className="font-medium">{name}</span>
              <span className="rounded-md bg-highlight px-2 py-0.5 text-sm font-bold text-highlight-foreground">
                {t('booking.seatLine', { seat: seatCode(parseSeatKey(key)!) })}
              </span>
            </div>
          ))}
          <p className="pt-3 text-sm text-muted-foreground">
            {t('booking.total', { count: passengers.length })}
          </p>
        </CardContent>
      </Card>
      <div className="flex justify-between gap-3">
        <Button type="button" variant="outline" onClick={() => onStep(1)} disabled={book.isPending}>
          <ArrowLeft aria-hidden /> {t('booking.back')}
        </Button>
        <Button onClick={confirm} disabled={book.isPending || readOnly} size="lg">
          {book.isPending ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <Check aria-hidden />
          )}
          {book.isPending ? t('booking.confirming') : t('booking.confirm')}
        </Button>
      </div>
    </div>
  )
}
