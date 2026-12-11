import type { Order, OrderTicket } from '@/api/types'

import { flightNumber } from './format'
import { seatCode } from './seats'

/** Gate and boarding time are made up, but stable for a flight. */
export function demoGate(flightId: number) {
  return `${'ABCDE'[flightId % 5]}${((flightId * 7) % 30) + 1}`
}

export function boardingTime(departure: string) {
  return new Date(Date.parse(departure) - 40 * 60_000).toISOString()
}

/** Payload of the QR code: a compact, BCBP-like line with the ticket data. */
export function qrPayload(ticket: OrderTicket) {
  const { flight } = ticket
  return [
    'M1',
    (ticket.passenger_name || 'PASSENGER').toUpperCase().slice(0, 20),
    `T${ticket.id}`,
    `${flight.origin.code}${flight.destination.code}`,
    flightNumber(flight.id).replace(' ', ''),
    flight.departure_time.slice(0, 10),
    seatCode(ticket),
  ].join(' ')
}

/** An order counts as upcoming while any of its flights is still ahead. */
export function isUpcoming(order: Order, now: number) {
  return order.tickets.some((ticket) => Date.parse(ticket.flight.departure_time) > now)
}

/** Cancelling is allowed until the first flight of the order departs (as in the API). */
export function canCancel(order: Order, now: number) {
  return order.tickets.every((ticket) => Date.parse(ticket.flight.departure_time) > now)
}
