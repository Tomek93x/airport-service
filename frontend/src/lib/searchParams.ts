import type { FlightSearch } from '@/api/hooks'
import type { Stats } from '@/api/types'

export const ORDERINGS = [
  'departure_time',
  '-departure_time',
  'duration',
  '-tickets_available',
  'tickets_available',
] as const
export type Ordering = (typeof ORDERINGS)[number]

/** Search state as it lives in the URL (shareable, back button works). */
export interface SearchState {
  from: string
  to: string
  date: string
  after: string
  before: string
  minSeats: number
  sort: Ordering
  page: number
}

export const DEFAULT_SEARCH: SearchState = {
  from: '',
  to: '',
  date: '',
  after: '',
  before: '',
  minSeats: 1,
  sort: 'departure_time',
  page: 1,
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const CODE = /^[A-Z]{3}$/

export function readSearch(params: URLSearchParams): SearchState {
  const code = (key: string) => {
    const value = params.get(key)?.toUpperCase() ?? ''
    return CODE.test(value) ? value : ''
  }
  const match = (key: string, pattern: RegExp) => {
    const value = params.get(key) ?? ''
    return pattern.test(value) ? value : ''
  }
  const int = (key: string, fallback: number, max: number) => {
    const value = Number(params.get(key))
    return Number.isInteger(value) && value >= 1 && value <= max ? value : fallback
  }
  const sort = params.get('sort') as Ordering
  return {
    from: code('from'),
    to: code('to'),
    date: match('date', DATE),
    after: match('after', TIME),
    before: match('before', TIME),
    minSeats: int('seats', 1, 9),
    sort: ORDERINGS.includes(sort) ? sort : 'departure_time',
    page: int('page', 1, 1000),
  }
}

export function writeSearch(state: Partial<SearchState>): URLSearchParams {
  const full = { ...DEFAULT_SEARCH, ...state }
  const params = new URLSearchParams()
  if (full.from) params.set('from', full.from)
  if (full.to) params.set('to', full.to)
  if (full.date) params.set('date', full.date)
  if (full.after) params.set('after', full.after)
  if (full.before) params.set('before', full.before)
  if (full.minSeats > 1) params.set('seats', String(full.minSeats))
  if (full.sort !== 'departure_time') params.set('sort', full.sort)
  if (full.page > 1) params.set('page', String(full.page))
  return params
}

/** "08:30" local -> "07:30" UTC (the API filters on UTC time of day). Clamped, never wraps. */
export function localTimeToUtc(time: string, now = new Date(), edge: 'start' | 'end' = 'start') {
  const [hours, minutes] = time.split(':').map(Number)
  const local = new Date(now)
  local.setHours(hours, minutes, 0, 0)
  const total = local.getUTCHours() * 60 + local.getUTCMinutes()
  const crossesMidnight = local.getUTCDate() !== local.getDate()
  const value = crossesMidnight ? (edge === 'start' ? 0 : 23 * 60 + 59) : total
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}

/** Query for GET /flights/: airport codes become name filters (the API matches names). */
export function toApiSearch(
  state: SearchState,
  airports: Stats['airports'] | undefined,
): FlightSearch {
  const name = (code: string) => airports?.find((airport) => airport.code === code)?.name ?? code
  return {
    source: state.from ? name(state.from) : undefined,
    destination: state.to ? name(state.to) : undefined,
    date: state.date || undefined,
    departure_after: state.after ? localTimeToUtc(state.after, undefined, 'start') : undefined,
    departure_before: state.before ? localTimeToUtc(state.before, undefined, 'end') : undefined,
    min_seats: state.minSeats > 1 ? state.minSeats : undefined,
    ordering: state.sort,
    page: state.page > 1 ? state.page : undefined,
  }
}
