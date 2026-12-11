import { ApiError } from '@/api/client'
import type { FlightDetail, SeatTakenError } from '@/api/types'

import { seatKey } from './seats'

/** Seats per order when the API sets no limit (guests get theirs from /auth/me/). */
export const DEFAULT_MAX_SEATS = 10

export function takenSet(flight: FlightDetail | undefined) {
  return new Set((flight?.taken_places ?? []).map((ticket) => seatKey(ticket)))
}

/** Taken seats from a 400 "seat_taken" answer of POST /orders/ (numbers come as strings). */
export function seatsTakenFromError(error: unknown, flightId: number): string[] | null {
  if (!(error instanceof ApiError) || error.status !== 400) return null
  const body = error.body as Partial<SeatTakenError> | undefined
  if (!body?.code?.includes('seat_taken')) return null
  return (body.taken_seats ?? [])
    .filter((place) => Number(place.flight) === flightId)
    .map((place) => seatKey({ row: Number(place.row), seat: Number(place.seat) }))
}
