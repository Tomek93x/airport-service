import { m } from 'framer-motion'
import { useCallback, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'

import type { Seat } from '@/api/types'
import { aisleAfter, firstFreeSeat, seatCode, seatKey, seatLetter } from '@/lib/seats'
import { cn } from '@/lib/utils'

const SEAT = 34
const GAP = 6
const AISLE = 24
const ROW_LABEL = 28
const HEADER = 56
const PAD = 18

export interface SeatMapProps {
  rows: number
  seatsInRow: number
  /** Keys "row-seat" of seats sold to someone. */
  taken: ReadonlySet<string>
  /** Keys of the seats picked by the user, in pick order. */
  selected: readonly string[]
  onToggle: (seat: Seat) => void
  /** Seats that were just lost to someone else: they pulse once. */
  flash?: ReadonlySet<string>
  disabled?: boolean
  className?: string
}

/**
 * Cabin seat map in SVG, drawn nose up. It follows the ARIA grid pattern: one tab stop,
 * arrow keys move between seats (taken ones included, so screen reader users hear the whole
 * row), Home/End jump to the row ends, PageUp/PageDown move five rows, Enter/Space toggle.
 */
export function SeatMap({
  rows,
  seatsInRow,
  taken,
  selected,
  onToggle,
  flash,
  disabled,
  className,
}: SeatMapProps) {
  const { t } = useTranslation()
  const aisles = useMemo(() => aisleAfter(seatsInRow), [seatsInRow])
  const selectedSet = useMemo(() => new Set(selected), [selected])
  const firstFree = useMemo(() => firstFreeSeat(rows, seatsInRow, taken), [rows, seatsInRow, taken])
  const [active, setActive] = useState<Seat | null>(null)
  const focus = active ?? firstFree
  const cells = useRef(new Map<string, SVGGElement>())

  // x of each seat column, with aisles widening the gaps.
  const columnX = useMemo(() => {
    const xs: number[] = []
    let x = PAD + ROW_LABEL
    for (let seat = 1; seat <= seatsInRow; seat++) {
      xs.push(x)
      x += SEAT + GAP + (aisles.has(seat) ? AISLE : 0)
    }
    return xs
  }, [seatsInRow, aisles])
  const width = columnX[columnX.length - 1] + SEAT + PAD + ROW_LABEL
  const height = HEADER + rows * (SEAT + GAP) + PAD * 2
  const rowY = (row: number) => HEADER + PAD + (row - 1) * (SEAT + GAP)

  const moveTo = useCallback(
    (seat: Seat) => {
      const row = Math.min(rows, Math.max(1, seat.row))
      const column = Math.min(seatsInRow, Math.max(1, seat.seat))
      const next = { row, seat: column }
      setActive(next)
      const node = cells.current.get(seatKey(next))
      node?.focus()
      node?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    },
    [rows, seatsInRow],
  )

  const toggle = (seat: Seat) => {
    if (disabled || taken.has(seatKey(seat))) return
    setActive(seat)
    onToggle(seat)
  }

  const onKeyDown = (event: KeyboardEvent<SVGGElement>, seat: Seat) => {
    const moves: Record<string, Seat> = {
      ArrowUp: { row: seat.row - 1, seat: seat.seat },
      ArrowDown: { row: seat.row + 1, seat: seat.seat },
      ArrowLeft: { row: seat.row, seat: seat.seat - 1 },
      ArrowRight: { row: seat.row, seat: seat.seat + 1 },
      Home: event.ctrlKey ? { row: 1, seat: 1 } : { row: seat.row, seat: 1 },
      End: event.ctrlKey ? { row: rows, seat: seatsInRow } : { row: seat.row, seat: seatsInRow },
      PageUp: { row: seat.row - 5, seat: seat.seat },
      PageDown: { row: seat.row + 5, seat: seat.seat },
    }
    if (moves[event.key]) {
      event.preventDefault()
      moveTo(moves[event.key])
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      toggle(seat)
    }
  }

  return (
    // content-visibility: the browser skips style, layout and paint of the (large) map
    // until it nears the viewport, e.g. below the route map on phones. Still in the DOM
    // and the accessibility tree; the size estimate is replaced by the real one once seen.
    <div
      className={cn('overflow-x-auto', className)}
      style={{ contentVisibility: 'auto', containIntrinsicSize: `auto ${height}px` }}
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        className="mx-auto block h-auto max-w-full select-none"
        role="grid"
        aria-label={t('flight.seatMap')}
        aria-rowcount={rows}
        aria-colcount={seatsInRow}
        aria-disabled={disabled || undefined}
      >
        <Fuselage width={width} height={height} />
        <text
          x={width / 2}
          y={22}
          textAnchor="middle"
          className="fill-muted-foreground text-[11px]"
        >
          {t('seat.front')}
        </text>
        <g aria-hidden>
          {columnX.map((x, index) => (
            <text
              key={x}
              x={x + SEAT / 2}
              y={HEADER}
              textAnchor="middle"
              className="fill-muted-foreground text-[12px] font-semibold"
            >
              {seatLetter(index + 1)}
            </text>
          ))}
        </g>
        {Array.from({ length: rows }, (_, rowIndex) => {
          const row = rowIndex + 1
          const y = rowY(row)
          return (
            <g key={row} role="row" aria-rowindex={row}>
              <text
                x={PAD + ROW_LABEL / 2 - 4}
                y={y + SEAT / 2 + 4}
                textAnchor="middle"
                className="fill-muted-foreground text-[11px] tabular-nums"
                aria-hidden
              >
                {row}
              </text>
              {columnX.map((x, seatIndex) => {
                const seat = { row, seat: seatIndex + 1 }
                const key = seatKey(seat)
                const isTaken = taken.has(key)
                const isSelected = selectedSet.has(key)
                const isFocus = focus.row === row && focus.seat === seat.seat
                const state = isSelected
                  ? t('seat.selected')
                  : isTaken
                    ? t('seat.taken')
                    : t('seat.free')
                return (
                  <g
                    key={key}
                    ref={(node) => {
                      if (node) cells.current.set(key, node)
                      else cells.current.delete(key)
                    }}
                    role="gridcell"
                    aria-colindex={seat.seat}
                    aria-selected={isSelected}
                    aria-disabled={isTaken || disabled || undefined}
                    aria-label={t('seat.label', { row, letter: seatLetter(seat.seat), state })}
                    data-seat={seatCode(seat)}
                    tabIndex={isFocus ? 0 : -1}
                    onClick={() => toggle(seat)}
                    onKeyDown={(event) => onKeyDown(event, seat)}
                    onFocus={() => setActive(seat)}
                    className={cn(
                      'group outline-none',
                      isTaken || disabled ? 'cursor-not-allowed' : 'cursor-pointer',
                    )}
                  >
                    <SeatShape
                      x={x}
                      y={y}
                      taken={isTaken}
                      selected={isSelected}
                      flashing={flash?.has(key) ?? false}
                    />
                  </g>
                )
              })}
              <text
                x={width - PAD - ROW_LABEL / 2 + 4}
                y={y + SEAT / 2 + 4}
                textAnchor="middle"
                className="fill-muted-foreground text-[11px] tabular-nums"
                aria-hidden
              >
                {row}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

function SeatShape({
  x,
  y,
  taken,
  selected,
  flashing,
}: {
  x: number
  y: number
  taken: boolean
  selected: boolean
  flashing: boolean
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {/* focus ring: visible only for keyboard focus */}
      <rect
        x={-3}
        y={-3}
        width={SEAT + 6}
        height={SEAT + 6}
        rx={10}
        className="fill-none stroke-ring stroke-[2.5] opacity-0 group-focus-visible:opacity-100"
      />
      {/* Grows when selected or hovered, shrinks when pressed: CSS transitions (.seat-body
          in index.css), so 300+ seats mount without an animation object each. */}
      <g className={cn('seat-body', selected && 'is-selected', !taken && 'is-free')}>
        <rect
          width={SEAT}
          height={SEAT}
          rx={8}
          className={cn(
            'stroke-[1.5] transition-colors duration-200',
            selected
              ? 'fill-highlight stroke-highlight-foreground/40'
              : taken
                ? 'fill-seat-taken stroke-transparent'
                : 'fill-seat-free stroke-primary/45 group-hover:fill-accent',
          )}
        />
        {/* backrest */}
        <rect
          x={5}
          y={3}
          width={SEAT - 10}
          height={6}
          rx={3}
          className={cn(
            selected
              ? 'fill-highlight-foreground/25'
              : taken
                ? 'fill-muted-foreground/25'
                : 'fill-primary/20',
          )}
        />
        {/* check mark: drawn in when selected, undrawn and faded when deselected */}
        {!taken && (
          <path
            d={`M ${SEAT * 0.3} ${SEAT * 0.56} l ${SEAT * 0.13} ${SEAT * 0.13} l ${SEAT * 0.27} -${SEAT * 0.3}`}
            pathLength={1}
            fill="none"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={cn('seat-check stroke-highlight-foreground', selected && 'is-on')}
          />
        )}
        {taken && !selected && (
          <path
            d={`M ${SEAT * 0.35} ${SEAT * 0.45} l ${SEAT * 0.3} ${SEAT * 0.3} M ${SEAT * 0.65} ${SEAT * 0.45} l -${SEAT * 0.3} ${SEAT * 0.3}`}
            strokeWidth={2}
            strokeLinecap="round"
            className="stroke-muted-foreground/60"
          />
        )}
      </g>
      {flashing && (
        <m.rect
          width={SEAT}
          height={SEAT}
          rx={8}
          className="fill-none stroke-destructive stroke-[3]"
          initial={{ opacity: 1, scale: 1 }}
          animate={{ opacity: [1, 0.2, 1, 0.2, 1, 0], scale: [1, 1.15, 1, 1.15, 1, 1.2] }}
          transition={{ duration: 2.4 }}
          style={{ originX: '50%', originY: '50%', transformBox: 'fill-box' }}
        />
      )}
    </g>
  )
}

/** Fuselage outline behind the seats, with a rounded nose. */
function Fuselage({ width, height }: { width: number; height: number }) {
  const w = width - 4
  return (
    <path
      d={`M 4 48 C 4 14, ${width * 0.3} 2, ${width / 2} 2 C ${width * 0.7} 2, ${w} 14, ${w} 48 L ${w} ${height - 16} Q ${w} ${height - 4} ${w - 12} ${height - 4} L 16 ${height - 4} Q 4 ${height - 4} 4 ${height - 16} Z`}
      className="fill-card stroke-border stroke-[1.5]"
      aria-hidden
    />
  )
}

export function SeatLegend() {
  const { t } = useTranslation()
  const items = [
    { label: t('seat.legendFree'), className: 'border-primary/45 bg-seat-free' },
    { label: t('seat.legendSelected'), className: 'border-highlight-foreground/40 bg-highlight' },
    { label: t('seat.legendTaken'), className: 'border-transparent bg-seat-taken' },
  ]
  return (
    <ul className="flex flex-wrap items-center gap-4 text-sm" aria-label={t('seat.legend')}>
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          <span className={cn('size-5 rounded-md border-[1.5px]', item.className)} aria-hidden />
          {item.label}
        </li>
      ))}
    </ul>
  )
}
