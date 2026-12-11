import { locale } from '@/i18n'

/** Minutes between two ISO timestamps. */
export function durationMinutes(departure: string, arrival: string) {
  return Math.round((Date.parse(arrival) - Date.parse(departure)) / 60_000)
}

/** "2 h 05 min" / "2h 05m", never negative. */
export function formatDuration(minutes: number, language?: string) {
  const safe = Math.max(0, minutes)
  const hours = Math.floor(safe / 60)
  const rest = String(safe % 60).padStart(2, '0')
  return language === 'en' ? `${hours}h ${rest}m` : `${hours} h ${rest} min`
}

export function formatTime(iso: string, language?: string) {
  return new Intl.DateTimeFormat(locale(language), { hour: '2-digit', minute: '2-digit' }).format(
    new Date(iso),
  )
}

export function formatDate(iso: string, language?: string, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(
    locale(language),
    options ?? { weekday: 'short', day: 'numeric', month: 'short' },
  ).format(new Date(iso))
}

export function formatNumber(value: number, language?: string, options?: Intl.NumberFormatOptions) {
  return new Intl.NumberFormat(locale(language), options).format(value)
}

/** Share of taken seats, 0-1. */
export function occupancy(capacity: number, available: number) {
  if (capacity <= 0) return 0
  return Math.min(1, Math.max(0, (capacity - available) / capacity))
}

/** A flight number for display: "AS 0042". */
export function flightNumber(id: number) {
  return `AS ${String(id).padStart(4, '0')}`
}

/** Today's date as YYYY-MM-DD in the browser's time zone (value of <input type="date">). */
export function todayIso(now = new Date()) {
  const offset = now.getTimezoneOffset() * 60_000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}
